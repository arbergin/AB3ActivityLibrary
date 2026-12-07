"use client";
import {useEffect,useState} from "react";
import AddToSessionButton from "@/components/AddToSessionButton";
import ActivityDownloadButton from "@/components/ActivityDownloadButton";
import ActivityDetailsMarkdown from "@/components/ActivityDetailsMarkdown";
import {getPublishedCurriculumActivities,getCompetencyActivities,developmentSlug} from "@/lib/curriculumDatabase";
import type {Activity} from "@/types/activity";
import Link from "next/link";
import { CreatorStateActivityPreview } from "@/components/ActivityViewClient";
import { activityDetailSections, createCurriculumDraft, type CurriculumActivity } from "@/lib/curriculumDraft";

function Diagram({ activity }: {activity: CurriculumActivity}) {
  const preview = createCurriculumDraft(activity, true);
  return <div role="img" aria-label={`${activity.name} pitch diagram. Blue team, red team, yellow neutral or possible movement arrows.`}>
    <CreatorStateActivityPreview activity={preview} compact />
  </div>;
}
export default function CurriculumActivities({ activities, competency, competencyId }: {activities: CurriculumActivity[]; competency: string; competencyId?: string}) {
  const [records,setRecords]=useState<Activity[]>([]);
  const [error,setError]=useState(false);
  const [loading,setLoading]=useState(true);
  const keys=activities.map(a=>a.id).join(",");
  useEffect(()=>{let active=true;setRecords([]);setError(false);setLoading(true);(competencyId ? getCompetencyActivities(competencyId) : getPublishedCurriculumActivities(keys.split(",").filter(Boolean))).then(rows=>{if(active)setRecords(rows)}).catch(()=>{if(active)setError(true)}).finally(()=>{if(active)setLoading(false)});return()=>{active=false};},[keys,competencyId]);
  return <div className="min-w-0 space-y-4 bg-slate-50 p-3 sm:p-4">
    <div><h3 className="text-lg font-bold text-[#0d2140]">Activities to Teach {competency.replace(/\b\w/g, c => c.toUpperCase())}</h3><p className="text-sm text-slate-600">Choose the setup that best fits your players. Activities vary in organization, player roles and pressure. Arrows, where shown, indicate possible options, not prescribed solutions.</p></div>
    {loading && <p role="status" className="text-sm text-slate-500">Checking Activity Library…</p>}
    {error && <p role="alert" className="text-sm text-amber-800">Could not check database activities. Refresh to retry.</p>}
    {!loading && !error && !records.length && !activities.length && <p>No published activities yet.</p>}
    {(records.length ? records.map(record=>({record,a:activities.find(a=>record.curriculumTemplateKey===`${developmentSlug}/${a.id}`)})) : activities.map(a=>({a,record:undefined as Activity|undefined}))).map(({a,record},i)=>{return <article key={record?.id||a?.id} className="min-w-0 rounded-lg border border-slate-200 bg-white p-4">
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
        <h4 className="min-w-0 text-lg font-bold text-[#0d2140]">{i+1}. {record?.activityName||a?.name}</h4>
        <div className="flex min-w-0 flex-col items-start gap-1 sm:items-end">
          {record && <div className="flex flex-wrap gap-2"><Link href={`/activity/${record.id}`} className="text-sm underline self-center">Official Curriculum</Link><ActivityDownloadButton activity={record}/><AddToSessionButton activityId={record.id}/></div>}
          <Link href={`/create/curriculum/${record?.id||a?.id}`} className="inline-flex rounded-lg bg-[#0d2140] px-4 py-2 text-sm font-semibold text-white hover:bg-[#19365c]">Edit/Save Activity</Link>
          <p className="text-xs text-slate-500 sm:text-right">Opens a new editable copy. Nothing is saved until you save it.</p>
        </div>
      </div>
      <div className="grid min-w-0 gap-4 md:grid-cols-[minmax(0,260px)_minmax(0,1fr)]">
        <div className="min-w-0"><div className="mx-auto max-w-[260px]">{record?<CreatorStateActivityPreview activity={record} compact/>:a && <Diagram activity={a}/>}</div><p className="mt-2 text-xs text-slate-600">Blue: team 1 · Red: team 2 · Yellow players: neutral (where used) · Yellow lines: zones or possible actions</p><p className="mt-1 text-sm font-semibold text-slate-700">{record?.numberOfPlayers??a?.players} players per field</p></div>
        <div className="min-w-0 space-y-3 text-sm leading-relaxed text-slate-700">
          {record?<ActivityDetailsMarkdown value={record.activityDetails}/>:a && <><section><h5 className="font-bold text-[#0d2140]">Objective</h5><p>{a.objective}</p></section>
          <section><h5 className="font-bold text-[#0d2140]">Organization and Setup</h5><p>{a.setup}</p></section>
          {activityDetailSections(a).map(s=><section key={s.title}><h5 className="font-bold text-[#0d2140]">{s.title}</h5><ul className="list-disc space-y-1 pl-5">{s.items.map((item,j)=><li key={j}>{item}</li>)}</ul></section>)}</>}
        </div>
      </div>
    </article>})}
  </div>;
}
