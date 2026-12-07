# Curriculum update

New route: `/curriculum`. The dashboard tile is between Team Planning and Import Activities. Desktop/mobile header links are included. The route uses the existing ProtectedPage. Recommended activities and their background retrieval are disabled for now. No database schema, authentication, environment variables, or dependencies were changed.

## Content
`lib/curriculumData.json` contains the source document's U8–U12 technical, expanded receiving and game intelligence matrix entries, age narratives, scales, cues and benchmarks. The incoming U13 expectations are grouped by related competency; the source does not contain a detailed U13 matrix. The eight competency tabs are an organizational adaptation. The proficiency buttons map Beginner to source levels 1–2, Intermediate to 3, and Advanced to 4–5; they do not assert distinct official age/proficiency milestones. Intermediate is the default. Training context guidance is an implementation addition.

Development references use structured headings, bullets, bold competency labels, and objective/success callouts. Source milestone wording is unchanged.

## Deployment / verification
Replace the project files with this archive or merge the changed files. Run `npm ci`, then `npm run build` in the normal development environment. Confirm `/curriculum` loads after login, all six age tabs, three proficiency buttons, and eight competency areas work, receiving includes 22 expanded entries, development references expand correctly, and mobile navigation fits. TypeScript syntax transpilation passed for the four new/modified TSX files. Full build and live Supabase testing were not performed because the sandbox dependency cache was incomplete and no live credentials were supplied.

Changed files: `app/page.tsx`, `components/AppHeader.tsx`, `app/curriculum/page.tsx`, `components/CurriculumClient.tsx`, `lib/curriculumData.json`, `public/curriculum.svg`.

## Numerical advantages pilot

The original pilot covered U10 / Intermediate / Game Intelligence / Numerical advantages (Exploit 2v1 / 3v2). It is now one of 15 expandable Game Intelligence competencies. The three original coaching templates are stored in `lib/curriculumActivities.ts`. The shared read-only Activity Library previews and editable creator drafts use the same pitch object and line definitions. The dedicated protected route `/create/curriculum/[templateId]` initializes an unsaved copy with fresh IDs and private visibility by default, using the existing creator metadata form and save permissions. No database migration is needed. Screenshot drafts and their trace images remain separate. To expand the curriculum, add a group keyed by age, proficiency, area, competency and milestone with template definitions and unique template IDs.

## Activity starting conditions
Each curriculum template now requires `startingConditions` and `restartAndRotation`. The shared activityDetailSections function renders both in the curriculum and serializes them into the editable draft. Starting conditions specify ball origin, delivery, receiving orientation/movement, pressure and activation. Progressions vary service and receiving conditions without requiring a predetermined solution. The three original pilot diagrams remain illustrative snapshots of play after entry/service. The 42 new templates depict initial positions and initial ball location.

## U10 Intermediate Game Intelligence expansion

All 15 Game Intelligence rows now have three activities each (45 total: 42 new plus the three original Numerical Advantages templates). The additional technical-domain Scanning row in the same matrix is intentionally not expandable. The expansion is scoped to U10 / Intermediate / Game Intelligence. Other ages, levels, and areas retain their previous behavior.

New data: `lib/curriculumU10GameIntelligence.json`. The shared registry in `lib/curriculumActivities.ts` combines the original three activities with the 42 new ones; all template IDs are unique. Each new template has native editable objects/lines, starting conditions, restart/rotation, rules, progressions/regressions, coaching points and guided discovery. The new templates carry game-phase and category metadata into the existing private unsaved creator draft. For diagrams with coach service, the ball is shown just outside the field at the service location. The diagrams are starting snapshots rather than animations.

The competency matrix uses exact competency, domain and milestone matching, with one competency expanded at a time. Desktop and mobile use the same activity card component with competency-specific headings. The existing browser-session selection behavior remains unchanged.

Validation performed: strict TypeScript check of the activity registry and data types; TypeScript syntax transpilation of the three changed TS/TSX modules; exact registry-to-matrix coverage, unique IDs, valid coordinates, player counts, all instructional sections, preview/draft object counts, private defaults, game-phase/category metadata and independent copy generation for all 45 templates. Full Next.js build, live browser layout, visual comparison of the new diagrams, and end-to-end Supabase saving remain to be checked in the deployment environment.

Files changed in this release: `components/CurriculumClient.tsx`, `components/CurriculumActivities.tsx`, `lib/curriculumActivities.ts`, `lib/curriculumU10GameIntelligence.json`, and this README. No schema or dependency changes.

## U9 Intermediate Game Intelligence expansion

