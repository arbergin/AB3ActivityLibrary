-- Run after existing analytics migrations. No table or policy changes.
BEGIN;
CREATE OR REPLACE FUNCTION public.ab3_record_analytics(p_type text,p_entity uuid DEFAULT NULL,p_metadata jsonb DEFAULT '{}'::jsonb,p_event_id uuid DEFAULT gen_random_uuid()) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
 IF p_type NOT IN ('regular_search','coaching_search','coaching_expanded_search','another_session','download','activity_view','training_plan_view','training_plan_copy') THEN RAISE EXCEPTION 'Unsupported event'; END IF;
 IF octet_length(p_metadata::text)>8192 THEN RAISE EXCEPTION 'Metadata too large'; END IF;
 INSERT INTO public.user_analytics_events(id,user_id,event_type,entity_id,metadata) VALUES(p_event_id,auth.uid(),p_type,p_entity,coalesce(p_metadata,'{}')) ON CONFLICT(id) DO NOTHING;
END $$;
REVOKE ALL ON FUNCTION public.ab3_record_analytics(text,uuid,jsonb,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.ab3_record_analytics(text,uuid,jsonb,uuid) TO authenticated;
COMMIT;
