"use client";

import { Fragment, useEffect, useState } from "react";
import CurriculumPdfExport from "@/components/CurriculumPdfExport";
import CurriculumActivities from "@/components/CurriculumActivities";
import {getPublishedCurricula,getCurriculumCompetencies, type CurriculumCompetency} from "@/lib/curriculumDatabase";
import data from "@/lib/curriculumData.json";

const levels = [
  { name: "Beginner", range: [0, 1], practice: "Introduce the selected age-group skill with simple demonstrations, generous space, manageable ball speed and minimal opposition. Add simple choices and guided questions." },
  { name: "Intermediate", range: [2], practice: "Apply the selected milestone consistently with time and space. Vary delivery, movement and options, then introduce manageable opposition and simple games." },
  { name: "Advanced", range: [3, 4], practice: "Apply the selected milestone independently under active, unpredictable pressure. Progress toward game speed, reduced space, multiple options and realistic decisions." },
];

function TabButtons({ items, selected, onSelect, label }: { items: string[]; selected: string; onSelect: (value: string) => void; label: string }) {
  return <div role="group" aria-label={label} className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
    {items.map(item => <button key={item} type="button" aria-pressed={item === selected} onClick={() => onSelect(item)} className={`rounded-t-lg border px-3 py-2 text-sm font-semibold transition sm:px-4 ${item === selected ? "border-[#0d2140] bg-[#0d2140] text-white" : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-200"}`}>{item}</button>)}
  </div>;
}

function ReferenceTable({ headers, rows, databaseRows = [] }: { headers: string[]; rows: string[][]; databaseRows?: CurriculumCompetency[] }) {
  // Only one competency opens at a time, keeping the matrix compact and limiting preview rendering.
  const [expanded, setExpanded] = useState<string | null>(null);
  const dbFor = (r:string[]) => databaseRows.find(c=>c.competency_name===r[0] && c.domain===r[1]);
  const canExpand = (r:string[]) => dbFor(r);
  const rowKey = (r: string[]) => JSON.stringify(r.slice(0, 3));
  const caret = (r: string[]) => canExpand(r) && <button type="button" aria-label={`${expanded === rowKey(r) ? "Collapse" : "Expand"} ${r[0]} activities`} aria-expanded={expanded === rowKey(r)} onClick={() => setExpanded(v => v === rowKey(r) ? null : rowKey(r))} className="mr-1 inline-flex h-5 w-4 shrink-0 items-center justify-center align-middle rounded-md text-[#0d2140] hover:bg-slate-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#0d2140]"><span aria-hidden="true" className="inline-block text-sm leading-none">{expanded === rowKey(r) ? "▼" : "▶"}</span></button>;
  const activityPanel = (r: string[]) => {
    const db=dbFor(r);
    return db && expanded === rowKey(r) ? <CurriculumActivities key={db.id} competency={r[0]} competencyId={db.id}/> : null;
  };
  const hasDomain = headers[1] === "Domain";
  return <>
    {/* Phones and smaller tablets: preserve every value without narrow columns. */}
    <ul className="m-0 grid min-w-0 list-none gap-3 p-0 lg:hidden ab3-reference-mobile" aria-label={headers[0]}>
      {rows.map((r, i) => <li key={i} className="min-w-0 rounded-lg border border-slate-200 bg-white p-3 text-sm leading-relaxed [overflow-wrap:break-word]">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-slate-200 pb-2">
          <h3 className="min-w-0 text-base font-bold text-[#0d2140]">{caret(r)}{r[0]}</h3>
          {hasDomain && <span className="text-xs font-medium text-slate-600"><span className="sr-only">Domain: </span>{r[1]}</span>}
        </div>
        <dl className="mt-2 space-y-2">
          {r.slice(hasDomain ? 2 : 1).map((c, j) => <div key={j}>
            <dt className="text-xs font-semibold text-slate-500">{headers[j + (hasDomain ? 2 : 1)]}</dt>
            <dd className="mt-0.5 text-slate-700">{c}</dd>
          </div>)}
        </dl>
        {expanded === rowKey(r) && canExpand(r) && <div className="mt-3">{activityPanel(r)}</div>}
      </li>)}
    </ul>
    {/* Desktop and larger tablets: retain the original comparison grid. */}
    <div className="hidden w-full min-w-0 overflow-x-auto rounded-lg border border-slate-200 lg:block ab3-reference-desktop">
      <table className="w-full border-collapse text-left text-sm [overflow-wrap:break-word]">
        <thead className="bg-[#0d2140] text-white"><tr>{headers.map(h => <th key={h} scope="col" className="px-3 py-3 font-semibold">{h}</th>)}</tr></thead>
        <tbody>{rows.map((r,i) => <Fragment key={i}><tr className="border-t border-slate-200 odd:bg-white even:bg-slate-50">{r.map((c,j) => <td key={j} className="px-3 py-3 align-top text-slate-700">{j === 0 && caret(r)}{c}</td>)}</tr>{expanded === rowKey(r) && canExpand(r) && <tr className="border-t border-slate-200"><td colSpan={headers.length} className="p-0">{activityPanel(r)}</td></tr>}</Fragment>)}</tbody>
      </table>
    </div>
  </>;
}

