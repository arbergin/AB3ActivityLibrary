-- Run after migrations 01–05. Records a subset of activity creations, not an additional creation.
BEGIN;
CREATE OR REPLACE FUNCTION public.ab3_analytics_ios_upload() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE u uuid;
BEGIN
 IF coalesce(NEW.is_curriculum_activity,false) OR NEW.copied_from_activity_id IS NOT NULL
 OR (NEW.creator_state->>'sourcePlatform') IS DISTINCT FROM 'ios' THEN RETURN NEW; END IF;
 SELECT id INTO u FROM public.profiles WHERE lower(email)=lower(NEW.created_by)
 AND (SELECT count(*) FROM public.profiles WHERE lower(email)=lower(NEW.created_by))=1;
 IF u IS NOT NULL THEN
  INSERT INTO public.user_analytics_events(user_id,event_type,entity_id,event_source,created_at,dedupe_key)
  VALUES(u,'ios_activity_uploaded',NEW.id,'ios',now(),'ios_activity_uploaded:'||NEW.id) ON CONFLICT DO NOTHING;
 END IF;
 RETURN NEW;
EXCEPTION WHEN OTHERS THEN RAISE WARNING 'iOS analytics event failed: %',SQLSTATE; RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.ab3_analytics_ios_upload() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS ab3_analytics_ios_upload ON public.activities;
CREATE TRIGGER ab3_analytics_ios_upload AFTER INSERT ON public.activities FOR EACH ROW EXECUTE FUNCTION public.ab3_analytics_ios_upload();
-- Historical origin markers establish current known iOS origin, not actual upload time.
WITH owners AS (
 SELECT lower(email) email,min(id::text)::uuid user_id FROM public.profiles GROUP BY lower(email) HAVING count(*)=1
)
INSERT INTO public.user_analytics_events(user_id,event_type,entity_id,event_source,created_at,historical,dedupe_key,metadata)
SELECT o.user_id,'ios_activity_uploaded',a.id,'ios',a.created_at,true,'ios_activity_uploaded:'||a.id,
 jsonb_build_object('date_estimated',true,'date_basis','activity_created_at','origin_basis','creator_state.sourcePlatform')
FROM public.activities a JOIN owners o ON lower(a.created_by)=o.email
WHERE NOT coalesce(a.is_curriculum_activity,false) AND a.copied_from_activity_id IS NULL
 AND a.creator_state->>'sourcePlatform'='ios'
ON CONFLICT DO NOTHING;
COMMIT;
