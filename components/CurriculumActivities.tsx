import Link from "next/link";
import { activityDetailSections, type CurriculumActivity } from "@/lib/curriculumActivities";

function Diagram({ activity }: {activity: CurriculumActivity}) {
  return <svg role="img" aria-label={`${activity.name} pitch diagram. Blue attackers, red defenders, yellow neutral or possible movement arrows.`} viewBox="0 0 300 400" className="w-full rounded-lg bg-[#347746]">
    <rect width="300" height="400" rx="8" fill="#347746"/>
    {Array.from({length:8},(_,i)=><rect key={i} x="0" y={i*50} width="300" height="50" fill={i%2===0?"#ffffff":"#000000"} opacity=".035"/>)}
    {activity.lines.map(l=>{const end=l.points[l.points.length-1];const prev=l.points[l.points.length-2]; const angle=Math.atan2((end.y-prev.y)*400,(end.x-prev.x)*300)*180/Math.PI;return <g key={l.id}><polyline points={l.points.map(p=>`${p.x*300},${p.y*400}`).join(" ")} fill="none" stroke={String(l.color)} strokeWidth={l.arrow?2.5:1.5} strokeDasharray={l.dashed?"6 5":undefined}/>{l.arrow&&<path d="M-9 -5 L0 0 L-9 5" fill="none" stroke={String(l.color)} strokeWidth="2.5" transform={`translate(${end.x*300} ${end.y*400}) rotate(${angle})`}/>}</g>})}
    {activity.objects.map(o=><g key={o.id} transform={`translate(${o.x*300} ${o.y*400}) rotate(${o.rotation})`}>
      {o.type==="miniGoal"?<image href="/activity-assets/mini_goal.png" x="-19" y="-12" width="38" height="24"/>:o.type==="cone"?<path d="M0 -5 L5 4 H-5 Z" fill="#f97316" stroke="white" strokeWidth=".6"/>:o.type==="ball"?<circle r="4.5" fill="white" stroke="#1e293b" strokeWidth="1.2"/>:<circle r="9" fill={o.fillColor} stroke="white" strokeWidth="1.3"/>}
    </g>)}
  </svg>;
}
export default function CurriculumActivities({ activities }: {activities: CurriculumActivity[]}) {
  return <div className="min-w-0 space-y-4 bg-slate-50 p-3 sm:p-4">
    <div><h3 className="text-lg font-bold text-[#0d2140]">Activities to Teach Numerical Advantages</h3><p className="text-sm text-slate-600">Progress from 2v1 to 3v2 and apply the same decisions in a small-sided game. Arrows show possible options, not prescribed solutions.</p></div>
    {activities.map((a,i)=><article key={a.id} className="min-w-0 rounded-lg border border-slate-200 bg-white p-4">
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
        <h4 className="min-w-0 text-lg font-bold text-[#0d2140]">{i+1}. {a.name}</h4>
        <div className="flex min-w-0 flex-col items-start gap-1 sm:items-end">
          <Link href={`/create/curriculum/${a.id}`} className="inline-flex rounded-lg bg-[#0d2140] px-4 py-2 text-sm font-semibold text-white hover:bg-[#19365c]">Edit/Save Activity</Link>
          <p className="text-xs text-slate-500 sm:text-right">Opens a new editable copy. Nothing is saved until you save it.</p>
        </div>
      </div>
      <div className="grid min-w-0 gap-4 md:grid-cols-[minmax(0,260px)_minmax(0,1fr)]">
        <div className="min-w-0"><div className="mx-auto max-w-[260px]"><Diagram activity={a}/></div><p className="mt-2 text-xs text-slate-600">Blue: attackers · Red: defenders · Yellow: neutral (where used) / possible actions</p><p className="mt-1 text-sm font-semibold text-slate-700">{a.players} players per field</p></div>
        <div className="min-w-0 space-y-3 text-sm leading-relaxed text-slate-700">
          <section><h5 className="font-bold text-[#0d2140]">Objective</h5><p>{a.objective}</p></section>
          <section><h5 className="font-bold text-[#0d2140]">Organization and Setup</h5><p>{a.setup}</p></section>
          {activityDetailSections(a).map(s=><section key={s.title}><h5 className="font-bold text-[#0d2140]">{s.title}</h5><ul className="list-disc space-y-1 pl-5">{s.items.map((item,j)=><li key={j}>{item}</li>)}</ul></section>)}
        </div>
      </div>
    </article>)}
  </div>;
}
