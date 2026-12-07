# AB3 Curriculum — Phase 7

Supabase is the sole source of official activities, catalog counts, and competency associations. The U8–U13 development reference (`lib/curriculumData.json`) remains intact, including Beginner and Advanced reference matrices. Empty reference rows do not imply saved activities. Official activities load only when their database competency is expanded. Old template-ID copy links resolve to existing database records; no local activity fallback remains.

## Deployment
Confirm Phase 6 administration acceptance tests and a recoverable database backup first. Keep the separate original-template archive and Phase 6 website ZIP offline. Extract Phase 7 over the repository; run `powershell -ExecutionPolicy Bypass -File .\PHASE7-REMOVE-LEGACY.ps1` from its root to remove the obsolete files that an overlay extraction cannot delete. Review `git status`, then `git add -A`, commit and push. Confirm Vercel Ready. No SQL schema or data changes. Do not run the Phase 5 deactivation script expecting JSON fallback on Phase 7. Roll back to Phase 6 first if fallback is required.

Run Phase 6 read-only administration and protection checks after deployment. Test all age groups, proficiency references, competency expansion, search, sessions, copies, official admin edits, and regular-user permissions. The existing use_database_activities column is retained for compatibility with Phase 6 and administration; Phase 7 does not use it to choose a content source. Legacy storage policies are unchanged.
