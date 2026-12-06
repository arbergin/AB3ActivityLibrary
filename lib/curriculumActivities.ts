import type { Activity, ActivityCreatorObject, ActivityCreatorLine, ActivityCreatorStateV3 } from "@/types/activity";

import u13IntermediateGroups from "./curriculumU13Intermediate.json";
import u12IntermediateGroups from "./curriculumU12Intermediate.json";
import u11IntermediateGroups from "./curriculumU11Intermediate.json";
import u8IntermediateGroups from "./curriculumU8Intermediate.json";
import u10TechnicalGroups from "./curriculumU10Technical.json";
import u9TechnicalGroups from "./curriculumU9Technical.json";
import u9GameIntelligenceGroups from "./curriculumU9GameIntelligence.json";
import u10GameIntelligenceGroups from "./curriculumU10GameIntelligence.json";

export type CurriculumActivity = {
  id: string; name: string; objective: string; setup: string; players: number;
  gamePhase?: string; category?: string;
  startingConditions: string[]; rules: string[]; restartAndRotation: string[]; progressions: string[]; regressions: string[]; coachingPoints: string[]; questions: string[];
  objects: ActivityCreatorObject[]; lines: ActivityCreatorLine[];
};
const blue = "#2563eb", red = "#dc2626", yellow = "#eab308";
const player = (id: string, x: number, y: number, defending = false, neutral = false): ActivityCreatorObject => ({ id, type: defending ? "team2" : "team1", x, y, rotation: 0, fillColor: neutral ? yellow : defending ? red : blue, playerDisplayModeOverride: "none", playerShape: "circle", size: 32 });
const ball = (x: number, y: number): ActivityCreatorObject => ({ id: "ball", type: "ball", x, y, rotation: 0, size: 18 });
const goal = (id: string, x: number, y: number, rotation = 0): ActivityCreatorObject => ({ id, type: "miniGoal", x, y, rotation, size: 65 });
const cone = (id: string, x: number, y: number): ActivityCreatorObject => ({ id, type: "cone", x, y, rotation: 0, fillColor: "#f97316", size: 18 });
const line = (id: string, points: [number, number][], arrow = false, dashed = false, color = "#ffffff"): ActivityCreatorLine => ({ id, points: points.map(([x,y]) => ({x,y})), arrow, dashed, color, lineWidth: arrow ? 4 : 3, lineStyle: "standard" });
const boundaries = () => [line("boundary", [[.12,.12],[.88,.12],[.88,.88],[.12,.88],[.12,.12]])];
const corners = () => [cone("c1",.12,.12),cone("c2",.88,.12),cone("c3",.88,.88),cone("c4",.12,.88)];

