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
