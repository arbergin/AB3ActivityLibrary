"use client";
import {useState, type ReactNode} from "react";
const themes = [
  {name:"Formation Foundations", numbers:[1]},
  {name:"Building Out & Midfield Progression", numbers:[3,5,9]},
  {name:"Attacking & Chance Creation", numbers:[7,10,11]},
  {name:"Defensive Organization & Pressing", numbers:[2,6,8]},
  {name:"Transition Play", numbers:[4]},
  {name:"Tactical Adaptability & Integration", numbers:[12]},
];
const weekNames = ["Formation Foundations", "Defensive Foundations", "Building from the Back", "Transitions", "Midfield Relationships", "Collective Pressing", "Wide Attacking Play", "Wide Defensive Play", "Midfield Progression", "Central Attacking Play", "Final-Third Attacking", "Tactical Integration"];
export const formationDescription = "12-week 11v11 team development program. 24 practices, 72 original activities. Designed for U13–U19; intermediate to advanced.";
function weekNumber(value:string):number {
  const match = /^Week\s+(\d+)\s*$/i.exec(value.trim());
  return match ? Number(match[1]) : 0;
}
export function formatFormationWeek(value:string):string {
  const n=weekNumber(value);
  return n>=1&&n<=12 ? `Week ${n} — ${weekNames[n-1]}` : value;
}
export default function FormationThemeGroups({weeks,renderWeek}:{weeks:string[];renderWeek:(week:string)=>ReactNode}) {
  const [view,setView]=useState<"weekly"|"themes">("weekly");
  const [open,setOpen]=useState<Record<string,boolean>>({});
  const sorted=[...weeks].sort((a,b)=> (weekNumber(a)||Infinity)-(weekNumber(b)||Infinity)||a.localeCompare(b,undefined,{numeric:true}));
  const groups=themes.map(t=>({...t,weeks:sorted.filter(w=>t.numbers.includes(weekNumber(w)))}));
  const other=sorted.filter(w=>!groups.some(g=>g.weeks.includes(w)));
  return <div className="space-y-3">
    <div role="group" aria-label="Curriculum view" className="flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-white p-2">
      {([['weekly','12-Week Training Plan'],['themes','Browse by Tactical Theme']] as const).map(([key,label])=><button key={key} type="button" aria-pressed={view===key} onClick={()=>setView(key)} className={`flex-1 rounded-lg px-4 py-3 text-sm font-semibold focus-visible:outline focus-visible:outline-2 ${view===key?'bg-[#0d2140] text-white':'bg-white text-[#0d2140] hover:bg-slate-50'}`}>{label}</button>)}
    </div>
    {view==='weekly'?<div className="space-y-3" aria-label="12-week training plan">{sorted.map(renderWeek)}</div>:<div className="space-y-3" aria-label="Tactical themes">
      {groups.filter(g=>g.weeks.length>0).map(g=><section key={g.name} className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <button type="button" className="flex w-full items-center gap-3 px-4 py-4 text-left text-[#0d2140] hover:bg-slate-50 focus-visible:outline focus-visible:outline-2" aria-expanded={!!open[g.name]} aria-controls={`formation-theme-${g.numbers[0]}`} onClick={()=>setOpen(old=>({...old,[g.name]:!old[g.name]}))}>
          <span aria-hidden="true" className="text-sm">{open[g.name]?"▼":"▶"}</span><span className="min-w-0"><span className="block text-lg font-bold">{g.name}</span><span className="mt-1 block text-sm font-normal text-slate-600">{g.weeks.length===1?'Week':'Weeks'} {g.weeks.map(weekNumber).join(', ')}</span></span>
        </button>
        <div id={`formation-theme-${g.numbers[0]}`} hidden={!open[g.name]}>{open[g.name]&&<div className="space-y-3 border-t border-slate-200 bg-slate-50 p-3 sm:p-4">{g.weeks.map(renderWeek)}</div>}</div>
      </section>)}
      {other.length>0&&<section aria-label="Additional published weeks" className="space-y-3">{other.map(renderWeek)}</section>}
    </div>}
  </div>;
}