export const numericalAdvantagesActivities: CurriculumActivity[] = [
  {
    id: "u10-i-2v1-engage", name: "2v1 — Engage and Exploit", players: 3,
    objective: "Recognize a 2v1, engage the defender and choose whether to pass or dribble to exploit the advantage.",
    setup: "15 × 20 yard area, two mini goals at the attacking end and a counter gate at the starting end. Two blue attackers start near the counter-gate end, one with a ball and the other wider and slightly ahead; one red defender starts centrally. The diagram shows the first moments after entry. Set up duplicate fields for larger groups.",
    startingConditions: [
      "The ball carrier starts at the starting end, facing the central defender and the two mini goals, with the ball at their feet. The supporting attacker starts wider and slightly ahead, side-on to see both the ball carrier and defender.",
      "The ball carrier dribbles into the area; no starting pass is required. The defender becomes live on the carrier's first forward touch, and the supporting attacker may move at the same moment.",
      "If the carrier chooses to pass during the attack, the supporting player adjusts their angle and movement to receive into feet or into space, ideally with a view of the goal and defender. Use the first touch that best suits the pressure."
    ],
    rules: ["Attack either mini goal.","Attackers can dribble or pass; there is no compulsory pass or touch limit.","If the defender wins possession, they counter through the orange gate at the starting end; both attackers can recover to stop the counter."],
    restartAndRotation: ["End the repetition after a goal, successful counter through the gate, or ball out. Return to the original starting positions and restart with a fresh ball at the starting end.","Rotate all three roles after each repetition: ball carrier becomes defender, defender becomes supporting attacker, supporting attacker becomes ball carrier."],
    progressions: ["Vary the defender's starting position and the ball carrier's starting side.","Replace the dribble-in with a ground pass from the supporting attacker at the starting end to the other attacker, who starts side-on, ahead and facing the defender when possible; receive into the path of play. Both attackers and the defender become live on the pass.","Have the defender serve a ground pass to either attacker from the central position and then press immediately. The receiver begins facing the defender, checks toward the pass if needed and chooses a touch into available space; the other attacker moves to support.","Use a coach's service from the starting end to either attacker, varying angle, speed or a safe low bounce. The receiver starts side-on, then adjusts stride and body shape to receive into feet or space; all players are live on delivery.","Narrow the area or start the defender closer; optionally add a fourth player as a recovering defender who enters from the starting end after the initial touch or pass."],
    regressions: ["Increase the width and start the defender farther away.","Begin with guided defensive pressure, then quickly return to live opposition."],
    coachingPoints: ["Carry the ball toward the defender when doing so creates a passing option; attack open space if the defender protects the pass.","Support at an angle and distance that keeps both the passing lane and scoring option available.","Scan the defender's body position; release the ball at the right moment with appropriate weight.","Receive toward the goal or away from pressure and accelerate when space opens."],
    questions: ["What did the defender do that helped you choose?", "When can you beat the defender without passing?"],
    objects: [...corners(), goal("g1",.3,.105),goal("g2",.7,.105),cone("gate1",.42,.88),cone("gate2",.58,.88),player("a1",.34,.73),player("a2",.72,.63),player("d1",.5,.43,true),ball(.38,.69)],
    lines: [...boundaries(),line("option1",[[.37,.67],[.43,.54]],true,true,"#fde047"),line("option2",[[.42,.68],[.68,.62]],true,true,"#fde047")]
  },
  {
    id: "u10-i-3v2-free-player", name: "3v2 — Find the Free Player", players: 5,
    objective: "Exploit a 3v2 by recognizing the free player, drawing a defender and creating a useful local 2v1.",
    setup: "20 × 25 yard area with one mini goal at the attacking end and a counter gate at the starting end. Three blue attackers begin spread across the area, with a deeper central attacker and two wider options; two red defenders start staggered. The nearer defender has the starting ball. The diagram shows the attacking options after the initial reception.",
    startingConditions: [
      "The deeper central attacker starts facing the two defenders and the attacking mini goal. The two wide attackers start slightly ahead, side-on to see the receiver and defenders. The nearer defender starts with the ball; the other defender provides staggered cover.",
      "The nearer defender plays a controlled ground pass into the central attacker's feet, slightly in front of them. The receiver begins stationary, scans before delivery and may adjust or check toward the ball as it travels.",
      "Both defenders and all attackers become active as soon as the starting pass is played. The receiver reads the approaching pressure and chooses whether to cushion, redirect, protect, pass first time or carry into space; no fixed receiving foot or direction is required."
    ],
    rules: ["Three attackers try to score in the mini goal against two active defenders.","Attackers may dribble, combine or switch the point of attack. No mandatory passing sequence.","Defenders who win the ball counter through the orange gate; attackers recover to stop the counter."],
    restartAndRotation: ["After a goal, successful counter or ball out, reset all five players and give a fresh ball to the nearer defender for the next service.","Rotate through central attacker, left attacker, right attacker, covering defender and serving defender after each repetition so every player experiences each role."],
    progressions: ["Introduce a coach or teammate service from the starting end so the central attacker begins facing the server with their back to the defenders; receive into feet and choose whether to shield, turn or lay off. Both defenders become live on delivery.","Ask the receiver to begin near a defender and drop away to create separation before receiving, or check toward the server to meet an underhit pass. Keep the supporting attackers available at different angles.","Allow the serving defender to choose any of the three attackers. Use diagonal ground passes so receivers can adjust body shape and receive across the body when space permits. Vary delivery pace, defender positions and pressure direction.","Reduce space or add a sixth player as a recovering third defender who enters from the starting end after the initial reception."],
    regressions: ["Widen the area or stagger the defenders farther from the attackers.","Start with a 2v1 and introduce the third attacker and second defender when players recognize the first advantage."],
    coachingPoints: ["Provide width and depth so the ball carrier has two distinct options.","Read the first defender and the covering defender before deciding to dribble or pass.","Attract pressure to free a teammate; if one passing lane closes, exploit the other or carry into space.","Move after passing to create another advantage; use a purposeful first touch and accurate passing weight."],
    questions: ["Which player is free when the defender commits?", "How can your movement create another 2v1?"],
    objects: [...corners(),goal("g1",.5,.105),cone("gate1",.42,.88),cone("gate2",.58,.88),player("a1",.5,.75),player("a2",.22,.59),player("a3",.78,.59),player("d1",.4,.45,true),player("d2",.65,.32,true),ball(.54,.71)],
    lines: [...boundaries(),line("option1",[[.46,.71],[.27,.60]],true,true,"#fde047"),line("option2",[[.55,.71],[.73,.60]],true,true,"#fde047")]
  },
  {
    id: "u10-i-4v4-neutral", name: "4v4 + 1 — Recognize Local Overloads", players: 9,
    objective: "Recognize and exploit local 2v1 and 3v2 opportunities in a directional game with changing possession.",
    setup: "25 × 35 yard area, one mini goal at each end, four blue players, four red players and one yellow neutral who supports the team in possession. Rotate the neutral regularly.",
    startingConditions: [
      "Both teams start spread across the area with width and depth, facing the goal they attack; the neutral starts in an available supporting space. The coach stands outside a touchline with spare balls.",
      "The coach serves a controlled ground pass to an available player on either team, into feet or slightly ahead. The initial receiver starts side-on where possible, able to see the server and the field, and may check toward the pass or move into the delivery path.",
      "All players become live as the coach releases the ball. The receiver scans the nearby opponents, teammates and neutral, then chooses a first touch or first-time action appropriate to the pressure. The neutral immediately supports the receiving team. The diagram shows one possible moment after service to blue."
    ],
    rules: ["Play a directional game with normal scoring; blue attacks the top goal and red the bottom goal.","The neutral plays with the team in possession, creating a 5v4 overall advantage. Players look for smaller 2v1 and 3v2 advantages near the ball.","On a turnover the neutral immediately supports the new attacking team; play continues without resetting."],
    restartAndRotation: ["After a goal, restart with a coach's ground pass to the conceding team near its defensive end. After the ball goes out, serve to the team that did not touch it last, near the exit point. Receivers adjust their orientation and movement to the restart location; everyone is live on delivery.","Play three-minute bouts. At each break the neutral swaps with a different field player, alternating teams, so both teams retain four players and everyone eventually experiences the neutral role."],
    progressions: ["Reduce space or remove the neutral for periods so players create advantages through movement.","Vary coach service from either touchline or end: serve to a player checking toward the ball, dropping away from pressure or running into space; vary ground-pass weight and angle. Keep all players live on delivery.","Include a restart to a player with their back to a defender, or a diagonal delivery to a moving player. Allow the receiver to choose whether to turn, protect, combine or play first time.","Allow quick player-led restarts from the appropriate location to exploit temporary local advantages; opponents are live when the restart pass is played."],
    regressions: ["Increase space or use 3v3 + 1 before returning to 4v4 + 1.","Pause briefly to ask players where the free teammate is, then replay with live decisions."],
    coachingPoints: ["Scan before receiving to recognize the number and positions of nearby teammates and defenders.","Create useful angles and spacing instead of crowding the ball; move to support a teammate under pressure.","Draw a defender, then exploit the free player or available space. Do not force a pass merely because an overload exists.","If an advantage disappears, retain possession and look elsewhere; react immediately when possession changes."],
    questions: ["Where is the local 2v1 or 3v2?", "What could you do if the defender blocks the passing lane?"],
    objects: [...corners(),goal("g1",.5,.105),goal("g2",.5,.895,180),player("a1",.25,.69),player("a2",.67,.72),player("a3",.28,.36),player("a4",.75,.26),player("d1",.4,.58,true),player("d2",.67,.49,true),player("d3",.43,.26,true),player("d4",.44,.81,true),player("n1",.22,.49,false,true),ball(.29,.65)],
    lines: [...boundaries(),line("half",[[.12,.5],[.88,.5]],false,true),line("option1",[[.28,.65],[.23,.53]],true,true,"#fde047"),line("option2",[[.27,.65],[.34,.56]],true,true,"#fde047")]
  }
];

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