Added 45 original U9 activities across the 15 Game Intelligence competencies, using the existing U9 matrix milestones exactly. U9 emphasizes recognizing simple advantages and choosing between options, with manageable opposition, mainly 1v1, 2v1, 2v2 and 3v3. The activities include native editable starting-position diagrams, explicit service or dribble entry, receiving orientation and movement for pass starts, activation, scoring, restarts and rotations, progressions, regressions, coaching points and guided questions. The diagrams are starting snapshots; repeated field and formation layouts are intentional. The shared registry now contains 90 activities across U9 and U10; U10 content and all UI behavior are unchanged. The technical Scanning row remains excluded.

Changed files: `lib/curriculumU9GameIntelligence.json` (new), `lib/curriculumActivities.ts`, and this README. Strict registry TypeScript compilation and automated checks for all 90 templates passed (exact matrix matches, three per competency, unique template/object IDs, valid object coordinates, player/ball counts, required instructional sections, private editable drafts and independent draft IDs). Full production build, browser and visual diagram checks, and live Supabase saving have not been performed. No new dependencies or database changes.

## U9 Intermediate full curriculum
Added 105 technical templates in `lib/curriculumU9Technical.json`. U9 lookup is shared across tabs by competency, domain and milestone; technical Combination play shares the existing pass-and-move templates. Technical Scanning now has its own templates. Chest control is optional exposure only, not a U9 requirement. Each row has three activities; diagrams use shared native objects and the existing draft creator. Technical templates use a common family of directional setups with skill-specific entry conditions and coaching cues. U10 scope unchanged.

## U10 Intermediate full curriculum
Added 105 technical templates in `lib/curriculumU10Technical.json` (35 competency groups). U10 now shares overlapping Game Intelligence activities across tabs, including technical Combination play, and adds technical Scanning. All 69 displayed rows across eight tabs resolve to exactly three activities for each of U9 and U10. Total registry: 300 unique activities, 150 per age. New templates use reusable directional field layouts (primarily 2v1, 3v2 and 4v4), with competency-specific starting instructions and questions. Gentle aerial feeds are introduced without contested aerial challenges or heading. Strict registry TypeScript checking and automated coverage, ID, coordinate, player count and instructional section checks passed. Full Next.js build, live browser testing, individual visual diagram inspection and end-to-end saving were not performed. No database or dependency changes.

## U8 Intermediate expansion

150 templates across 50 unique competency groups in `lib/curriculumU8Intermediate.json`. Combination play is shared between the technical and game-intelligence rows. Chest control is not a required U8 milestone; its activities focus on safe low-ball control. Thigh exposure is optional. Diagrams use reusable starting layouts. U9 and U10 templates are unchanged.

## U11 Intermediate expansion
150 templates across 50 unique competencies, shared across all eight tabs. The technical Combination play row shares the third-player Game Intelligence templates. Activities use stage-based reusable layouts, U11-specific cues, receiving conditions and progressions. Existing U8–U10 content is unchanged. U12/U13 and other proficiency levels are unchanged.

### U12 Intermediate expansion
150 templates in `lib/curriculumU12Intermediate.json`, mapped to 50 unique competencies across all eight tabs. Templates use the existing editable diagram schema and Develop / Challenge / Apply progression, with U12 emphasis on game-speed execution, anticipation and manipulating pressure. Overlapping rows share templates. Existing U8–U11 activities are unchanged. U13 and other proficiency levels are not expanded.


### U13 Intermediate expansion
75 templates in `lib/curriculumU13Intermediate.json`, covering all 47 displayed incoming U13 expectation rows (25 unique competency/domain pairs) across eight tabs. U13 intentionally uses the existing incoming-player expectations rather than a new age-specific matrix. The three-stage templates use reusable native starting-position layouts, progressively larger directional games, and transfer questions linking decisions to 11v11 roles. The shared both-feet group covers receiving, passing and finishing. The transition group covers both attacking and defensive transitions. U13 matching uses competency and domain, since its third column is proficiency evidence rather than an age milestone. U8–U12 content remains unchanged; Beginner and Advanced remain unexpanded. No database or dependency changes.

### Activity design variety pilot: U10 Intermediate — Dribbling

Replaced 21 activities for the seven Dribbling competency rows (Ball mastery, Dribbling, 1v1 attacking, Turning, Shielding, Spatial awareness and Possession). Existing IDs and shared competency mappings are retained; Spatial awareness and Possession also appear in other tabs. The new diagrams use individually specified player roles, gate locations, zones, channels, multiple balls where applicable and varied scoring rules. All other activities are unchanged. The source archive does not include a live Supabase activity export; the new designs are original, not copies of live library records. The remaining 804 activities have not been redesigned in this pilot.

