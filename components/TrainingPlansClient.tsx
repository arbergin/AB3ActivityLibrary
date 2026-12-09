"use client";

import { trackAnalytics } from "@/lib/userAnalytics";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { flushSync } from "react-dom";
import ActivityDetailsMarkdown from "@/components/ActivityDetailsMarkdown";
import { CreatorStateActivityPreview } from "@/components/ActivityViewClient";
import { AGES, getTrainingSessions, sessionKey, loadTrainingActivities, missingAssignments, copyTrainingSessions, errorText, type Age, type TrainingSession, type TrainingAssignment } from "@/lib/trainingPlans";
import { getPlanningTeams, getPlanningWeeks, type PlanningTeam, type PlanningWeek } from "@/lib/teamPlanning";
import type { Activity } from "@/types/activity";

const primary = "rounded-lg bg-[#0d2140] px-3 py-2 text-sm font-semibold text-white hover:bg-[#17345f] disabled:opacity-50";
const secondary = "rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-[#0d2140] hover:bg-slate-50 disabled:opacity-50";
const preferenceKey = "ab3-training-plans-selection-v1";
type Records = Record<string,Activity>;
function toggle(values: Set<string>, id: string) { const next=new Set(values); if(next.has(id))next.delete(id);else next.add(id);return next; }

function Diagram({activity}:{activity:Activity}) {
  if(activity.creatorState) return <CreatorStateActivityPreview activity={activity} compact/>;
  if(activity.previewDataUrl && activity.fileType!=="application/pdf") return <img src={activity.previewDataUrl} alt={activity.activityName} className="w-full object-contain"/>;
  return <p className="p-3 text-sm text-slate-500">Diagram unavailable. Open activity to view the original.</p>;
}
function Guidance({session}:{session:TrainingSession}) {
  return <div className="grid gap-3 text-sm"><p><strong>Objective:</strong> {session.session_objective}</p><div><strong>Coaching points:</strong><ActivityDetailsMarkdown value={session.coaching_points}/></div><div><strong>Guided discovery:</strong><ActivityDetailsMarkdown value={session.guided_question}/></div><p><strong>Final play:</strong> {session.final_play_note}</p><p className="text-slate-600">10 additional minutes for hydration, setup and transitions.</p></div>;
}
function ActivityCard({assignment,activity,print=false}:{assignment:TrainingAssignment;activity?:Activity;print?:boolean}) {
  const title=activity?.activityName || assignment.activity_name;
  const details=activity?.activityDetails;
  return <article className="training-activity min-w-0 rounded-lg border border-slate-200 bg-white p-3">
    <div className="mb-3 flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{assignment.stage} · {assignment.minutes} min · {activity?.numberOfPlayers || assignment.number_of_players} players</p><h4 className="mt-1 break-words font-bold text-slate-900">{title}</h4>{activity&&<p className="mt-1 text-xs text-slate-500">{[activity.gamePhase,activity.category].filter(Boolean).join(" · ")}</p>}</div>{!print&&activity&&<Link href={`/activity/${activity.id}`} className={primary}>Open</Link>}</div>
    {activity?<div className="training-activity-grid grid min-w-0 gap-3 sm:grid-cols-[minmax(0,34%)_minmax(0,1fr)]"><div className="training-diagram min-w-0"><Diagram activity={activity}/></div><div className="min-w-0 text-sm leading-relaxed">{print?<ActivityDetailsMarkdown value={details}/>:<details><summary className="cursor-pointer font-semibold text-[#0d2140]">Activity Details</summary><ActivityDetailsMarkdown value={details} className="mt-2"/></details>}</div></div>:<p role="status" className="text-sm text-amber-700">Activity unavailable or still loading.</p>}
  </article>;
}

