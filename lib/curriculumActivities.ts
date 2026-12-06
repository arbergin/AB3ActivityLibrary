import type { Activity, ActivityCreatorObject, ActivityCreatorLine, ActivityCreatorStateV3 } from "@/types/activity";

import u13IntermediateGroups from "./curriculumU13Intermediate.json";
import u12IntermediateGroups from "./curriculumU12Intermediate.json";
import u11IntermediateGroups from "./curriculumU11Intermediate.json";
import u8IntermediateGroups from "./curriculumU8Intermediate.json";
import u10TechnicalGroups from "./curriculumU10Technical.json";
import u9TechnicalGroups from "./curriculumU9Technical.json";
import u9GameIntelligenceGroups from "./curriculumU9GameIntelligence.json";
import u10GameIntelligenceGroups from "./curriculumU10GameIntelligence.json";
import u10NumericalAdvantages from "./curriculumU10NumericalAdvantages.json";

export type CurriculumActivity = {
  id: string; name: string; objective: string; setup: string; players: number;
  gamePhase?: string; category?: string;
  startingConditions: string[]; rules: string[]; restartAndRotation: string[]; progressions: string[]; regressions: string[]; coachingPoints: string[]; questions: string[];
  objects: ActivityCreatorObject[]; lines: ActivityCreatorLine[];
};
export const numericalAdvantagesActivities: CurriculumActivity[] = u10NumericalAdvantages as CurriculumActivity[];

export type CurriculumActivityGroup = { age: string; proficiency: string; area: string; domain?: string; competency: string; milestone: string; activities: CurriculumActivity[] };

export const curriculumActivityGroups: CurriculumActivityGroup[] = [{ age: "U10", proficiency: "Intermediate", area: "Game Intelligence", competency: "Numerical advantages", milestone: "Exploit 2v1 / 3v2", activities: numericalAdvantagesActivities }, ...(u10GameIntelligenceGroups as CurriculumActivityGroup[]), ...(u9GameIntelligenceGroups as CurriculumActivityGroup[]), ...(u9TechnicalGroups as CurriculumActivityGroup[]), ...(u10TechnicalGroups as CurriculumActivityGroup[]), ...(u8IntermediateGroups as CurriculumActivityGroup[]), ...(u11IntermediateGroups as CurriculumActivityGroup[]), ...(u12IntermediateGroups as CurriculumActivityGroup[]), ...(u13IntermediateGroups as CurriculumActivityGroup[])];

export const activityDetailSections = (template: CurriculumActivity): { title: string; items: string[] }[] => [
  {title:"Starting the Activity",items:template.startingConditions}, {title:"Rules",items:template.rules}, {title:"Restart and Rotation",items:template.restartAndRotation}, {title:"Progressions",items:template.progressions}, {title:"Regressions",items:template.regressions}, {title:"Coaching Points",items:template.coachingPoints}, {title:"Guided Discovery",items:template.questions}
];

export function createCurriculumDraft(template: CurriculumActivity, previewOnly = false): Activity {
  let sequence = 0;
  const uid = () => previewOnly ? `${template.id}-preview-${++sequence}` : crypto.randomUUID();
  const objects = template.objects.map(o => ({...o, id: uid()}));
  const lines = template.lines.map(l => ({...l, id:uid(), points:l.points.map(p=>({...p}))}));
  const frameId = uid();
  const color = (red:number,green:number,blue:number) => ({red,green,blue,opacity:1});
  const creatorState: ActivityCreatorStateV3 = {
    schemaVersion:3, sourcePlatform:"web", clientActivityId:uid(), activeFrameId:frameId,
    pitch:{background:"greenBlank",zoom:1,offsetX:0,offsetY:0,rotationDegrees:0,pitchAssetVersion:2,coordinateSystem:"canonicalPitchV1"},
    settings:{playerDisplayMode:"none",team1DefaultColor:color(37/255,99/255,235/255),team2DefaultColor:color(220/255,38/255,38/255),team1DefaultShape:"circle",team2DefaultShape:"circle",playerTextDefaultColor:color(1,1,1),coneDefaultColor:color(249/255,115/255,22/255),playerDefaultSize:32,coneDefaultSize:18,logoSize:74,lineDefaultWidth:4},
    frames:[{id:frameId,name:"Tab 1",durationMs:1000,objects,lines}],objects,lines
  };
  return {id:uid(),activityName:template.name,fieldLocation:"",gamePhase:template.gamePhase ?? "Attacking",category:template.category ?? "Small-Sided Games",positionsInvolved:"",numberOfPlayers:template.players,activityDetails:[`**Objective**\n${template.objective}`,`**Organization and Setup**\n${template.setup}`,...activityDetailSections(template).map(s=>`**${s.title}**\n${s.items.map(i=>`- ${i}`).join("\n")}`)].join("\n\n"),createdBy:"",hidden:false,visibility:"private",activitySource:"create",creatorState};
}
