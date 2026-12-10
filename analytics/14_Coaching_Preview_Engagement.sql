BEGIN;
CREATE TABLE IF NOT EXISTS public.coaching_preview_events (
 id uuid PRIMARY KEY,
 event_type text NOT NULL CHECK(event_type IN ('page_view','preview_search','locked_click','registration_click')),
 age_group text NOT NULL CHECK(age_group IN ('U8','U9','U10','U11','U12','U13')),
 challenge_id text NOT NULL CHECK(challenge_id IN ('0','1','2','4','5')),
 feature text CHECK((event_type='locked_click' AND feature IS NOT NULL AND feature IN ('custom_challenge','focused_practice','final_play','another_session','expanded_search','view_more','create_session','download','edit')) OR (event_type<>'locked_click' AND feature IS NULL)),
 created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.coaching_preview_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.coaching_preview_events FROM PUBLIC,anon,authenticated;
CREATE INDEX IF NOT EXISTS coaching_preview_events_date_idx ON public.coaching_preview_events(created_at);
CREATE OR REPLACE FUNCTION public.ab3_record_coaching_preview_event(p_id uuid,p_type text,p_age text,p_challenge text,p_feature text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
BEGIN
 PERFORM pg_advisory_xact_lock(83430214);
 IF (SELECT count(*) FROM public.coaching_preview_events WHERE created_at>=now()-interval '1 minute')>=600 THEN RETURN; END IF;
 INSERT INTO public.coaching_preview_events(id,event_type,age_group,challenge_id,feature) VALUES(p_id,p_type,p_age,p_challenge,p_feature) ON CONFLICT(id) DO NOTHING;
END $$;
REVOKE ALL ON FUNCTION public.ab3_record_coaching_preview_event(uuid,text,text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ab3_record_coaching_preview_event(uuid,text,text,text,text) TO service_role;
CREATE OR REPLACE FUNCTION public.ab3_coaching_preview_report(p_start timestamptz DEFAULT NULL,p_end timestamptz DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE result jsonb;
BEGIN
 IF auth.uid() IS NULL OR NOT coalesce(public.is_admin(),false) THEN RAISE EXCEPTION 'Administrator required'; END IF;
 WITH events AS (SELECT * FROM public.coaching_preview_events WHERE (p_start IS NULL OR created_at>=p_start) AND (p_end IS NULL OR created_at<p_end)),
 totals AS (SELECT count(*) FILTER(WHERE event_type='page_view') AS page_view,count(*) FILTER(WHERE event_type='preview_search') AS preview_search,count(*) FILTER(WHERE event_type='locked_click') AS locked_click,count(*) FILTER(WHERE event_type='registration_click') AS registration_click FROM events),
 selections AS (SELECT age_group,challenge_id,count(*) AS count FROM events WHERE event_type='preview_search' GROUP BY 1,2),
 features AS (SELECT feature,count(*) AS count FROM events WHERE event_type='locked_click' GROUP BY 1)
 SELECT to_jsonb(totals)||jsonb_build_object('selections',coalesce((SELECT jsonb_agg(to_jsonb(selections) ORDER BY count DESC,age_group,challenge_id) FROM selections),'[]'::jsonb),'features',coalesce((SELECT jsonb_agg(to_jsonb(features) ORDER BY count DESC,feature) FROM features),'[]'::jsonb)) INTO result FROM totals;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.ab3_coaching_preview_report(timestamptz,timestamptz) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.ab3_coaching_preview_report(timestamptz,timestamptz) TO authenticated;
COMMIT;
