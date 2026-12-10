-- Read-only checks. Zero update events are expected until authenticated edits occur.
SELECT tgname, tgenabled, pg_get_triggerdef(oid) AS definition FROM pg_trigger
WHERE tgrelid='public.activities'::regclass AND tgname IN ('ab3_analytics_activity','ab3_analytics_activity_update');
SELECT event_type,count(*) AS total_events,count(DISTINCT entity_id) AS distinct_entities
FROM public.user_analytics_events WHERE event_type IN ('activity_updated','animation_updated') GROUP BY event_type;
SELECT p.relrowsecurity AS rls_enabled, EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='user_analytics_events' AND policyname='analytics_admin_read') AS admin_policy_exists,
 position('unique_activities_updated' in pg_get_functiondef('public.ab3_analytics_report(timestamptz,timestamptz)'::regprocedure))>0 AS update_report_installed
FROM pg_class p WHERE p.oid='public.user_analytics_events'::regclass;
