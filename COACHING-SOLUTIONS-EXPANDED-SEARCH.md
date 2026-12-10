# Coaching Solutions expanded search

- Run analytics/08_Track_Expanded_Coaching_Searches.sql and then analytics/09_Validate_Expanded_Coaching_Searches.sql in Supabase before deploying. Do not rerun earlier migrations.
- Deploy as usual (`npm run build`). No new npm dependencies.
- The modal resets on open/close and Clear; previous Coaching Solutions localStorage entries are removed. Age must be selected, Intermediate is the default level.
- Initial curriculum matching and alternative-session logic are unchanged. Search All AB3 Activities is a separate action, searches visible non-curriculum activities via the authenticated Supabase client and existing RLS, ranks metadata, and shows 3 then 5 more at a time. Results do not change the recommended curriculum trio.
- Non-curriculum activities have no reliable age/level metadata. Explicit age mentions provide a small ranking preference, not a hard filter. The coach should review age and player suitability. Activities with little or no description can qualify on strong title/category evidence.
- Open and Add to Session use existing actions. Owners/admins can edit; other users can create an editable private copy using the existing duplication workflow, with source attribution. This creates a saved copy immediately, unlike the curriculum unsaved draft workflow.
- The new analytics event is coaching_expanded_search; only completed expanded searches count. No raw challenge text is stored. Existing reports and CSV use the new event count.

## Live checks
1. Sign in, open Coaching Solutions, enter a challenge, search and close. Reopen; fields should reset.
2. Select age and search; confirm curriculum trio and Suggest Another Session still work as before.
3. Click Search All AB3 Activities. Confirm non-curriculum results, permissions and three-plus-five paging; ensure curriculum results remain intact.
4. Try a challenge with no qualifying additional results. Confirm the empty state; try a different challenge and ensure old results disappear.
5. Test Open, Add to Session, owner edit and private copy as a non-admin; confirm no private activities owned by other users are shown.
6. As admin verify expanded search counts and CSV; ordinary search and another-session counts remain separate.

Validation in this package: TypeScript transpilation/syntax and synthetic ranking smoke tests. Live database, browser, full Next.js build and full type checking not performed.
