"use client";

import FormationThemeGroups, {formatFormationWeek} from "./FormationThemeGroups";
import Link from "next/link";
import {useEffect, useRef, useState} from "react";
import {CurriculumActivityCards} from "./CurriculumActivities";
import CurriculumPdfExport from "./CurriculumPdfExport";
import {getPublishedCurricula, getCurriculumCompetencyIndex, getCompetencyActivities, type PublishedCurriculum, type CurriculumCompetency} from "@/lib/curriculumDatabase";
import {createStandaloneSession, addLibraryActivityToStandaloneSession, archiveStandaloneSession} from "@/lib/teamPlanning";
import {normalizeSessionDetails} from "@/lib/sessionTactics";
import type {Activity} from "@/types/activity";

const primary = "rounded-lg bg-[#0d2140] px-3 py-2 text-sm font-semibold text-white hover:bg-[#17345f] disabled:opacity-50";
const secondary = "rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-[#0d2140] hover:bg-slate-50";
function message(error:unknown) { return error instanceof Error ? error.message : String(error); }
function listFromGuidance(guidance:string, label:string):string[] {
  const line=guidance.split("\n").find(x=>x.startsWith(label+": "));
  return line ? line.slice(label.length+2).split(";").map(x=>x.trim()).filter(Boolean) : [];
}
// Display formatting only: retain the original milestone for session copying and exports.
function PracticeSummary({guidance}:{guidance:string}) {
  const sections: {label:string; body:string}[] = [];
  const labels = /^(90-minute session objective|Previously learned|Session timing|Success indicators|Development references|References|Game phase|Principles|Subprinciples|Warm-up|Cooldown|Cool-down)\s*(?::\s*(.*))?$/i;
  for (const raw of guidance.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    // The original timing paragraph begins with Warm-up, but is not the warm-up guidance.
    const timing = /^(?:Warm-up:\s*\d+\s*min\b|Session timing:)/i.test(line) && /Activity 1:/i.test(line);
    const match = line.match(labels);
    if (timing) {
      sections.push({label:"Session timing",body:line.replace(/^Session timing:\s*/i,"")});
    } else if (match) {
      sections.push({label:match[1],body:match[2]||""});
    } else if (sections.length) {
      const last=sections[sections.length-1];
      last.body += (last.body ? "\n" : "") + line;
    } else {
      sections.push({label:"",body:line});
    }
  }
  return <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-4 text-sm leading-relaxed text-slate-800">
    {sections.filter(s=>!/^(Development references|References|Warm-up|Cooldown|Cool-down)$/i.test(s.label)).map((s,i)=><p key={i} className="whitespace-pre-line">{s.label&&<><strong className="font-semibold">{s.label}:</strong>{" "}</>}{s.body}</p>)}
  </div>;
}
function Practice({row}:{row:CurriculumCompetency}) {
  const [expanded,setExpanded]=useState(false);
  const [records,setRecords]=useState<Activity[]|null>(null);
  const [loading,setLoading]=useState(false),[loadError,setLoadError]=useState("");
  const [busy,setBusy]=useState(false),[copyError,setCopyError]=useState(""),[copied,setCopied]=useState<string|null>(null);
  const lock=useRef(false);
  const [revision,setRevision]=useState(0);
  useEffect(()=>{
    if(!expanded)return;
    let live=true;setLoading(true);setLoadError("");setRecords(null);
    getCompetencyActivities(row.id).then(a=>{if(live)setRecords(a);}).catch(e=>{if(live)setLoadError(message(e));}).finally(()=>{if(live)setLoading(false);});
    return()=>{live=false;};
  },[row.id,expanded,revision]);
  async function copySession(){
    if(lock.current)return;
    lock.current=true;setBusy(true);setCopyError("");setCopied(null);
    let id:string|undefined;
    try {
      // Recheck current published activities rather than copying stale cards.
      const current=await getCompetencyActivities(row.id);
      if(current.length!==3||new Set(current.map(a=>a.id)).size!==3)throw new Error("This practice needs three distinct published activities before it can be copied.");
      const details=normalizeSessionDetails({visibility:"private",objective:row.milestone,gamePhase:(row.milestone.split("\n").find(x=>x.startsWith("Game phase: "))?.slice(12).trim() || "Attacking"),principles:listFromGuidance(row.milestone,"Principles"),subprinciples:listFromGuidance(row.milestone,"Subprinciples")});
      const session=await createStandaloneSession(`4-2-3-1 — ${row.competency_name}`,details);id=session.id;
      for(const activity of current)await addLibraryActivityToStandaloneSession(session.id,activity.id);
      setCopied(session.id);
    } catch(e) {
      let suffix="";
      if(id){try{await archiveStandaloneSession(id);suffix=" The incomplete session was archived.";}catch{suffix=` An incomplete session may remain in My Sessions (ID: ${id}); archive it before retrying.`;}}
      setCopyError(message(e)+suffix);
    } finally{lock.current=false;setBusy(false);}
  }
  return <section className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
    <div className="flex flex-wrap items-start justify-between gap-2 p-4">
      <h2 className="min-w-0 flex-1 basis-[220px]">
        <button type="button" className="flex w-full items-start gap-2 rounded-md text-left text-[#0d2140] hover:bg-slate-50 focus-visible:outline focus-visible:outline-2" aria-expanded={expanded} aria-controls={`formation-practice-${row.id}`} onClick={()=>setExpanded(x=>!x)}>
          <span aria-hidden="true" className="mt-1 shrink-0 text-sm">{expanded?"▼":"▶"}</span>
          <span className="min-w-0"><span className="block text-lg font-bold">{row.competency_name.replace(/^Week\s+\d+\s*[·:–—-]\s*/i,"")}</span><span className="mt-1 block text-sm font-normal text-slate-600">90 minutes · 3 progressive activities</span></span>
        </button>
      </h2>
      <button className={secondary} type="button" aria-expanded={expanded} aria-controls={`formation-practice-${row.id}`} onClick={()=>setExpanded(x=>!x)}>{expanded?"Close Practice":"Open Practice"}</button>
      <button className={primary} type="button" disabled={busy} onClick={()=>void copySession()}>{busy?"Copying…":"Copy Session"}</button>
    </div>
    {copyError&&<p className="px-4 pb-3 text-sm text-red-700" role="alert">{copyError}</p>}
    {copied&&<p className="px-4 pb-3 text-sm text-emerald-800" role="status">Private session created. <Link className="font-semibold underline" href={`/sessions/${copied}`}>Open Session</Link></p>}
    <div id={`formation-practice-${row.id}`} hidden={!expanded}>{expanded&&<div className="space-y-4 border-t border-slate-200 bg-slate-50 p-4">
      <PracticeSummary guidance={row.milestone}/>
      {loadError&&<div role="alert" className="text-sm text-red-700">{loadError} <button type="button" className="underline" onClick={()=>setRevision(x=>x+1)}>Retry</button></div>}
      <CurriculumActivityCards competency={row.competency_name} records={records||[]} loading={loading} error={!!loadError} showIntro={false} formationLayout/>
    </div>}</div>
  </section>;
}
export default function FormationCurriculumClient({slug}:{slug:string}) {
  const [catalog,setCatalog]=useState<PublishedCurriculum|null>(null),[rows,setRows]=useState<CurriculumCompetency[]>([]),[week,setWeek]=useState(""),[status,setStatus]=useState("Loading curriculum…");
  const [expandedWeeks,setExpandedWeeks]=useState<Record<string,boolean>>({});
  useEffect(()=>{let live=true;setExpandedWeeks({});setStatus("Loading curriculum…");Promise.all([getPublishedCurricula(),getCurriculumCompetencyIndex(slug)]).then(([catalogs,items])=>{if(!live)return;const c=catalogs.find(x=>x.slug===slug)||null;setCatalog(c);setRows(items);setWeek("");setStatus(c?"":"Curriculum not available.");}).catch(e=>{if(live)setStatus("Unable to load curriculum: "+message(e));});return()=>{live=false;};},[slug]);
  const weeks=Array.from(new Set(rows.map(r=>r.competency_area))).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
  const active=weeks.includes(week)?week:weeks[0]||"";
  return <div className="min-w-0 space-y-4">
    <Link href="/curriculum" className="text-sm font-semibold text-[#0d2140] hover:underline">← Back to Curricula</Link>
    {status&&<p role="status">{status}</p>}
    {catalog&&<>
      <header className="rounded-xl bg-[#0d2140] p-5 text-white sm:p-6"><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0 flex-1"><h1 className="text-3xl font-bold">{catalog.name}</h1><p className="mt-2 text-sm text-slate-200">{catalog.description}</p><p className="mt-2 text-sm text-slate-200">11v11 · U13–U19 · Intermediate–Advanced · 16–18 players · Twice weekly</p></div>
      <CurriculumPdfExport slug={slug} name={catalog.name} description={catalog.description} age="Not Applicable" level="Not Applicable" area={active} areas={weeks} categoryOnly ready={!!active&&!status} matrixFor={(_area,cs)=>({headers:["Practice"],rows:cs.map(c=>[c.competency_name])})}/></div></header>
      {!weeks.length&&<p>No practices have been published yet.</p>}
      <div className="space-y-3" aria-label="Training weeks">
        <FormationThemeGroups key={slug} weeks={weeks} renderWeek={w=><section key={w} className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <button type="button" className="flex w-full items-center gap-2 px-4 py-4 text-left text-lg font-bold text-[#0d2140] hover:bg-slate-50 focus-visible:outline focus-visible:outline-2" aria-expanded={!!expandedWeeks[w]} aria-controls={`formation-week-${w}`} onClick={()=>{setWeek(w);setExpandedWeeks(old=>({...old,[w]:!old[w]}));}}>
            <span aria-hidden="true" className="text-sm">{expandedWeeks[w]?"▼":"▶"}</span><span>{formatFormationWeek(w)}</span>
          </button>
          <div id={`formation-week-${w}`} hidden={!expandedWeeks[w]}>{expandedWeeks[w]&&<div className="space-y-3 border-t border-slate-200 bg-slate-50 p-3 sm:p-4">
            {rows.filter(r=>r.competency_area===w).sort((a,b)=>a.sort_order-b.sort_order||a.competency_name.localeCompare(b.competency_name,undefined,{numeric:true})).map(r=><Practice key={r.id} row={r}/>)}
          </div>}</div>
        </section>}/>
      </div>
    </>}
  </div>;
}
