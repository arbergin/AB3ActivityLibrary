BEGIN;
CREATE TABLE IF NOT EXISTS public.user_analytics_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL,
 event_type text NOT NULL, entity_id uuid, event_source text NOT NULL DEFAULT 'web',
 metadata jsonb NOT NULL DEFAULT '{}'::jsonb, created_at timestamptz NOT NULL DEFAULT now(),
 historical boolean NOT NULL DEFAULT false, dedupe_key text UNIQUE
);
ALTER TABLE public.user_analytics_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.user_analytics_events FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.user_analytics_events TO authenticated;
DROP POLICY IF EXISTS analytics_admin_read ON public.user_analytics_events;
CREATE POLICY analytics_admin_read ON public.user_analytics_events FOR SELECT TO authenticated USING ((SELECT public.is_admin()));
CREATE INDEX IF NOT EXISTS analytics_user_date ON public.user_analytics_events(user_id,created_at DESC);
CREATE INDEX IF NOT EXISTS analytics_date_type ON public.user_analytics_events(created_at,event_type);
CREATE OR REPLACE FUNCTION public.ab3_record_analytics(p_type text,p_entity uuid DEFAULT NULL,p_metadata jsonb DEFAULT '{}'::jsonb,p_event_id uuid DEFAULT gen_random_uuid()) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
 IF p_type NOT IN ('regular_search','coaching_search','coaching_expanded_search','another_session','download','activity_view','training_plan_view','training_plan_copy') THEN RAISE EXCEPTION 'Unsupported event'; END IF;
 IF octet_length(p_metadata::text)>8192 THEN RAISE EXCEPTION 'Metadata too large'; END IF;
 INSERT INTO public.user_analytics_events(id,user_id,event_type,entity_id,metadata) VALUES(p_event_id,auth.uid(),p_type,p_entity,coalesce(p_metadata,'{}')) ON CONFLICT(id) DO NOTHING;