function PrintContent({sessions,records}:{sessions:TrainingSession[];records:Records}) {
  return <div id="training-print" className="mx-auto max-w-6xl p-5 text-slate-900"><header className="mb-4 rounded-lg bg-[#0d2140] p-4 text-white"><h1 className="text-2xl font-bold">AB3 {sessions[0].age_group} Training Plan</h1><p>Intermediate · {sessions.length} {sessions.length===1?"practice":"practices"} · 90 minutes each</p></header>{sessions.map(s=><section className="training-print-session mb-6" key={sessionKey(s)}><h2 className="mb-2 text-lg font-bold">Week {s.week} — {s.weekly_theme} / Practice {s.practice}</h2><p className="mb-2 font-semibold">{s.practice_focus}</p><Guidance session={s}/><div className="mt-3 grid gap-3">{s.activities.map((a,i)=><ActivityCard key={i} assignment={a} activity={records[a.activity_id]} print/>)}</div></section>)}</div>;
}
async function preparePrint(popup: Window,sessions: TrainingSession[],records: Records) {
  let root: Root | undefined;
  try {
    const doc=popup.document; doc.title=`AB3 ${sessions[0].age_group} Training Plan`;
    const styles:Promise<void>[]=[];
    document.querySelectorAll('link[rel="stylesheet"],style').forEach(node=>{const copy=doc.importNode(node,true);if(copy.nodeName==="LINK"){const link=copy as HTMLLinkElement;link.href=(node as HTMLLinkElement).href;styles.push(new Promise<void>((resolve,reject)=>{link.onload=()=>resolve();link.onerror=()=>reject(new Error("Unable to load print styles."));}));}doc.head.append(copy);});
    const css=doc.createElement("style");css.textContent=`@page{size:letter landscape;margin:.45in} html,body{background:white!important;color:#0f172a!important;width:auto!important;overflow:visible!important} *{print-color-adjust:exact;-webkit-print-color-adjust:exact} #training-print .training-diagram button{display:none!important} #training-print .training-activity-grid{display:grid!important;grid-template-columns:minmax(0,30%) minmax(0,1fr)!important;gap:12px} @media print{#training-print-toolbar{display:none!important}#training-print{max-width:none!important;padding:0!important;font-size:10pt} .training-print-session+.training-print-session{break-before:page} .training-activity h4,h2{break-after:avoid} .training-diagram{break-inside:avoid} .training-activity{overflow:visible!important} .training-activity-grid>div:last-child{font-size:10pt;line-height:1.35}}`;doc.head.append(css);
    doc.body.replaceChildren();doc.documentElement.lang="en";
    const toolbar=doc.createElement("div");toolbar.id="training-print-toolbar";toolbar.style.cssText="position:sticky;top:0;z-index:50;background:white;padding:12px;border-bottom:1px solid #cbd5e1";
    const button=doc.createElement("button");button.textContent="Preparing PDF preview…";button.disabled=true;button.style.cssText="background:#0d2140;color:white;padding:8px 16px;border-radius:6px";toolbar.append(button);doc.body.append(toolbar);
    const mount=doc.createElement("div");doc.body.append(mount);root=createRoot(mount);flushSync(()=>root!.render(<PrintContent sessions={sessions} records={records}/>));
    const images=Array.from(doc.images);for(const img of images){const src=img.getAttribute("src");if(src)img.src=new URL(src,window.location.href).href;img.loading="eager";}
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {await Promise.race([Promise.all([...styles,doc.fonts.ready,...images.map(img=>img.decode())]),new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(new Error("Print assets timed out.")),30000);})]);} finally {if(timer)clearTimeout(timer);}
    if(popup.closed)throw new Error("Print preview was closed.");
    button.textContent="Print / Save as PDF";button.disabled=false;button.onclick=()=>{popup.focus();trackAnalytics("download",{format:"training-plan-pdf",practices:sessions.length});popup.print();};
    const mounted=root;popup.addEventListener("pagehide",()=>mounted?.unmount(),{once:true});
  } catch(error) {root?.unmount();if(!popup.closed)popup.close();throw error;}
}

