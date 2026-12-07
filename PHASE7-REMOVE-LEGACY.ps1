# Run from the website repository root AFTER extracting Phase 7.
$ErrorActionPreference = "Stop"
if (Test-Path -LiteralPath "lib/curriculumU10GameIntelligence.json") { Remove-Item -LiteralPath "lib/curriculumU10GameIntelligence.json" }
if (Test-Path -LiteralPath "lib/curriculumU10NumericalAdvantages.json") { Remove-Item -LiteralPath "lib/curriculumU10NumericalAdvantages.json" }
if (Test-Path -LiteralPath "lib/curriculumU10Technical.json") { Remove-Item -LiteralPath "lib/curriculumU10Technical.json" }
if (Test-Path -LiteralPath "lib/curriculumU11Intermediate.json") { Remove-Item -LiteralPath "lib/curriculumU11Intermediate.json" }
if (Test-Path -LiteralPath "lib/curriculumU12Intermediate.json") { Remove-Item -LiteralPath "lib/curriculumU12Intermediate.json" }
if (Test-Path -LiteralPath "lib/curriculumU13Intermediate.json") { Remove-Item -LiteralPath "lib/curriculumU13Intermediate.json" }
if (Test-Path -LiteralPath "lib/curriculumU8Intermediate.json") { Remove-Item -LiteralPath "lib/curriculumU8Intermediate.json" }
if (Test-Path -LiteralPath "lib/curriculumU9GameIntelligence.json") { Remove-Item -LiteralPath "lib/curriculumU9GameIntelligence.json" }
if (Test-Path -LiteralPath "lib/curriculumU9Technical.json") { Remove-Item -LiteralPath "lib/curriculumU9Technical.json" }
if (Test-Path -LiteralPath "lib/curriculumActivities.ts") { Remove-Item -LiteralPath "lib/curriculumActivities.ts" }
if (Test-Path -LiteralPath "lib/curriculumDraft.ts") { Remove-Item -LiteralPath "lib/curriculumDraft.ts" }
Write-Host "Legacy template files removed. Run git add -A and review git status."