END $$;
REVOKE ALL ON FUNCTION public.ab3_record_analytics(text,uuid,jsonb,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.ab3_record_analytics(text,uuid,jsonb,uuid) TO authenticated;
CREATE OR REPLACE FUNCTION public.ab3_analytics_animated(s jsonb) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=pg_catalog AS $$ SELECT CASE WHEN jsonb_typeof(s->'frames')='array' THEN jsonb_array_length(s->'frames')>1 ELSE false END $$;
CREATE OR REPLACE FUNCTION public.ab3_analytics_creation() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE u uuid; typ text; ts timestamptz; source text := 'database';
BEGIN
 IF TG_TABLE_NAME='activities' THEN
  IF coalesce(NEW.is_curriculum_activity,false) THEN RETURN NEW; END IF;
  SELECT id INTO u FROM public.profiles WHERE lower(email)=lower(NEW.created_by) AND (SELECT count(*) FROM public.profiles WHERE lower(email)=lower(NEW.created_by))=1;
  IF u IS NULL THEN RETURN NEW; END IF;
  IF auth.uid() = u THEN u:=auth.uid(); END IF;
  IF TG_OP='INSERT' THEN
   INSERT INTO public.user_analytics_events(user_id,event_type,entity_id,event_source,created_at,dedupe_key) VALUES(u,'activity_created',NEW.id,source,coalesce(NEW.created_at,now()),'activity_created:'||NEW.id) ON CONFLICT DO NOTHING;
   IF NEW.activity_source='import' THEN INSERT INTO public.user_analytics_events(user_id,event_type,entity_id,event_source,dedupe_key) VALUES(u,'activity_imported',NEW.id,source,'activity_imported:'||NEW.id) ON CONFLICT DO NOTHING; END IF;
   IF NEW.copied_from_activity_id IS NOT NULL THEN INSERT INTO public.user_analytics_events(user_id,event_type,entity_id,event_source,dedupe_key) VALUES(u,'activity_copied',NEW.id,source,'activity_copied:'||NEW.id) ON CONFLICT DO NOTHING; END IF;
  END IF;
  IF public.ab3_analytics_animated(NEW.creator_state) AND (TG_OP='INSERT' OR NOT public.ab3_analytics_animated(OLD.creator_state)) THEN
   INSERT INTO public.user_analytics_events(user_id,event_type,entity_id,event_source,dedupe_key) VALUES(u,'animation_created',NEW.id,source,'animation_created:'||NEW.id) ON CONFLICT DO NOTHING;
  END IF;
 ELSE
  IF TG_TABLE_NAME='planning_teams' THEN u:=NEW.user_id; typ:=CASE WHEN NEW.kind='session' THEN 'session_created' ELSE 'team_created' END;
  ELSE SELECT t.user_id INTO u FROM public.planning_weeks w JOIN public.planning_teams t ON t.id=w.team_id WHERE w.id=NEW.week_id AND t.kind='team'; typ:='practice_created'; END IF;
  IF u IS NOT NULL THEN INSERT INTO public.user_analytics_events(user_id,event_type,entity_id,event_source,created_at,dedupe_key) VALUES(u,typ,NEW.id,source,coalesce(NEW.created_at,now()),typ||':'||NEW.id) ON CONFLICT DO NOTHING; END IF;
 END IF;
 RETURN NEW;
EXCEPTION WHEN OTHERS THEN RAISE WARNING 'Analytics event failed: %',SQLSTATE; RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS ab3_analytics_activity ON public.activities;
CREATE TRIGGER ab3_analytics_activity AFTER INSERT OR UPDATE OF creator_state ON public.activities FOR EACH ROW EXECUTE FUNCTION public.ab3_analytics_creation();
DROP TRIGGER IF EXISTS ab3_analytics_team ON public.planning_teams;
CREATE TRIGGER ab3_analytics_team AFTER INSERT ON public.planning_teams FOR EACH ROW EXECUTE FUNCTION public.ab3_analytics_creation();
DROP TRIGGER IF EXISTS ab3_analytics_practice ON public.planning_practices;
CREATE TRIGGER ab3_analytics_practice AFTER INSERT ON public.planning_practices FOR EACH ROW EXECUTE FUNCTION public.ab3_analytics_creation();
-- Login audit remains the authoritative login source, avoiding duplicate tracking.
CREATE OR REPLACE FUNCTION public.ab3_analytics_report(p_start timestamptz DEFAULT NULL,p_end timestamptz DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE result jsonb;
BEGIN
 IF auth.uid() IS NULL OR NOT coalesce(public.is_admin(),false) THEN RAISE EXCEPTION 'Administrator required'; END IF;
 WITH all_events AS (
 SELECT user_id,event_type,entity_id,created_at FROM public.user_analytics_events
 UNION ALL SELECT user_id,'login',NULL::uuid,login_at FROM public.user_login_audit
 ), filtered AS (SELECT * FROM all_events WHERE (p_start IS NULL OR created_at>=p_start) AND (p_end IS NULL OR created_at<p_end)), counts AS (SELECT user_id,event_type,count(*) n FROM filtered GROUP BY 1,2), metrics AS (SELECT user_id,jsonb_object_agg(event_type,n) vals FROM counts GROUP BY 1), summary AS (SELECT user_id,count(DISTINCT entity_id) FILTER(WHERE event_type='download') unique_downloads,count(DISTINCT (created_at AT TIME ZONE 'America/Chicago')::date) active_days,max(created_at) last_activity FROM filtered GROUP BY 1), logins AS (SELECT user_id,max(login_at) last_login FROM public.user_login_audit GROUP BY 1)
 SELECT coalesce(jsonb_agg(to_jsonb(p0)), '[]') INTO result FROM (SELECT p.id,p.name,p.email,p.role,coalesce(c.name,'') club,p.subscription_status,coalesce(m.vals,'{}') metrics,coalesce(s.unique_downloads,0) unique_downloads,coalesce(s.active_days,0) active_days,s.last_activity,l.last_login FROM public.profiles p LEFT JOIN public.clubs c ON c.id=p.club_id LEFT JOIN metrics m ON m.user_id=p.id LEFT JOIN summary s ON s.user_id=p.id LEFT JOIN logins l ON l.user_id=p.id) p0;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.ab3_analytics_report(timestamptz,timestamptz) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.ab3_analytics_report(timestamptz,timestamptz) TO authenticated;
CREATE OR REPLACE FUNCTION public.ab3_analytics_trend(p_user uuid,p_start timestamptz DEFAULT NULL,p_end timestamptz DEFAULT NULL,p_weekly boolean DEFAULT true) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE result jsonb;
BEGIN
 IF auth.uid() IS NULL OR NOT coalesce(public.is_admin(),false) THEN RAISE EXCEPTION 'Administrator required'; END IF;
 WITH e AS (SELECT event_type,created_at FROM public.user_analytics_events WHERE user_id=p_user UNION ALL SELECT 'login',login_at FROM public.user_login_audit WHERE user_id=p_user), grouped AS (SELECT date_trunc(CASE WHEN p_weekly THEN 'week' ELSE 'day' END,created_at AT TIME ZONE 'America/Chicago')::date AS period,count(*) total,count(*) FILTER (WHERE event_type='regular_search') regular,count(*) FILTER (WHERE event_type='coaching_search') coaching FROM e WHERE (p_start IS NULL OR created_at>=p_start) AND (p_end IS NULL OR created_at<p_end) GROUP BY 1)
 SELECT coalesce(jsonb_agg(to_jsonb(grouped) ORDER BY period),'[]') INTO result FROM grouped;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.ab3_analytics_trend(uuid,timestamptz,timestamptz,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.ab3_analytics_trend(uuid,timestamptz,timestamptz,boolean) TO authenticated;
COMMIT;
