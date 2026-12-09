SELECT event_type,historical,count(*) FROM public.user_analytics_events GROUP BY 1,2 ORDER BY 1,2;
SELECT tablename,policyname,cmd,qual FROM pg_policies WHERE schemaname='public' AND tablename='user_analytics_events';
SELECT trigger_name,event_object_table,event_manipulation FROM information_schema.triggers WHERE trigger_name LIKE 'ab3_analytics_%';
SELECT count(*) AS unattributed_noncurriculum_activities FROM public.activities a WHERE NOT coalesce(a.is_curriculum_activity,false) AND (SELECT count(*) FROM public.profiles p WHERE lower(p.email)=lower(a.created_by))<>1;