### U10 Intermediate redesign — all competency areas

Preserved the 21 previously redesigned Dribbling templates exactly, including shared Spatial awareness and Possession groups. Replaced the remaining 129 U10 templates (90 technical, 36 additional Game Intelligence, and three Numerical advantages). All 150 U10 activity IDs and all 69 displayed U10 Intermediate competency mappings are retained. The other 675 age-specific activities are unchanged. The numerical-advantage templates now reside in `lib/curriculumU10NumericalAdvantages.json` and are imported by the existing registry; creator links remain stable.

The replacement designs have individual setups, starting positions, equipment, field markings, rules, restarts, progressions, regressions, coaching points and discovery questions. They include parallel skill lanes, triangular passing environments, moving targets, multi-server receiving, safe low-ball service stations, split-line screens, pressure and cover channels, finishing waves, receiving pockets, corner targets, target games, multi-zone possession and changing-number transition activities. Native diagrams are starting snapshots; where pitch dimensions are specified the coordinates are fitted to the stated width/length ratio on the canonical 3:4 pitch. Dotted markings represent zones, channels or reference lines, not compulsory movements. Gentle aerial reception is separated from live defensive challenges and does not require heading. Aerial control and chest work are age-appropriate introductions, not forced actions.

The 129 replacement templates have 129 distinct exact object/line layouts and 88 different combinations of object and player-color counts; these are automated structural metrics, not a claim that every training format is entirely unrelated. Player counts range from 2 to 12. Some useful activity formats recur intentionally across related competencies, with different setups and learning problems. These are original designs; the live Supabase activity collection has not been reviewed because it is not included in the source archive.

Changed files: `lib/curriculumU10Technical.json`, `lib/curriculumU10GameIntelligence.json`, `lib/curriculumU10NumericalAdvantages.json` (new), `lib/curriculumActivities.ts`, and this README. No schema, UI, or dependency changes. Strict registry TypeScript check and the existing automated coverage/draft tests passed for all 825 activities and 392 displayed rows. Additional checks confirm the preserved 21 templates are identical to the previous release, all 129 replacements retain their prior IDs, player counts match objects, coordinates are valid, object positions do not exactly overlap, and all required sections are present. Full production build, live browser rendering and Supabase saving have not been tested.

## U8 Intermediate redesign
All 150 U8 templates replaced with competency-specific, age-appropriate playing environments, preserving template IDs and existing mappings. U10 redesign and all other ages retained byte-for-byte. Optional aerial/thigh exploration is unopposed with gentle service; chest control is not a U8 requirement. No heading.

## U9 Intermediate redesign
All 150 U9 templates (105 technical and 45 game intelligence) replaced with age-appropriate competency-specific training designs. Existing IDs, competency mappings, U8 and U10 designs, and other ages preserved. Exact native layout signatures and activity names checked against the U8/U10 designs; shared training concepts are still intentional. Chest control is optional, gentle and unopposed, not a required milestone. No heading.

## U11 Intermediate redesign
Replaced 150 templates across 50 competencies; existing IDs and competency mappings retained. Compared exact diagram signatures and names against 450 redesigned U8–U10 activities. Other ages unchanged. No heading in service activities; use safe, controlled feeds. Exact uniqueness is not a measure of pedagogical quality.

## U12 Intermediate redesign
Replaced 150 templates across 50 competencies; existing IDs and competency mappings retained. Compared exact diagram signatures and names against 600 redesigned U8–U11 activities. Other ages unchanged. No heading in service activities; use safe, controlled feeds. Exact uniqueness is not a measure of pedagogical quality.

## U13 Intermediate redesign
Replaced 75 templates across 25 competencies; existing IDs and competency mappings retained. Compared exact diagram signatures and names against 750 redesigned U8–U12 activities. Other ages unchanged. No heading in service activities; use safe, controlled feeds. Exact uniqueness is not a measure of pedagogical quality.


## Curriculum catalog

- `/curriculum` is the protected curriculum landing page and remains the destination of the home tile and header navigation.
- `/curriculum/u8-u13-development` contains the existing development curriculum and its unchanged activity templates.
- `lib/curriculumCatalog.ts` lists curricula and their display metadata. Add a catalog entry and matching route for future curricula. Counts are display metadata and should be updated when content expands.
- The existing session storage selection key and draft creation route are unchanged. Draft return links lead back to the development curriculum.

