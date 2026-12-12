"use client";

import {useState, type ReactNode} from "react";

const themes = [
  {name:"Formation Foundations", first:1, last:1},
  {name:"Building Out & Midfield Progression", first:2, last:4},
  {name:"Attacking & Chance Creation", first:5, last:7},
  {name:"Defensive Organization & Pressing", first:8, last:10},
  {name:"Transition Play", first:11, last:11},
  {name:"Tactical Adaptability & Integration", first:12, last:12},
];
const weekNames = ["Understanding the 4-2-3-1", "Building from the Back", "Double-Pivot Relationships", "Progressing Through Midfield", "Attacking Through Wide Areas", "Creating Central Overloads", "Attacking the Final Third", "Defensive Organization", "Pressing", "Defending Wide Areas", "Attacking and Defensive Transitions", "Tactical Adaptability"];
function weekNumber(value:string):number {
  const match = /^Week\s+(\d+)\s*$/i.exec(value.trim());
  return match ? Number(match[1]) : 0;
}
export function formatFormationWeek(value:string):string {
  const n=weekNumber(value);
  return n>=1&&n<=12 ? `Week ${n} — ${weekNames[n-1]}` : value;
}
export default function FormationThemeGroups({weeks,renderWeek}:{weeks:string[];renderWeek:(week:string)=>ReactNode}) {
  const [open,setOpen]=useState<Record<string,boolean>>({});
  const groups=themes.map(t=>({...t,weeks:weeks.filter(w=>weekNumber(w)>=t.first&&weekNumber(w)<=t.last).sort((a,b)=>weekNumber(a)-weekNumber(b))}));
  // Never hide unexpected published categories, even if they do not match the 12-week plan.
  const other=weeks.filter(w=>!groups.some(g=>g.weeks.includes(w)));
  const visible=groups.filter(g=>g.weeks.length>0);
  return <div className="space-y-3" aria-label="Tactical themes">
    {visible.map(g=><section key={g.name} className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <button type="button" className="flex w-full items-center gap-3 px-4 py-4 text-left text-[#0d2140] hover:bg-slate-50 focus-visible:outline focus-visible:outline-2" aria-expanded={!!open[g.name]} aria-controls={`formation-theme-${g.first}`} onClick={()=>setOpen(old=>({...old,[g.name]:!old[g.name]}))}>
        <span aria-hidden="true" className="text-sm">{open[g.name]?"▼":"▶"}</span>
        <span className="min-w-0"><span className="block text-lg font-bold">{g.name}</span><span className="mt-1 block text-sm font-normal text-slate-600">{g.first===g.last?`Week ${g.first}`:`Weeks ${g.first}–${g.last}`}</span></span>
      </button>
      <div id={`formation-theme-${g.first}`} hidden={!open[g.name]}>
        {open[g.name]&&<div className="space-y-3 border-t border-slate-200 bg-slate-50 p-3 sm:p-4">{g.weeks.map(renderWeek)}</div>}
      </div>
    </section>)}
    {other.length>0&&<section aria-label="Additional published weeks" className="space-y-3">{other.map(renderWeek)}</section>}
  </div>;
}
