"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import data from "@/lib/curriculumData.json";
import { getSupabaseActivities } from "@/lib/supabaseActivities";
import type { Activity } from "@/types/activity";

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

function ReferenceTable({ headers, rows }: { headers: string[]; rows: string[][] }) {
  return <div className="w-full overflow-x-auto rounded-lg border border-slate-200"><table className="w-full border-collapse text-left text-sm"><thead className="bg-[#0d2140] text-white"><tr>{headers.map(h => <th key={h} scope="col" className="px-3 py-3 font-semibold">{h}</th>)}</tr></thead><tbody>{rows.map((r,i) => <tr key={i} className="border-t border-slate-200 odd:bg-white even:bg-slate-50">{r.map((c,j) => <td key={j} className="px-3 py-3 align-top text-slate-700 [overflow-wrap:anywhere]">{c}</td>)}</tr>)}</tbody></table></div>;
}

export default function CurriculumClient() {
  const [age, setAge] = useState("U8");
  const [levelIndex, setLevelIndex] = useState(1);
  const [areaName, setAreaName] = useState("Dribbling");
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [showAll, setShowAll] = useState(false);
  const ageIndex = data.ages.indexOf(age);
  const area = data.areas.find(a => a.name === areaName) ?? data.areas[0];
  const level = levels[levelIndex];
  const progression = data.progression[ageIndex];
  const intelligence = data.intelligenceProgression[ageIndex];
  const ageKey = age as keyof typeof data.technicalPages;
  const matrixRows = age === "U13" ? area.u13.map(r => [r.name, r.kind, level.range.map(i => (r.kind === "Technical" ? data.technicalScale : data.decisionScale)[i][1]).join("; ")]) : area.rows.map(r => [r.name, r.kind, r.targets[ageIndex], level.range.map(i => (r.kind === "Technical" ? data.technicalScale : data.decisionScale)[i][1]).join("; ")]);

  useEffect(() => {
    let active = true;
    getSupabaseActivities().then(rows => { if (active) { setActivities(rows.filter(r => !r.hidden)); setError(false); } }).catch(err => { console.error("Curriculum activities could not load", err); if (active) { setError(true); setActivities([]); } }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [retry]);

  const matches = useMemo(() => activities.map(activity => {
    const name = (activity.activityName || "").toLowerCase();
    const category = (activity.category || "").toLowerCase();
    const details = (activity.activityDetails || "").toLowerCase();
    const terms = area.keywords.filter(k => name.includes(k) || category.includes(k) || details.includes(k));
    const score = terms.reduce((sum,k) => sum + (name.includes(k) ? 5 : 0) + (category.includes(k) ? 3 : 0) + (details.includes(k) ? 1 : 0), 0);
    return { activity, score, terms };
  }).filter(r => r.score > 0).sort((a,b) => b.score-a.score || a.activity.activityName.localeCompare(b.activity.activityName)), [activities, area]);

  return <div className="min-w-0 space-y-5">
    <section className="rounded-xl bg-white p-4 shadow-sm sm:p-6">
      <h2 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Age group</h2>
      <TabButtons items={data.ages} selected={age} onSelect={value => { setAge(value); setShowAll(false); }} label="Age group" />
      <div className="mt-4 rounded-lg bg-slate-50 p-4">
        <h2 className="text-xl font-bold">{age} — {progression[1]}</h2>
        <p className="mt-1 text-sm text-slate-700">{progression[2]}</p>
        <p className="mt-1 text-sm text-slate-700"><strong>Game intelligence:</strong> {intelligence[2]} · {intelligence[3]}</p>
      </div>
      <h2 className="mb-2 mt-5 text-xs font-bold uppercase tracking-wide text-slate-500">Proficiency level</h2>
      <div role="group" aria-label="Proficiency level" className="grid grid-cols-3 gap-2 sm:gap-4">{levels.map((l,i) => <button key={l.name} type="button" aria-pressed={i === levelIndex} onClick={() => {setLevelIndex(i);setShowAll(false);}} className={`rounded-lg px-1 py-3 text-xs font-bold transition sm:text-sm ${i === levelIndex ? "bg-[#0d2140] text-white" : "bg-slate-100 text-[#0d2140] hover:bg-slate-200"}`}>{l.name}</button>)}</div>
      <p className="mt-3 text-sm text-slate-600">{level.practice}</p>
      <h2 className="mb-2 mt-5 text-xs font-bold uppercase tracking-wide text-slate-500">Competency area</h2>
      <TabButtons items={data.areas.map(a => a.name)} selected={areaName} onSelect={value => {setAreaName(value);setShowAll(false);}} label="Competency area" />
      <h2 className="mb-2 mt-5 text-xl font-bold">{age} · {level.name} · {area.name}</h2>
      <p className="mb-4 text-sm text-slate-600">{age === "U13" ? "Incoming U13 expectations grouped by competency; the source does not define a separate U13 matrix." : "Age-group milestones from the development framework. Proficiency changes the expected execution or decision context, not the underlying age target."}</p>
      <ReferenceTable headers={age === "U13" ? ["Incoming U13 competency", "Domain", "Proficiency evidence"] : ["Competency", "Domain", "Age milestone", "Proficiency evidence"]} rows={matrixRows} />
      {areaName === "Receiving" && <details className="mt-4 rounded-lg border border-slate-200 p-3"><summary className="cursor-pointer font-semibold">Receiving pressure cues and assessment evidence</summary><div className="mt-3 space-y-4"><ReferenceTable headers={["Pressure cue","Possible response"]} rows={data.pressureCues}/><ReferenceTable headers={["Observation","Evidence of success"]} rows={data.receivingEvidence}/><p className="text-sm text-slate-600">These are possible solutions, not automatic rules. Heading is separate and subject to applicable age-specific rules.</p></div></details>}
      {areaName === "Game Intelligence" && <details className="mt-4 rounded-lg border border-slate-200 p-3"><summary className="cursor-pointer font-semibold">Visual cues and decisions</summary><div className="mt-3"><ReferenceTable headers={["What the player sees","Potential decision","Introduce"]} rows={data.visualCues.filter(r => Number(r[2].slice(1)) <= Number(age.slice(1)))}/></div></details>}
    </section>
    <section className="rounded-xl bg-white p-4 shadow-sm sm:p-6">
      <h2 className="text-xl font-bold">Recommended Activities</h2>
      <p className="mb-4 mt-1 text-sm text-slate-600">Suggested library matches for {area.name}, based on activity names, categories and details. Age and proficiency suitability are not verified; adapt the activity using the selected level above.</p>
      {loading ? <p role="status" className="text-sm text-slate-500">Loading activities…</p> : error ? <div role="alert" className="text-sm text-slate-700">Activities could not be loaded. <button type="button" className="font-semibold underline" onClick={() => {setLoading(true);setRetry(n => n+1);}}>Retry</button></div> : matches.length === 0 ? <p className="text-sm text-slate-500">No matching activities found in your accessible library. <Link href="/search" className="font-semibold text-[#0d2140] underline">Search activities</Link></p> : <>
        <p className="mb-3 text-xs text-slate-500">{matches.length} matching {matches.length === 1 ? "activity" : "activities"}</p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{matches.slice(0,showAll ? matches.length : 12).map(({activity,terms}) => <Link key={activity.id} href={`/activity/${activity.id}`} className="min-w-0 rounded-lg border border-slate-200 p-3 transition hover:border-[#0d2140] hover:bg-slate-50"><h3 className="break-words font-semibold text-[#0d2140]">{activity.activityName}</h3><p className="mt-1 break-words text-xs text-slate-600">{[activity.category,activity.gamePhase].filter(Boolean).join(" · ")}</p><p className="mt-2 line-clamp-2 text-xs text-slate-500">Matches: {terms.join(", ")}</p><span className="mt-3 inline-block text-sm font-semibold text-[#0d2140]">Open activity →</span></Link>)}</div>
        {matches.length > 12 && <button type="button" onClick={() => setShowAll(v => !v)} className="mt-4 rounded-lg border border-[#0d2140] px-4 py-2 text-sm font-semibold text-[#0d2140]">{showAll ? "Show fewer" : `Show all ${matches.length} activities`}</button>}
      </>}
    </section>
    <section className="rounded-xl bg-white p-4 shadow-sm sm:p-6">
      <h2 className="text-xl font-bold">Development reference</h2>
      {age !== "U13" && <><details className="mt-3 rounded-lg border border-slate-200 p-3"><summary className="cursor-pointer font-semibold">{age} technical milestones</summary><div className="mt-3 space-y-2 text-sm text-slate-700">{data.technicalPages[ageKey]?.map((line,i) => <p key={i}>{line}</p>)}</div></details><details className="mt-3 rounded-lg border border-slate-200 p-3"><summary className="cursor-pointer font-semibold">{age} game intelligence milestones</summary><div className="mt-3 space-y-2 text-sm text-slate-700">{data.gamePages[ageKey]?.map((line,i) => <p key={i}>{line}</p>)}</div></details><details className="mt-3 rounded-lg border border-slate-200 p-3"><summary className="cursor-pointer font-semibold">Illustrative technical benchmarks</summary><div className="mt-3"><ReferenceTable headers={["Assessment",age]} rows={data.benchmarks.map(r => [r[0],r[ageIndex+1]])}/><p className="mt-2 text-sm text-slate-600">Illustrative only; not validated age-specific norms. Prioritize game observations.</p></div></details></>}
      <details className="mt-3 rounded-lg border border-slate-200 p-3"><summary className="cursor-pointer font-semibold">Technical and decision-making assessment scales</summary><div className="mt-3 space-y-4"><ReferenceTable headers={["Technical level","Description"]} rows={data.technicalScale}/><ReferenceTable headers={["Decision-making level","Description"]} rows={data.decisionScale}/><p className="text-sm text-slate-600">Illustrative end-of-season technical target: {data.assessmentTargets[ageIndex]} / 5. Evaluate decisions separately from execution.</p></div></details>
      <details className="mt-3 rounded-lg border border-slate-200 p-3"><summary className="cursor-pointer font-semibold">Training design: connect technique and decisions</summary><div className="mt-3"><ReferenceTable headers={["Traditional activity","Decision-making progression"]} rows={data.trainingDesign}/></div></details>
      <p className="mt-4 text-xs text-slate-500">Source: U8–U13 Development Framework, Expanded Receiving V3. Proposed club development milestones, not official federation standards. Beginner / Intermediate / Advanced grouping is an implementation adaptation of the five-level assessment scales.</p>
    </section>
  </div>;
}
