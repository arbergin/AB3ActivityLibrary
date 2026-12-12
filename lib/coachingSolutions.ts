import type {Activity} from '@/types/activity';
import {getCurriculumAssociations,developmentSlug,type CurriculumAssociation} from '@/lib/curriculumDatabase';
import {supabase} from '@/lib/supabaseClient';
import {supabaseRowToActivity,type SupabaseActivityRow} from '@/types/supabaseActivity';
import {getPublicActivityFileUrl} from '@/lib/supabaseActivities';

// Phrase matching is deliberately soccer-specific; development level is selected using curriculum associations.
export type Challenge = {example:string; pattern:RegExp; focus:string[]; point:string; question:string};
const challenge=(example:string,pattern:RegExp,focus:string,point:string,question:string):Challenge=>({example,pattern,focus:focus.split('|'),point,question});
export const challenges:Challenge[]=[
challenge('Players dribble with their heads down',/head[s]? down|look(?:ing)? (?:at|down at) the ball|look up|eyes down|scan(?:ning)? while dribbl/, 'Dribbling|Ball mastery|Scanning|Spatial awareness|Scan before receiving and use the information|Recognize and occupy available space|Confidence and ability to beat opponents 1v1','Use controlled touches and look between touches.','What can you see before your next touch?'),
challenge('Players make weak passes that get intercepted',/weak pass|underhit|under.hit|soft pass|pass(?:es|ing)? (?:too soft|too slow|not hard)|weight of pass|passing power|pass.*intercept/, 'Accurate and appropriately weighted passing|Passing|Firm driven pass|Underhit pass','Adjust the weight of the pass to distance and pressure.','How firmly must you pass to reach your teammate first?'),
challenge('Players dribble into defenders',/dribbl\w* (?:straight |right )?into|run\w* (?:straight |right )?into|dribbl.*crowd|dribbl.*defender|dribbl.*traffic/, 'Spatial awareness|Passing decisions|Recognize when to dribble, pass or shoot|1v1 attacking|Dribbling','Look for space and change direction before pressure arrives.','Where is the space you can attack?'),
challenge('Players all chase the ball and bunch together',/bunch|crowd around|chase (?:the )?ball|swarm|cluster|too close|spread out|spacing/, 'Width and depth|Spatial awareness|Recognize and occupy available space|Supporting movement','Create width and depth around the ball.','Where can you move to give your teammate another option?'),
challenge('Players stand still after passing',/stand still|stop (?:moving|running) after|move after pass|pass and move|watch.*pass/, 'Supporting movement|Combination play|Off-ball attacking|Create supporting angles and distances','Move into a useful passing angle after releasing the ball.','Where could you go to receive the next pass?'),
challenge('Players have a poor first touch and lose possession',/first touch|first control|bad touch|poor touch|heavy touch|ball bounces away/, 'A purposeful, directional first touch|Receiving|Ground-ball receiving|Receiving into space','Take a first touch that prepares the next action.','Where should your first touch go?'),
challenge('Players wait for the ball instead of moving toward it',/wait.*ball|meet(?:ing)? the ball|move.*toward.*ball|come to the ball|stand.*receiv/, 'Meeting the ball|Receiving on the move|Underhit pass|Defensive anticipation|A purposeful, directional first touch|Anticipate the next action rather than simply react','Move to meet a pass when a defender could intercept it.','When should you go toward the ball?'),
challenge('Players panic when a defender pressures them',/panic|composure|under pressure|pressured|afraid.*ball|pressure.*receiv/, 'Receiving away from pressure|Ability to protect the ball under pressure|Shielding|Possession|Ability to turn and escape pressure','Scan early and use your body to protect the ball when needed.','Can you turn away, protect or find a teammate?'),
challenge('Players do not know when to pass and when to dribble',/when to (?:pass|dribble)|pass or dribble|dribble or pass|decision.*pass|decision.making/, 'Passing decisions|Recognize when to dribble, pass or shoot|Spatial awareness|Numerical advantages','Recognize the defender, space and available teammates.','What tells you to dribble rather than pass?'),
challenge('Players kick the ball away as soon as they get it',/kick.*away|boot.*ball|clear.*ball|give.*ball away|get rid of|rush.*pass/, 'Possession|Passing decisions|Recognize forward play versus retention|Shielding','Encourage players to assess options before releasing the ball.','Can you keep the ball safely or find a teammate?'),
challenge('Players do not move to get open for a pass',/get open|unmark|off.ball|passing angle|move.*(?:open|space)|not moving|support.*pass/, 'Recognize when and how to unmark|Supporting movement|Create supporting angles and distances|Off-ball attacking','Move out of the defender’s shadow into a visible passing lane.','Can the player with the ball see you?'),
challenge('Players struggle to beat defenders one-on-one',/beat.*defend|1\s*v\s*1|one.on.one|take on|go past|beat.*opponent/, '1v1 attacking|Confidence and ability to beat opponents 1v1|Dribbling|Turning','Use a change of speed or direction to exploit the defender’s balance.','When is the defender off balance?'),
challenge('Players do not recognize when they have a 2v1 advantage',/2\s*v\s*1|3\s*v\s*2|overload|numerical|two.on.one|free player/, 'Numerical advantages|Recognize and exploit 2v1 situations|Recognize and create numerical advantages|Passing decisions','Engage a defender before releasing the free teammate when appropriate.','What happens if the defender commits to you?'),
challenge('Players struggle to turn with the ball',/turn(?:ing)? (?:with|on|the)|turn under|cannot turn|struggle to turn|escape pressure/, 'Turning|Ability to turn and escape pressure|Shielding|Body orientation','Check pressure before turning and protect the ball if turning is unsafe.','Which way can you turn away from pressure?'),
challenge('Players struggle to shoot accurately or with power',/shoot|shot|strik(?:e|ing)|finishing|score.*goal/, 'Shooting|Proper ball-striking mechanics|First-time finishing','Balance over the ball and choose an appropriate striking surface.','Where is the available target?'),
challenge('Players rush toward attackers and get beaten easily',/rush.*attack|div(?:e|ing) in|get beaten|defend.*1\s*v\s*1|tackl|defensive approach/, '1v1 defending|Effective individual defending technique|Defensive pressure|Recognize when to press, delay or recover','Close space quickly, then slow down and stay balanced.','When can you safely challenge for the ball?'),
challenge('Players watch the ball and lose track of opponents',/ball watch|watch.*ball|lose track|marking|track.*(?:runner|opponent)|blind side/, 'Defensive anticipation|Scanning|Defensive support|Anticipate the next action rather than simply react','Check both ball and opponent as play moves.','Where is your opponent now?'),
challenge('Players do not react quickly when they lose possession',/los(?:e|ing|t).*possession|los(?:e|ing|t).*ball|defensive transition|counter.press|stop.*after losing/, 'Defensive transition|Defensive pressure|Recognize attacking and defensive transition opportunities|Recognize when to press, delay or recover','Nearest player pressures or delays while teammates recover.','What is your first job when we lose the ball?'),
challenge('Players do not take advantage when they win the ball',/win(?:ning)? (?:the )?ball|regain|attacking transition|counter.attack|win possession/, 'Attacking transition|Recognize attacking and defensive transition opportunities|Recognize forward play versus retention','Look forward immediately, then decide whether to attack or secure possession.','Is there space to attack now?'),
challenge('Players struggle to move the ball forward against defenders',/move.*ball forward|break.*line|penetrat|progress.*ball|play forward/, 'Penetration|Recognize line-breaking opportunities|Combination play|Recognize forward play versus retention','Create passing options beyond or between defenders.','Can you play through, around or past the defenders?'),
challenge('Players always pass backward or sideways',/backward|sideways|never pass forward|only pass back/, 'Recognize forward play versus retention|Penetration|Passing decisions|Recognize line-breaking opportunities','Look forward first without forcing a risky pass.','When is a forward pass available?'),
challenge('Players do not look around before receiving the ball',/look around|before receiv|shoulder check|scan|awareness|head check/, 'Scanning|Ability to scan before receiving|Scan before receiving and use the information|Body orientation','Check surroundings before the pass arrives.','What did you see before receiving?'),
challenge('Players struggle to control bouncing or high balls',/bounc|high ball|aerial|chest|thigh|trajectory|air ball/, 'Aerial control|Bouncing ball control|Judging trajectory|Chest control|Thigh control','Move into the ball’s path and cushion the touch with an appropriate surface.','Where will the ball land?'),
challenge('Players only use their dominant foot',/dominant foot|weak(?:er)? foot|both feet|left foot|right foot|one foot/, 'Non-dominant foot|Receiving with both feet|Ability to functionally use both feet','Encourage both feet when the game situation allows.','Which foot gives you the best next action?'),
challenge('Players receive the ball facing the wrong direction',/body orientation|half.turn|wrong direction|closed body|facing.*(?:wrong|back)|across.*body/, 'Body orientation|Ability to receive across the body and on the half-turn|Allow ball to run across body|Receiving into space','Open the body when safe to see the ball and the next option.','What can you see from this body position?'),
challenge('Players do not provide defensive support for each other',/defensive support|cover|balance|compact|defend.*together|second defender/, 'Defensive support|Understand pressure, cover and balance|Defensive pressure','Support the pressing player at an angle that protects the goal.','Where should you be if your teammate is beaten?'),
challenge('Players do not use the width of the field',/width|wide|switch play|flank|use.*field/, 'Width and depth|Recognize and occupy available space|Recognize when to switch play|Spatial awareness','Occupy useful wide positions without losing connection to teammates.','Where is the least crowded part of the field?'),
challenge('Players struggle to play out from the back',/play.*out.*back|build.*up|goal kick|playing from.*back/, 'Create supporting angles and distances|Penetration|Recognize line-breaking opportunities|Possession','Offer safe supporting angles and look for opportunities to progress.','Which passing lane is open?'),
challenge('Players pass to teammates who are already marked',/pass.*mark|marked teammate|covered teammate|pass.*defender|passing lane/, 'Passing decisions|Scanning|Recognize when and how to unmark|Numerical advantages','Scan the receiver and passing lane before releasing the ball.','Who has space to receive?'),
challenge('Players struggle to finish when under pressure',/finish.*pressure|shoot.*pressure|miss.*chance|rush.*shot|finishing.*defend/, 'First-time finishing|Shooting|Recognize when to dribble, pass or shoot|Proper ball-striking mechanics','Recognize when a quick shot is available and when another touch helps.','Can you finish before the defender closes you down?'),
];
export type Candidate={activity:Activity; competencies:string[]};
export type Recommendation=Candidate & {score:number; matched:string[]; stage?:string};
const norm=(s:string)=>s.toLowerCase().replace(/[’']/g,'').replace(/[^a-z0-9]+/g,' ').trim();
const stop=new Set('a an the my our we they team teams player players are is do does not dont cannot cant struggling struggle with to of in on for and or when have has need help keep always during game games soccer football very too more less want getting get'.split(' '));
const tokens=(s:string)=>[...new Set(norm(s).split(' ').filter(w=>w.length>2&&!stop.has(w)))];
const contains=(text:string,phrase:string)=>` ${norm(text)} `.includes(` ${norm(phrase)} `);
export function identifyChallenges(text:string){const clean=text.toLowerCase().replace(/[’']/g,'');return challenges.filter(c=>clean.includes(c.example.toLowerCase().replace(/[’']/g,''))||c.pattern.test(clean));}
export const coachingLevels=['Beginner','Intermediate','Advanced'] as const;
export const coachingAges=['U8','U9','U10','U11','U12','U13'] as const;
export type CoachingSource={age:string;level:string};
export const coachingSourceKey=(age:string,level:string)=>`${age}|${level}`;
export function coachingSourceOrder(age:string,level:string):CoachingSource[]{
 if(!coachingAges.some(a=>a===age)||!coachingLevels.some(l=>l===level))return [];
 const target=Number(age.slice(1));
 const ordered=[...coachingAges].sort((a,b)=>Math.abs(Number(a.slice(1))-target)-Math.abs(Number(b.slice(1))-target)||Number(a.slice(1))-Number(b.slice(1)));
 const same=level==='Beginner'?['Beginner','Intermediate','Advanced']:level==='Advanced'?['Advanced','Intermediate','Beginner']:['Intermediate','Beginner','Advanced'];
 return ordered.flatMap(a=>(a===age?same:Number(a.slice(1))<target?['Advanced','Intermediate','Beginner']:['Beginner','Intermediate','Advanced']).map(l=>({age:a,level:l})));
}
export async function loadCoachingCandidates(age:string,level:string='Intermediate',associations?:CurriculumAssociation[]):Promise<Candidate[]>{
 const links=(associations??await getCurriculumAssociations()).filter(c=>c.curriculum===developmentSlug&&c.ageGroup===age&&c.proficiency===level);
 const map=new Map<string,Set<string>>(); for(const l of links){if(!map.has(l.activityId))map.set(l.activityId,new Set());map.get(l.activityId)!.add(l.competency);}
 const ids=[...map.keys()];const out:Candidate[]=[];
 for(let i=0;i<ids.length;i+=25){const {data,error}=await supabase.from('activities').select('*').in('id',ids.slice(i,i+25)).eq('hidden',false).eq('is_curriculum_activity',true);if(error)throw error;for(const row of (data||[]) as SupabaseActivityRow[]){if(!row.curriculum_template_key?.startsWith(`${developmentSlug}/`))continue;out.push({activity:{...supabaseRowToActivity(row),previewDataUrl:getPublicActivityFileUrl(row.file_path||undefined,row.file_bucket)},competencies:[...(map.get(row.id)||[])]});}}
 return out;
}
export const coachingSessionKey=(items:Recommendation[])=>JSON.stringify(items.slice(0,3).map(r=>r.activity.id));
export function rankCoachingCandidates(text:string,candidates:Candidate[],excludedSessions:ReadonlySet<string>=new Set(),seenActivities:ReadonlySet<string>=new Set()){
 const issues=identifyChallenges(text);const focus=[...new Set(issues.flatMap(c=>c.focus))];const words=tokens(text);
 const ranked:Recommendation[]=candidates.flatMap(c=>{
  const matched=c.competencies.filter(k=>focus.some(f=>norm(k)===norm(f)));
  const direct=c.competencies.filter(k=>contains(text,k));
  const details=c.activity.activityDetails||'';const objective=details.split(/\*\*Organization/i)[0];
  const strong=words.filter(w=>contains(c.activity.activityName,w)||contains(objective,w)||c.competencies.some(k=>contains(k,w)));
  const weak=words.filter(w=>contains(details,w));
  const passingWeight=issues.includes(challenges[1]) && c.competencies.some(k=>['Passing','Accurate and appropriately weighted passing'].includes(k))?9:0;
  const dribbleAwareness=issues.includes(challenges[0]) && c.competencies.some(k=>['Dribbling','Ball mastery'].includes(k))?6:0;
  const score=passingWeight+dribbleAwareness+matched.reduce((sum,k)=>sum+Math.max(...issues.map(issue=>{const index=issue.focus.findIndex(f=>norm(f)===norm(k));return index<0?0:Math.max(4,12-index*2);}),4),0)+direct.length*12+strong.length*2+Math.min(weak.length,3);
  // Do not qualify a result on incidental words in rules alone.
  return (matched.length||direct.length||(!issues.length&&strong.length>=Math.min(2,words.length)&&words.length>0&&score>=3))?[{...c,score,matched:[...new Set([...matched,...direct,...(!matched.length&&!direct.length?strong:[])])]}]:[];
 }).sort((a,b)=>b.score-a.score||a.activity.activityName.localeCompare(b.activity.activityName)||a.activity.id.localeCompare(b.activity.id));
 const top=ranked[0];if(!top)return {issues,focus,results:ranked,progression:false};
 // Choose a coherent trio, preferring the same recognized challenge and increasing size.
 const size=(r:Recommendation)=>Number(r.activity.numberOfPlayers)||0;
 const qualified=ranked.filter(r=>size(r)>0&&r.score>=Math.max(3,top.score*.32));
 const pool=qualified;
 const game=(r:Recommendation)=>/\b(game|match|scrimmage|goals?|end zones?)\b/i.test(r.activity.activityName+' '+(r.activity.activityDetails||''))&&/\b(defend\w*|opponent\w*|teams?|possession)\b/i.test(r.activity.activityDetails||'');
 const games=new Set(pool.filter(game).map(r=>r.activity.id));
 let best:Recommendation[]=[];let bestScore=-Infinity;let overallBestScore=-Infinity;
 for(const a of pool)for(const b of pool){if(size(a)>=size(b))continue;for(const c of pool){if(size(b)>=size(c)||!games.has(c.activity.id))continue;const shared=a.matched.filter(k=>b.matched.includes(k)&&c.matched.includes(k));const sameIssue=issues.some(issue=>[a,b,c].every(r=>r.matched.some(k=>issue.focus.includes(k))));if(!shared.length&&!sameIssue)continue;const s=a.score+b.score+c.score+(games.has(a.activity.id)?4:0)+shared.length*5+Math.min(size(c)-size(a),10);overallBestScore=Math.max(overallBestScore,s);if(s>bestScore&&![a,b,c].some(r=>seenActivities.has(r.activity.id))&&!excludedSessions.has(coachingSessionKey([a,b,c]))){bestScore=s;best=[a,b,c];}}}
 // Alternatives must retain at least 85% of the original best trio score.
 if((excludedSessions.size||seenActivities.size)&&bestScore<overallBestScore*.85)best=[];
 const ids=new Set(best.map(r=>r.activity.id));const results=best.length===3?[...best.map((r,i)=>({...r,stage:['Initial Play','Focused Practice','Final Play'][i]})),...ranked.filter(r=>!ids.has(r.activity.id)&&!seenActivities.has(r.activity.id))]:ranked.filter(r=>!seenActivities.has(r.activity.id));
 return {issues,focus,results,progression:best.length===3};
}

