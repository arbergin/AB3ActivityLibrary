-- Run after migrations 01–09. No changes to activity or registered-user analytics policies.
BEGIN;
CREATE TABLE IF NOT EXISTS public.free_session_events (
 id uuid PRIMARY KEY,
 event_type text NOT NULL CHECK (event_type IN ('page_view','activity_download','session_download','registration_click')),
 activity_index smallint,
 created_at timestamptz NOT NULL DEFAULT now(),
 CHECK ((event_type='activity_download' AND activity_index IS NOT NULL AND activity_index BETWEEN 0 AND 2) OR (event_type<>'activity_download' AND activity_index IS NULL))
);
ALTER TABLE public.free_session_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.free_session_events FROM PUBLIC,anon,authenticated;
CREATE INDEX IF NOT EXISTS free_session_events_date_idx ON public.free_session_events(created_at);
-- Only the server-side service role may record events. An upper bound limits storage growth from abuse.
CREATE OR REPLACE FUNCTION public.ab3_record_free_session_event(p_id uuid,p_type text,p_activity_index integer DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
BEGIN
 IF p_type IS NULL OR p_type NOT IN ('page_view','activity_download','session_download','registration_click') OR p_id IS NULL THEN RAISE EXCEPTION 'Invalid event'; END IF;
 IF (p_type='activity_download' AND (p_activity_index IS NULL OR p_activity_index NOT BETWEEN 0 AND 2)) OR (p_type<>'activity_download' AND p_activity_index IS NOT NULL) THEN RAISE EXCEPTION 'Invalid activity index'; END IF;
 PERFORM pg_advisory_xact_lock(83430210);
 IF (SELECT count(*) FROM public.free_session_events WHERE created_at>=now()-interval '1 minute')>=600 THEN RETURN; END IF;
 INSERT INTO public.free_session_events(id,event_type,activity_index) VALUES(p_id,p_type,p_activity_index::smallint) ON CONFLICT(id) DO NOTHING;
END $$;
REVOKE ALL ON FUNCTION public.ab3_record_free_session_event(uuid,text,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ab3_record_free_session_event(uuid,text,integer) TO service_role;
CREATE OR REPLACE FUNCTION public.ab3_free_session_report(p_start timestamptz DEFAULT NULL,p_end timestamptz DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE result jsonb;
BEGIN
 IF auth.uid() IS NULL OR NOT coalesce(public.is_admin(),false) THEN RAISE EXCEPTION 'Administrator required'; END IF;
 SELECT jsonb_build_object('page_view',count(*) FILTER(WHERE event_type='page_view'),'activity_download',count(*) FILTER(WHERE event_type='activity_download'),'session_download',count(*) FILTER(WHERE event_type='session_download'),'registration_click',count(*) FILTER(WHERE event_type='registration_click')) INTO result
 FROM public.free_session_events WHERE (p_start IS NULL OR created_at>=p_start) AND (p_end IS NULL OR created_at<p_end);
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.ab3_free_session_report(timestamptz,timestamptz) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.ab3_free_session_report(timestamptz,timestamptz) TO authenticated;
COMMIT;
