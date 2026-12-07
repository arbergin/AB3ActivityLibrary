import u13IntermediateGroups from "./curriculumU13Intermediate.json";
import u12IntermediateGroups from "./curriculumU12Intermediate.json";
import u11IntermediateGroups from "./curriculumU11Intermediate.json";
import u8IntermediateGroups from "./curriculumU8Intermediate.json";
import u10TechnicalGroups from "./curriculumU10Technical.json";
import u9TechnicalGroups from "./curriculumU9Technical.json";
import u9GameIntelligenceGroups from "./curriculumU9GameIntelligence.json";
import u10GameIntelligenceGroups from "./curriculumU10GameIntelligence.json";
import u10NumericalAdvantages from "./curriculumU10NumericalAdvantages.json";

import type { CurriculumActivity, CurriculumActivityGroup } from "./curriculumDraft";
export type { CurriculumActivity, CurriculumActivityGroup } from "./curriculumDraft";
export { activityDetailSections, createCurriculumDraft } from "./curriculumDraft";
export const numericalAdvantagesActivities: CurriculumActivity[] = u10NumericalAdvantages as CurriculumActivity[];

export const curriculumActivityGroups: CurriculumActivityGroup[] = [{ age: "U10", proficiency: "Intermediate", area: "Game Intelligence", competency: "Numerical advantages", milestone: "Exploit 2v1 / 3v2", activities: numericalAdvantagesActivities }, ...(u10GameIntelligenceGroups as CurriculumActivityGroup[]), ...(u9GameIntelligenceGroups as CurriculumActivityGroup[]), ...(u9TechnicalGroups as CurriculumActivityGroup[]), ...(u10TechnicalGroups as CurriculumActivityGroup[]), ...(u8IntermediateGroups as CurriculumActivityGroup[]), ...(u11IntermediateGroups as CurriculumActivityGroup[]), ...(u12IntermediateGroups as CurriculumActivityGroup[]), ...(u13IntermediateGroups as CurriculumActivityGroup[])];

