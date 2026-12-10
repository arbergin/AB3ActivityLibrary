SELECT rowsecurity AS rls_enabled,
 NOT has_table_privilege('anon','public.curriculum_preview_events','SELECT') AS anonymous_read_blocked,
 NOT has_table_privilege('authenticated','public.curriculum_preview_events','SELECT') AS direct_user_read_blocked,
 NOT has_function_privilege('anon','public.ab3_curriculum_preview_report(timestamptz,timestamptz)','EXECUTE') AS anonymous_report_blocked,
 has_function_privilege('service_role','public.ab3_record_curriculum_preview_event(uuid,text,text,text,text)','EXECUTE') AS server_tracking_enabled,
 NOT has_function_privilege('authenticated','public.ab3_record_curriculum_preview_event(uuid,text,text,text,text)','EXECUTE') AS direct_user_tracking_blocked
FROM pg_tables WHERE schemaname='public' AND tablename='curriculum_preview_events';
