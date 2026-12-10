-- Read-only. Run after migration 06.
SELECT p.id AS user_id,p.email,count(*) AS ios_activities_uploaded,
 count(*) FILTER (WHERE e.historical) AS historical_estimated,
 count(*) FILTER (WHERE NOT e.historical) AS tracked_new_uploads
FROM public.user_analytics_events e LEFT JOIN public.profiles p ON p.id=e.user_id
WHERE e.event_type='ios_activity_uploaded' GROUP BY p.id,p.email ORDER BY count(*) DESC;
SELECT EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.activities'::regclass AND tgname='ab3_analytics_ios_upload' AND tgenabled IN ('O','A')) AS upload_trigger_enabled,
 (SELECT relrowsecurity FROM pg_class WHERE oid='public.user_analytics_events'::regclass) AS rls_enabled,
 EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='user_analytics_events' AND policyname='analytics_admin_read') AS admin_policy_exists,
 (SELECT count(*) FROM public.activities a WHERE NOT coalesce(a.is_curriculum_activity,false) AND a.copied_from_activity_id IS NULL AND a.creator_state->>'sourcePlatform'='ios' AND NOT EXISTS(SELECT 1 FROM public.user_analytics_events e WHERE e.event_type='ios_activity_uploaded' AND e.entity_id=a.id)) AS current_ios_records_without_event;
