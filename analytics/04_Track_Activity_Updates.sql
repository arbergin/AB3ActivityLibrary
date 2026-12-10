-- Incremental migration. Run after scripts 01–03. No historical update backfill.
BEGIN;
CREATE OR REPLACE FUNCTION public.ab3_analytics_content(s jsonb) RETURNS jsonb
LANGUAGE sql IMMUTABLE SET search_path=pg_catalog AS $$
 SELECT CASE WHEN s IS NULL THEN NULL ELSE jsonb_build_object(
 'pitch',(s->'pitch') - ARRAY['viewportWidth','viewportHeight']::text[], 'settings',s->'settings',
 'content',CASE WHEN jsonb_typeof(s->'frames')='array' THEN CASE WHEN jsonb_array_length(s->'frames')>0 THEN s->'frames' ELSE jsonb_build_object('objects',s->'objects','lines',s->'lines') END ELSE jsonb_build_object('objects',s->'objects','lines',s->'lines') END) END
$$;
-- Use authenticated editor, never infer an editor from the owner's email.
CREATE OR REPLACE FUNCTION public.ab3_analytics_update() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE u uuid := auth.uid(); changed_content boolean; changed_metadata boolean; changed_file boolean;
BEGIN
 IF u IS NULL OR coalesce(NEW.is_curriculum_activity,false) OR coalesce(OLD.is_curriculum_activity,false) THEN RETURN NEW; END IF;
 changed_content := public.ab3_analytics_content(NEW.creator_state) IS DISTINCT FROM public.ab3_analytics_content(OLD.creator_state);
 changed_metadata := ROW(NEW.activity_name,NEW.field_location,NEW.game_phase,NEW.category,NEW.positions_involved,NEW.number_of_players,NEW.activity_details,NEW.visibility,NEW.club_id) IS DISTINCT FROM ROW(OLD.activity_name,OLD.field_location,OLD.game_phase,OLD.category,OLD.positions_involved,OLD.number_of_players,OLD.activity_details,OLD.visibility,OLD.club_id);
 -- A generated preview may change paths on every save; only count file changes for noneditable activities.
 changed_file := NEW.creator_state IS NULL AND OLD.creator_state IS NULL AND ROW(NEW.file_path,NEW.file_name,NEW.file_type,NEW.file_bucket) IS DISTINCT FROM ROW(OLD.file_path,OLD.file_name,OLD.file_type,OLD.file_bucket);
 IF changed_content OR changed_metadata OR changed_file THEN
  INSERT INTO public.user_analytics_events(user_id,event_type,entity_id,event_source,metadata) VALUES(u,'activity_updated',NEW.id,'database',jsonb_build_object('content_changed',changed_content,'metadata_changed',changed_metadata,'file_changed',changed_file));
 END IF;
 -- Only edits to existing animations; first conversion remains a creation event.
 IF public.ab3_analytics_animated(OLD.creator_state) AND public.ab3_analytics_animated(NEW.creator_state) AND changed_content THEN
  INSERT INTO public.user_analytics_events(user_id,event_type,entity_id,event_source) VALUES(u,'animation_updated',NEW.id,'database');
 END IF;
 RETURN NEW;
EXCEPTION WHEN OTHERS THEN RAISE WARNING 'Analytics update event failed: %',SQLSTATE; RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.ab3_analytics_update() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS ab3_analytics_activity_update ON public.activities;
CREATE TRIGGER ab3_analytics_activity_update AFTER UPDATE ON public.activities FOR EACH ROW EXECUTE FUNCTION public.ab3_analytics_update();
CREATE OR REPLACE FUNCTION public.ab3_analytics_report(p_start timestamptz DEFAULT NULL,p_end timestamptz DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE result jsonb;
BEGIN
 IF auth.uid() IS NULL OR NOT coalesce(public.is_admin(),false) THEN RAISE EXCEPTION 'Administrator required'; END IF;
 WITH all_events AS (
 SELECT user_id,event_type,entity_id,created_at FROM public.user_analytics_events
 UNION ALL SELECT user_id,'login',NULL::uuid,login_at FROM public.user_login_audit
 ), filtered AS (SELECT * FROM all_events WHERE (p_start IS NULL OR created_at>=p_start) AND (p_end IS NULL OR created_at<p_end)), counts AS (SELECT user_id,event_type,count(*) n FROM filtered GROUP BY 1,2
 UNION ALL SELECT user_id,'unique_activities_updated',count(DISTINCT entity_id) FROM filtered WHERE event_type='activity_updated' GROUP BY user_id
 UNION ALL SELECT user_id,'unique_animations_updated',count(DISTINCT entity_id) FROM filtered WHERE event_type='animation_updated' GROUP BY user_id), metrics AS (SELECT user_id,jsonb_object_agg(event_type,n) vals FROM counts GROUP BY 1), summary AS (SELECT user_id,count(DISTINCT entity_id) FILTER(WHERE event_type='download') unique_downloads,count(DISTINCT (created_at AT TIME ZONE 'America/Chicago')::date) active_days,max(created_at) last_activity FROM filtered GROUP BY 1), logins AS (SELECT user_id,max(login_at) last_login FROM public.user_login_audit GROUP BY 1)
 SELECT coalesce(jsonb_agg(to_jsonb(p0)), '[]') INTO result FROM (SELECT p.id,p.name,p.email,p.role,coalesce(c.name,'') club,p.subscription_status,coalesce(m.vals,'{}') metrics,coalesce(s.unique_downloads,0) unique_downloads,coalesce(s.active_days,0) active_days,s.last_activity,l.last_login FROM public.profiles p LEFT JOIN public.clubs c ON c.id=p.club_id LEFT JOIN metrics m ON m.user_id=p.id LEFT JOIN summary s ON s.user_id=p.id LEFT JOIN logins l ON l.user_id=p.id) p0;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.ab3_analytics_report(timestamptz,timestamptz) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.ab3_analytics_report(timestamptz,timestamptz) TO authenticated;
COMMIT;