// The broader library has no reliable age/level fields. Rank only evidence in its metadata.
const expandedAliases:Record<string,string[]>={
 'width and depth':['width','wide','spread out','depth','spacing','stretch the field'],
 'spatial awareness':['space','open space','scanning','awareness','spacing'],
 'supporting movement':['support','passing angles','supporting angles','off the ball','off ball','pass and move'],
 'passing':['passing','pass accuracy','weight of pass','firm pass'],
 'dribbling':['dribbling','dribble','ball mastery','ball control'],
 'scanning':['scan','scanning','head up','look up','shoulder check','awareness'],
 'receiving':['receiving','first touch','receive','ball control'],
 'numerical advantages':['overload','2v1','3v2','free player','numerical advantage'],
 'possession':['possession','retain the ball','keep the ball'],
 'penetration':['penetration','break lines','line breaking','play forward'],
 'shooting':['shooting','finishing','shot','shoot'],
 'defensive pressure':['pressing','pressure','close down','delay'],
 'defensive support':['cover','balance','compactness','second defender'],
 'attacking transition':['counter attack','counterattack','attacking transition','regain'],
 'defensive transition':['defensive transition','counter press','counterpress','recover'],
 'turning':['turning','turn away','half turn'],
 'shielding':['shielding','protect the ball'],
 '1v1 attacking':['1v1','one on one','beat a defender'],
 '1v1 defending':['1v1 defending','defensive approach','tackling'],
};
export async function loadExpandedCoachingCandidates():Promise<Candidate[]>{
 const out:Candidate[]=[];
 // Use the authenticated browser client and existing RLS, not an admin/service key.
 for(let offset=0;;offset+=100){
  const {data,error}=await supabase.from('activities').select('*').eq('hidden',false).eq('is_curriculum_activity',false).order('id').range(offset,offset+99);
  if(error)throw error;
  for(const row of (data||[]) as SupabaseActivityRow[]){
   if(row.curriculum_template_key)continue;
   out.push({activity:{...supabaseRowToActivity(row),previewDataUrl:getPublicActivityFileUrl(row.file_path||undefined,row.file_bucket)},competencies:[]});
  }
  if(!data||data.length<100)break;
 }
 return out;
}
export function rankExpandedCoachingCandidates(text:string,candidates:Candidate[],age:string):Recommendation[]{
 const focus=[...new Set(identifyChallenges(text).flatMap(c=>c.focus))];
 const words=tokens(text);const queryPhrases=focus.length?focus:words;
 return candidates.flatMap(c=>{
  const a=c.activity;const details=a.activityDetails||'';
  const title=[a.activityName,a.category].join(' ');const objective=details.split(/\*\*Organization/i)[0];
  const evidence=title+' '+details;const phase=a.gamePhase||'';const explicitAges=[...evidence.matchAll(/\bU\s*(8|9|10|11|12|13|14|15|16|17|18|19)\b/gi)].map(m=>'U'+m[1]);
  const ageBonus=explicitAges.includes(age)?2:0;
  const matched:string[]=[];let score=0;let strongCount=0;
  for(const f of queryPhrases){
   const phrases=[f,...(expandedAliases[norm(f)]||[])];
   let best=0;let label='';
   for(const phrase of phrases){
    const points=contains(title,phrase)?9:contains(objective,phrase)?7:contains(details,phrase)?4:contains(phase,phrase)?3:0;
    if(points>best){best=points;label=phrase;}
   }
   if(best){score+=best;matched.push(label);if(best>=7)strongCount++;}
  }
  if(focus.length){if(score<7||(!strongCount&&matched.length<2))return [];}
  else if(words.length===0||matched.length<Math.min(2,words.length)||score<7)return [];
  return [{...c,score:score+ageBonus,matched:[...new Set(matched)]}];
 }).sort((a,b)=>b.score-a.score||a.activity.activityName.localeCompare(b.activity.activityName)||a.activity.id.localeCompare(b.activity.id));
}
