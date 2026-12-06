# Curriculum update

New route: `/curriculum`. The dashboard tile is between Team Planning and Import Activities. Desktop/mobile header links are included. The route uses the existing ProtectedPage. Recommended activities and their background retrieval are disabled for now. No database schema, authentication, environment variables, or dependencies were changed.

## Content
`lib/curriculumData.json` contains the source document's U8–U12 technical, expanded receiving and game intelligence matrix entries, age narratives, scales, cues and benchmarks. The incoming U13 expectations are grouped by related competency; the source does not contain a detailed U13 matrix. The eight competency tabs are an organizational adaptation. The proficiency buttons map Beginner to source levels 1–2, Intermediate to 3, and Advanced to 4–5; they do not assert distinct official age/proficiency milestones. Intermediate is the default. Training context guidance is an implementation addition.

Development references use structured headings, bullets, bold competency labels, and objective/success callouts. Source milestone wording is unchanged.

## Deployment / verification
Replace the project files with this archive or merge the changed files. Run `npm ci`, then `npm run build` in the normal development environment. Confirm `/curriculum` loads after login, all six age tabs, three proficiency buttons, and eight competency areas work, receiving includes 22 expanded entries, development references expand correctly, and mobile navigation fits. TypeScript syntax transpilation passed for the four new/modified TSX files. Full build and live Supabase testing were not performed because the sandbox dependency cache was incomplete and no live credentials were supplied.

Changed files: `app/page.tsx`, `components/AppHeader.tsx`, `app/curriculum/page.tsx`, `components/CurriculumClient.tsx`, `lib/curriculumData.json`, `public/curriculum.svg`.