export default function TrainingPlansClient() {
  const [age,setAge]=useState<Age>("U8"),[frequency,setFrequency]=useState<1|2>(2),[ready,setReady]=useState(false);
  const [weeks,setWeeks]=useState<Set<string>>(new Set()),[practices,setPractices]=useState<Set<string>>(new Set());
  const [records,setRecords]=useState<Records>({}),[loading,setLoading]=useState(true),[loadError,setLoadError]=useState(""),[reload,setReload]=useState(0);
  const [busy,setBusy]=useState(false),[message,setMessage]=useState(""),[actionError,setActionError]=useState("");
  const [copy,setCopy]=useState<TrainingSession[]|null>(null),[teams,setTeams]=useState<PlanningTeam[]>([]),[teamId,setTeamId]=useState(""),[destWeeks,setDestWeeks]=useState<PlanningWeek[]>([]),[weekId,setWeekId]=useState(""),[dialogLoading,setDialogLoading]=useState(false),[dialogError,setDialogError]=useState("");
  const [copiedTeam,setCopiedTeam]=useState("");const busyRef=useRef(false);
  const sessions=useMemo(()=>getTrainingSessions(age,frequency),[age,frequency]);
  useEffect(()=>{try{const v=JSON.parse(localStorage.getItem(preferenceKey)||"{}");if(AGES.includes(v.age))setAge(v.age);if(v.frequency===1||v.frequency===2)setFrequency(v.frequency);}catch{}setReady(true);},[]);
  useEffect(()=>{if(ready)try{localStorage.setItem(preferenceKey,JSON.stringify({age,frequency}));}catch{}},[age,frequency,ready]);
  useEffect(()=>{if(!ready)return;let active=true;setLoading(true);setLoadError("");setRecords({});loadTrainingActivities(getTrainingSessions(age,2)).then(r=>{if(active)setRecords(r);}).catch(e=>{if(active)setLoadError(errorText(e));}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[age,ready,reload]);
  useEffect(()=>{if(!copy||!teamId||copy.length!==1)return;let active=true;setDialogLoading(true);setDestWeeks([]);setWeekId("");setDialogError("");getPlanningWeeks(teamId).then(w=>{if(active)setDestWeeks(w);}).catch(e=>{if(active)setDialogError(errorText(e));}).finally(()=>{if(active)setDialogLoading(false);});return()=>{active=false;};},[teamId,copy]);
  const unavailable=missingAssignments(sessions,records).length;
  const canAct=ready&&!loading&&!loadError&&!unavailable&&!busy;
  useEffect(()=>{if(ready)trackAnalytics("training_plan_view",{age,frequency});},[age,frequency,ready]);
  function changeAge(value:Age){setAge(value);setWeeks(new Set());setPractices(new Set());setRecords({});setLoading(true);setMessage("");setActionError("");setCopiedTeam("");}
  async function openCopy(selected:TrainingSession[]) {
    setCopy(selected);setTeamId("");setWeekId("");setDestWeeks([]);setTeams([]);setDialogError("");setDialogLoading(true);setMessage("");setActionError("");setCopiedTeam("");
    try {setTeams(await getPlanningTeams());}catch(e){setDialogError(errorText(e));}finally{setDialogLoading(false);}
  }
  async function confirmCopy(){if(!copy||!teamId||busyRef.current||dialogLoading||dialogError)return;busyRef.current=true;setBusy(true);setDialogError("");try{await copyTrainingSessions(teamId,weekId||null,copy);trackAnalytics("training_plan_copy",{age,frequency,practices:copy.length},teamId);setCopiedTeam(teamId);setMessage(`${copy.length} ${copy.length===1?"practice":"practices"} copied to Team Planning.`);setCopy(null);}catch(e){setDialogError(errorText(e));}finally{busyRef.current=false;setBusy(false);}}
  async function exportPdf(selected:TrainingSession[]){if(busyRef.current||!canAct)return;const popup=window.open("","_blank");if(!popup){setActionError("Allow pop-ups to open the PDF preview.");return;}busyRef.current=true;setBusy(true);setActionError("");popup.document.body.textContent="Preparing training plan PDF…";try{await preparePrint(popup,selected,records);}catch(e){setActionError(errorText(e));}finally{busyRef.current=false;setBusy(false);}}
  return <div className="grid min-w-0 gap-4">
    <header className="rounded-xl bg-[#0d2140] p-5 text-white sm:p-6"><div className="flex flex-wrap items-start justify-between gap-3"><div><h1 className="text-2xl font-bold sm:text-3xl">8-Week Training Plans</h1><p className="mt-2 text-sm text-slate-200">Age-specific plans designed to develop technical skills and game intelligence.</p></div><Link href="/" className="rounded-lg border border-white/60 px-3 py-2 text-sm font-semibold">Back to Dashboard</Link></div></header>
    <section className="grid gap-4 rounded-xl bg-white p-4 shadow-sm sm:p-6"><div role="group" aria-label="Age group" className="grid grid-cols-3 gap-2 sm:grid-cols-6">{AGES.map(a=><button key={a} type="button" aria-pressed={a===age} disabled={busy||!!copy} className={a===age?primary:secondary} onClick={()=>{if(a!==age)changeAge(a);}}>{a}</button>)}</div><div role="group" aria-label="Practice frequency" className="grid grid-cols-2 gap-2">{([1,2] as const).map(f=><button key={f} type="button" aria-pressed={frequency===f} disabled={busy||!!copy} className={f===frequency?primary:secondary} onClick={()=>setFrequency(f)}>{f} {f===1?"Practice":"Practices"} per Week</button>)}</div>
      <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-600"><span><strong>Level:</strong> Intermediate</span><span><strong>Practices:</strong> {sessions.length}</span><span><strong>Duration:</strong> 90 minutes</span></div>
      <div className="flex flex-wrap gap-2"><button disabled={!canAct||!!copy} className={primary} onClick={()=>void openCopy(sessions)}>Copy 8-Week Plan to Team Planning</button><button disabled={!canAct||!!copy} className={secondary} onClick={()=>void exportPdf(sessions)}>Download Plan PDF</button><button className={secondary} onClick={()=>{setWeeks(new Set(sessions.map(s=>String(s.week))));setPractices(new Set(sessions.map(sessionKey)));}}>Expand All</button><button className={secondary} onClick={()=>{setWeeks(new Set());setPractices(new Set());}}>Collapse All</button></div>
      <p className="text-xs text-slate-500">Official recommended plans are read-only. Copy them to your team to customize. Run small activities in parallel groups as needed.</p>
      {loading&&<p role="status" className="text-sm">Loading curriculum activities…</p>}{loadError&&<div role="alert" className="text-sm text-red-700">{loadError} <button className="underline" onClick={()=>setReload(v=>v+1)}>Retry</button></div>}{!loading&&!loadError&&unavailable>0&&<p role="alert" className="text-sm text-amber-700">{unavailable} activity assignments could not be matched to visible curriculum records. Copy and PDF export are disabled until they are restored.</p>}{actionError&&<p role="alert" className="text-sm text-red-700">{actionError}</p>}{message&&<p role="status" className="text-sm text-green-800">{message} {copiedTeam&&<Link href={`/team-planning/${copiedTeam}`} className="font-semibold underline">Open Team Planning</Link>}</p>}
    </section>
    <section className="grid gap-3 rounded-xl bg-white p-3 shadow-sm sm:p-6">{Array.from({length:8},(_,i)=>i+1).map(w=>{const group=sessions.filter(s=>s.week===w);const expanded=weeks.has(String(w));return <div key={w} className="grid gap-2"><button type="button" aria-expanded={expanded} className="flex w-full items-center gap-2 rounded-lg border border-slate-200 bg-slate-100 px-4 py-3 text-left font-bold text-slate-900 hover:bg-slate-50" onClick={()=>setWeeks(v=>toggle(v,String(w)))}><span aria-hidden="true">{expanded?"▾":"▸"}</span><span className="min-w-0 flex-1 break-words">Week {w} — {group[0]?.weekly_theme}</span><span className="shrink-0 text-xs font-normal text-slate-500">{group.length} {group.length===1?"practice":"practices"}</span></button>{expanded&&<div className="ml-2 grid gap-3 border-l-2 border-dashed border-slate-200 pl-3 sm:ml-5 sm:pl-4">{group.map(s=>{const key=sessionKey(s);const open=practices.has(key);return <div key={key} className="grid gap-3 rounded-lg border border-slate-200 p-3"><button type="button" aria-expanded={open} onClick={()=>setPractices(v=>toggle(v,key))} className="flex items-center gap-2 text-left font-semibold text-[#0d2140]"><span aria-hidden="true">{open?"▾":"▸"}</span><span className="min-w-0 flex-1 break-words">Practice {s.practice} — {s.practice_focus}</span><span className="shrink-0 text-xs font-normal text-slate-500">90 min</span></button>{open&&<><div className="flex flex-wrap gap-2"><button disabled={!canAct||!!copy} onClick={()=>void openCopy([s])} className={secondary}>Copy Practice</button><button disabled={!canAct||!!copy} onClick={()=>void exportPdf([s])} className={secondary}>Download Practice PDF</button></div><Guidance session={s}/><div className="grid gap-2">{s.activities.map((a,i)=><ActivityCard key={i} assignment={a} activity={records[a.activity_id]?.curriculumTemplateKey===a.curriculum_template_key?records[a.activity_id]:undefined}/>)}</div></>}</div>;})}</div>}</div>;})}</section>
    {copy&&<div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4" onKeyDown={e=>{if(e.key==="Escape"&&!busy)setCopy(null);}}><section role="dialog" aria-modal="true" aria-labelledby="copy-training-title" className="grid max-h-[90dvh] w-full max-w-lg gap-4 overflow-auto rounded-xl bg-white p-5 shadow-xl"><h2 id="copy-training-title" className="text-xl font-bold">Copy {copy.length===1?"Practice":"8-Week Plan"} to Team Planning</h2><label className="grid gap-1 text-sm font-semibold">Destination team<select autoFocus value={teamId} disabled={busy} onChange={e=>{setTeamId(e.target.value);setWeekId("");setDestWeeks([]);}} className="rounded-lg border border-slate-300 p-2"><option value="">Select a team</option>{teams.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label>{!dialogLoading&&teams.length===0&&!dialogError&&<p className="text-sm">No active teams. <Link href="/team-planning" className="underline">Create a team first.</Link></p>}{copy.length===1&&teamId&&<label className="grid gap-1 text-sm font-semibold">Destination week<select value={weekId} disabled={busy||dialogLoading} onChange={e=>setWeekId(e.target.value)} className="rounded-lg border border-slate-300 p-2"><option value="">Create a new week</option>{destWeeks.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select></label>}<p className="text-sm text-slate-600">{copy.length===1?"The practice is appended to the chosen week or a new week.":"Eight new weeks will be appended to the team. Existing weeks will not change."} Dates are left blank.</p>{dialogLoading&&<p role="status" className="text-sm">Loading destinations…</p>}{dialogError&&<p role="alert" className="text-sm text-red-700">{dialogError}</p>}<div className="flex flex-wrap justify-end gap-2"><button disabled={busy} className={secondary} onClick={()=>setCopy(null)}>Cancel</button><button disabled={busy||dialogLoading||!!dialogError||!teamId} className={primary} onClick={()=>void confirmCopy()}>{busy?"Copying…":"Copy to Team Planning"}</button></div></section></div>}
  </div>;
}