## Phase 3 pilot
See separate Phase 3 deployment SQL and README. Published database records replace matching JSON templates; remaining templates stay intact. Official web activities are copy-only during pilot, including for administrators.

## Phase 5 database cutover
Deploy this website before running the separate Phase 5 activation SQL. The catalog and selected competency records use Supabase. Activity records are fetched by competency UUID and association order when expanded. `curriculums.use_database_activities` switches the existing development curriculum from the transitional JSON fallback to database-only activity retrieval. Prior to activation, the original JSON templates are lazy-loaded as a backup; after activation, they are retained in source but not loaded by the normal Curriculum screen. Development references and Beginner/Advanced reference matrices remain unchanged. Generic published curricula use `/curriculum/[slug]`; the established U8–U13 page retains its layout. Official edit/copy, search, sessions, download and storage protections introduced in Phase 3 remain unchanged. See the separate Phase 5 SQL package README for execution and acceptance testing.
# AB3 Phase 6 — Manage Curricula

Prerequisites: Phase 5 database foundation and full activation. No schema mutation or data import is required. This website update preserves the current JSON fallback and all database records. Keep your database backup and Phase 5 ZIP.

## Deploy
Extract the website ZIP into the existing AB3 Activity Library repository using your normal update workflow. Review `git status` and commit/push the files. Confirm the latest Vercel deployment is Ready before testing. No activation SQL is required.

## Administration
Sign in with an existing site admin account and open Settings → Manage Curricula (`/settings/curricula`). The page uses the existing authenticated Supabase browser client and Phase 1 RLS; it does not expose a service role key. Regular users are denied by the admin profile check, and the existing database policies enforce write permissions.

- Select an existing catalog card, edit name/description/order/publication status, and save. A new curriculum defaults to unpublished and database-backed. Its slug is fixed after creation; no catalog deletion is provided.
- Create or select competencies; age, proficiency, area, domain, milestone, evidence and order are stored per competency. Use the exact existing labels on the U8–U13 specialized page, which retains its fixed six ages, three levels, eight areas and static development references. Other curricula get their selectors from database competency records, even before adding activities. Removing a competency removes its links, not the activities. The specialized page can still display baseline reference text when a selection has no database rows.
- Select a competency, search existing official activities, and Associate. This references the original UUID. Change the numeric order and leave the field to save; use unique order values for predictable sequencing. Remove link affects only that competency.
- Create a new activity: open Activity Creator in a new tab, save an editable activity with PNG preview under your admin account, return to Manage Curricula, click Refresh, choose “My saved activities — create official copy,” then Create official copy & associate. This intentionally creates a separate official record and preserves the saved source. It starts hidden; activate after review. Do not click repeatedly; if an association fails, search the official list for the already-created hidden record and associate it instead of creating another copy. Other users' personal activities are not promoted by this workflow. This prevents inadvertently making another user's private activity public.
- Edit original opens a separate administrator-only editor at `/settings/curricula/edit/<id>`. It uses the existing Activity Creator and saves back to the original UUID, preserving the official key, owner, hidden status and Everyone visibility. The new PNG is uploaded to the protected curriculum bucket at a unique path; older previews are not deleted. If upload succeeds and database update fails, an unreferenced preview can remain. Official save failures are reported rather than falling back to local-only saves.
- Retire hides an official activity from new discovery across all curricula and search; the original row and session/copy relationships are retained. Activate restores visibility. Hidden is not confidentiality; existing everyone-visible records and public preview URLs are not made private by retirement. Unpublishing a catalog removes its navigation/associations from public curriculum discovery, but independently active official activities can still appear in Activity Search.
- Regular users continue using Edit/Save Activity / Create Copy and Add to Session exactly as before. General edit controls remain read-only for official activities; the admin editor is separate.

## Validation
Before modifying the existing 825 originals, run both included read-only SQL files and check the baseline: 825 active official activities, 392 competencies, 1,176 links for the development curriculum. After changes, counts may legitimately differ. The second SQL audit checks protection and preview metadata, not actual authorization. Verify with a disposable unpublished curriculum, a new competency and a new saved activity first. Test admin save, link/order/unlink, official edit, retire/reactivate, copy, and session display. Test with a regular account that direct admin URLs deny access and actual unauthorized writes are rejected by RLS. Do not modify or retire the live U8–U13 originals solely for testing. Use a staging project if possible.

The original Phase 5 strict manifest validator is a point-in-time migration check. After intentional edits, new records or reordering, it may no longer match the original manifest; use the new audit queries instead. The original JSON files are retained pending final cleanup. Existing legacy Storage policies are not changed. No full production build or live database/browser permission test was performed for this release.
