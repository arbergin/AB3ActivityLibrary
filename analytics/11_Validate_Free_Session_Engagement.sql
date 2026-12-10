-- Read-only validation of migration 10.
SELECT
 coalesce((SELECT relrowsecurity FROM pg_class WHERE oid=to_regclass('public.free_session_events')),false) AS rls_enabled,
 NOT has_table_privilege('anon','public.free_session_events','SELECT') AND NOT has_table_privilege('authenticated','public.free_session_events','SELECT') AS direct_reads_blocked,
 NOT has_function_privilege('anon','public.ab3_record_free_session_event(uuid,text,integer)','EXECUTE') AND NOT has_function_privilege('authenticated','public.ab3_record_free_session_event(uuid,text,integer)','EXECUTE') AS direct_writes_blocked,
 has_function_privilege('service_role','public.ab3_record_free_session_event(uuid,text,integer)','EXECUTE') AS server_record_enabled,
 NOT has_function_privilege('anon','public.ab3_free_session_report(timestamptz,timestamptz)','EXECUTE') AND has_function_privilege('authenticated','public.ab3_free_session_report(timestamptz,timestamptz)','EXECUTE') AS report_grants_correct;