const milestoneHeadings = new Set([
  "Expanded receiving and ball control", "Attacking on the ball",
  "Attacking off the ball", "Defending", "Transitions",
]);

function MilestoneReference({ lines, technical }: { lines: string[]; technical: boolean }) {
  const [title, ...body] = lines;
  const sections: { heading: string; items: string[] }[] = [];
  const highlights: { label: string; value: string }[] = [];
  let current = { heading: technical ? "Core technical competencies" : "Game intelligence competencies", items: [] as string[] };
  sections.push(current);
  for (const line of body) {
    const match = /^(Objective|Training environments|Success indicator|Guided discovery):\s*(.*)$/.exec(line);
    if (match) { highlights.push({ label: match[1], value: match[2] }); continue; }
    if (milestoneHeadings.has(line)) { current = { heading: line, items: [] }; sections.push(current); continue; }
    current.items.push(line);
  }
  const objective = highlights.find(item => item.label === "Objective");
  const others = highlights.filter(item => item.label !== "Objective");
  return <div className="mt-4 space-y-5 border-t border-slate-200 pt-4 text-sm leading-relaxed text-slate-700">
    <div>
      <h3 className="text-lg font-bold text-[#0d2140]">{title}</h3>
      {objective && <div className="mt-3 rounded-lg border-l-4 border-[#0d2140] bg-slate-50 px-4 py-3"><p className="font-bold text-[#0d2140]">Objective</p><p className="mt-1">{objective.value}</p></div>}
    </div>
    {sections.filter(section => section.items.length > 0).map(section => <section key={section.heading}>
      <h4 className="mb-2 border-b border-slate-200 pb-2 text-base font-bold text-[#0d2140]">{section.heading}</h4>
      <ul className="list-disc space-y-2 pl-5 marker:text-slate-500">
        {section.items.map((item, i) => {
          const split = technical && section.heading === "Core technical competencies" ? item.indexOf(":") : -1;
          return <li key={i} className="pl-1">{split >= 0 ? <><strong className="text-slate-900">{item.slice(0, split + 1)}</strong>{item.slice(split + 1)}</> : item}</li>;
        })}
      </ul>
    </section>)}
    <div className="grid gap-3">
      {others.map(item => <div key={item.label} className={`rounded-lg border px-4 py-3 ${item.label === "Success indicator" ? "border-emerald-200 bg-emerald-50" : "border-slate-200 bg-slate-50"}`}>
        <h4 className="font-bold text-[#0d2140]">{item.label}</h4><p className="mt-1">{item.value}</p>
      </div>)}
    </div>
  </div>;
}

export default function CurriculumClient() {
  const [age, setAge] = useState("U8");
  const [levelIndex, setLevelIndex] = useState(1);
  const [areaName, setAreaName] = useState("Dribbling");
  const [selectionLoaded, setSelectionLoaded] = useState(false);
  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem("ab3.curriculum.selection.v1");
      if (raw) {
        const saved = JSON.parse(raw);
        if (data.ages.includes(saved.age)) setAge(saved.age);
        if (Number.isInteger(saved.levelIndex) && saved.levelIndex >= 0 && saved.levelIndex < levels.length) setLevelIndex(saved.levelIndex);
        if (data.areas.some(a => a.name === saved.areaName)) setAreaName(saved.areaName);
      }
    } catch { /* Storage may be unavailable; retain defaults. */ }
    setSelectionLoaded(true);
  }, []);
  useEffect(() => {
    if (!selectionLoaded) return;
    try {
      window.sessionStorage.setItem("ab3.curriculum.selection.v1", JSON.stringify({ age, levelIndex, areaName }));
    } catch { /* Selection still works without storage. */ }
  }, [selectionLoaded, age, levelIndex, areaName]);
  const [catalogInfo,setCatalogInfo]=useState<{name:string;description:string}|null>(null);
  const [catalogStatus,setCatalogStatus]=useState<"loading"|"published"|"unavailable"|"error">("loading");
  useEffect(()=>{let active=true;getPublishedCurricula().then(rows=>{const catalog=rows.find(c=>c.slug==="u8-u13-development");if(!active)return;setCatalogInfo(catalog?{name:catalog.name,description:catalog.description}:null);setCatalogStatus(catalog?"published":"unavailable");}).catch(()=>{if(active)setCatalogStatus("error");});return()=>{active=false};},[]);
  const ageIndex = data.ages.indexOf(age);
  const area = data.areas.find(a => a.name === areaName) ?? data.areas[0];
  const level = levels[levelIndex];
  const progression = data.progression[ageIndex];
  const intelligence = data.intelligenceProgression[ageIndex];
  const ageKey = age as keyof typeof data.technicalPages;
  const [dbState,setDbState]=useState<{key:string;rows:CurriculumCompetency[];error:boolean}>({key:"",rows:[],error:false});
  const selectionKey=JSON.stringify([age,level.name,areaName]);
  useEffect(()=>{let active=true;getCurriculumCompetencies("u8-u13-development",age,level.name,areaName).then(rows=>{if(active)setDbState({key:selectionKey,rows,error:false});}).catch(()=>{if(active)setDbState({key:selectionKey,rows:[],error:true});});return()=>{active=false};},[age,level.name,areaName,selectionKey]);
  const dbRows=dbState.key===selectionKey?dbState.rows:[];
  const matrixFor=(name:string,rows:CurriculumCompetency[])=>{
    const selected=data.areas.find(a=>a.name===name)??area;
    const referenceRows=age==="U13"?selected.u13.map(r=>[r.name,r.kind,level.range.map(i=>(r.kind==="Technical"?data.technicalScale:data.decisionScale)[i][1]).join("; ")]):selected.rows.map(r=>[r.name,r.kind,r.targets[ageIndex],level.range.map(i=>(r.kind==="Technical"?data.technicalScale:data.decisionScale)[i][1]).join("; ")]);
    return {headers:age==="U13"?["Incoming U13 competency","Domain","Proficiency evidence"]:["Competency","Domain","Age milestone","Proficiency evidence"],rows:rows.length?rows.map(c=>age==="U13"?[c.competency_name,c.domain,c.proficiency_evidence]:[c.competency_name,c.domain,c.milestone,c.proficiency_evidence]):referenceRows};
  };
  const matrixRows=matrixFor(areaName,dbRows).rows;
  const areaReferences=(name:string,expand=false)=><>
    {name === "Receiving" && <details open={expand||undefined} className="mt-4 rounded-lg border border-slate-200 p-3"><summary className="cursor-pointer font-semibold">Receiving pressure cues and assessment evidence</summary><div className="mt-3 space-y-4"><ReferenceTable headers={["Pressure cue","Possible response"]} rows={data.pressureCues}/><ReferenceTable headers={["Observation","Evidence of success"]} rows={data.receivingEvidence}/><p className="text-sm text-slate-600">These are possible solutions, not automatic rules. Heading is separate and subject to applicable age-specific rules.</p></div></details>}
    {name === "Game Intelligence" && <details open={expand||undefined} className="mt-4 rounded-lg border border-slate-200 p-3"><summary className="cursor-pointer font-semibold">Visual cues and decisions</summary><div className="mt-3"><ReferenceTable headers={["What the player sees","Potential decision","Introduce"]} rows={data.visualCues.filter(r => Number(r[2].slice(1)) <= Number(age.slice(1)))}/></div></details>}
  </>;
  const exportContext=<div className="rounded-lg bg-slate-50 p-3 text-sm text-slate-700"><p><strong>{age} — {progression[1]}:</strong> {progression[2]}</p><p><strong>Game Intelligence:</strong> {intelligence[2]} · {intelligence[3]}</p><p className="mt-2">{level.practice}</p></div>;
  if(catalogStatus!=="published")return <p role="status" className="rounded-xl bg-white p-4">{catalogStatus==="loading"?"Loading curriculum…":catalogStatus==="unavailable"?"This curriculum is not published.":"Unable to load curriculum. Refresh to retry."}</p>;
  return <div className="min-w-0 space-y-5">
    <div className="flex flex-wrap items-start justify-between gap-4 rounded-xl bg-[#0d2140] p-5 text-white sm:p-6"><div className="min-w-0 flex-1"><h1 className="text-3xl font-bold">{catalogInfo?.name}</h1><p className="mt-2 text-slate-200">Technical and game intelligence development • U8–U13</p><p className="mt-1 text-sm text-slate-300">{catalogInfo?.description}</p></div><CurriculumPdfExport slug="u8-u13-development" name={catalogInfo?.name??"U8–U13 Development Curriculum"} description={catalogInfo?.description??""} age={age} level={level.name} area={areaName} areas={data.areas.map(a=>a.name)} matrixFor={matrixFor} context={exportContext} renderAreaReference={name=>areaReferences(name,true)} areaReferenceSelector="#curriculum-area-references" referenceSelector="#curriculum-development-reference" ready={dbState.key===selectionKey&&!dbState.error}/></div>
    <section className="rounded-xl bg-white p-4 shadow-sm sm:p-6">
      <h2 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Age group</h2>
      <TabButtons items={data.ages} selected={age} onSelect={setAge} label="Age group" />
      <div className="mt-4 rounded-lg bg-slate-50 p-4">
        <div className="flex items-start gap-2 text-xl">
          <span className="shrink-0 whitespace-nowrap font-bold">{age} —</span>
          <div className="min-w-0 flex-1">
            <h2 className="text-xl font-normal">
              <span className="font-bold">{progression[1]}:</span>{" "}
              <span className="font-normal text-slate-700">{progression[2]}</span>
            </h2>
            <p className="mt-1 text-xl font-normal">
              <span className="font-bold">Game Intelligence:</span>{" "}
              <span className="font-normal text-slate-700">{intelligence[2]} · {intelligence[3]}</span>
            </p>
          </div>
        </div>
      </div>
      <h2 className="mb-2 mt-5 text-xs font-bold uppercase tracking-wide text-slate-500">Proficiency level</h2>
      <div role="group" aria-label="Proficiency level" className="grid grid-cols-3 gap-2 sm:gap-4">{levels.map((l,i) => <button key={l.name} type="button" aria-pressed={i === levelIndex} onClick={() => setLevelIndex(i)} className={`rounded-lg px-1 py-3 text-xs font-bold transition sm:text-sm ${i === levelIndex ? "bg-[#0d2140] text-white" : "bg-slate-100 text-[#0d2140] hover:bg-slate-200"}`}>{l.name}</button>)}</div>
      <p className="mt-3 text-sm text-slate-600">{level.practice}</p>
      <h2 className="mb-2 mt-5 text-xs font-bold uppercase tracking-wide text-slate-500">Competency area</h2>
      <TabButtons items={data.areas.map(a => a.name)} selected={areaName} onSelect={setAreaName} label="Competency area" />
      <h2 className="mb-2 mt-5 text-xl font-bold">{age} · {level.name} · {area.name}</h2>
      <p className="mb-4 text-sm text-slate-600">{age === "U13" ? "Incoming U13 expectations grouped by competency; the source does not define a separate U13 matrix." : "Age-group milestones from the development framework. Proficiency changes the expected execution or decision context, not the underlying age target."}</p>
      {dbState.key!==selectionKey && <p role="status" className="text-sm text-slate-500">Loading competencies…</p>}
      {dbState.key===selectionKey && dbState.error && <p role="alert" className="text-sm text-amber-800">Database unavailable. Showing development reference; refresh to retry.</p>}
      <ReferenceTable key={`${age}-${level.name}-${areaName}`} databaseRows={dbRows} headers={age === "U13" ? ["Incoming U13 competency", "Domain", "Proficiency evidence"] : ["Competency", "Domain", "Age milestone", "Proficiency evidence"]} rows={matrixRows} />
      <div id="curriculum-area-references">{areaReferences(areaName)}</div>
    </section>
    <section id="curriculum-development-reference" className="rounded-xl bg-white p-4 shadow-sm sm:p-6">
      <h2 className="text-xl font-bold">Development reference</h2>
      {age !== "U13" && <><details className="mt-3 rounded-lg border border-slate-200 p-3"><summary className="cursor-pointer font-semibold">{age} technical milestones</summary><MilestoneReference lines={data.technicalPages[ageKey]} technical /></details><details className="mt-3 rounded-lg border border-slate-200 p-3"><summary className="cursor-pointer font-semibold">{age} game intelligence milestones</summary><MilestoneReference lines={data.gamePages[ageKey]} technical={false} /></details><details className="mt-3 rounded-lg border border-slate-200 p-3"><summary className="cursor-pointer font-semibold">Illustrative technical benchmarks</summary><div className="mt-3"><ReferenceTable headers={["Assessment",age]} rows={data.benchmarks.map(r => [r[0],r[ageIndex+1]])}/><p className="mt-2 text-sm text-slate-600">Illustrative only; not validated age-specific norms. Prioritize game observations.</p></div></details></>}
      <details className="mt-3 rounded-lg border border-slate-200 p-3"><summary className="cursor-pointer font-semibold">Technical and decision-making assessment scales</summary><div className="mt-3 space-y-4"><ReferenceTable headers={["Technical level","Description"]} rows={data.technicalScale}/><ReferenceTable headers={["Decision-making level","Description"]} rows={data.decisionScale}/><p className="text-sm text-slate-600">Illustrative end-of-season technical target: {data.assessmentTargets[ageIndex]} / 5. Evaluate decisions separately from execution.</p></div></details>
      <details className="mt-3 rounded-lg border border-slate-200 p-3"><summary className="cursor-pointer font-semibold">Training design: connect technique and decisions</summary><div className="mt-3"><ReferenceTable headers={["Traditional activity","Decision-making progression"]} rows={data.trainingDesign}/></div></details>
      <p className="mt-4 text-xs text-slate-500">Source: U8–U13 Development Framework, Expanded Receiving V3. Proposed club development milestones, not official federation standards. Beginner / Intermediate / Advanced grouping is an implementation adaptation of the five-level assessment scales.</p>
    </section>
  </div>;
}
