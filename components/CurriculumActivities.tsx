"use client";
import {useEffect,useState} from "react";
import AddToSessionButton from "@/components/AddToSessionButton";
import ActivityDownloadButton from "@/components/ActivityDownloadButton";
import ActivityDetailsMarkdown from "@/components/ActivityDetailsMarkdown";
import {getCompetencyActivities} from "@/lib/curriculumDatabase";
import type {Activity} from "@/types/activity";
import Link from "next/link";
import { CreatorStateActivityPreview } from "@/components/ActivityViewClient";

export default function CurriculumActivities({ competency, competencyId }: {competency: string; competencyId: string}) {
  const [records,setRecords]=useState<Activity[]>([]);
  const [error,setError]=useState(false);
  const [loading,setLoading]=useState(true);
  useEffect(()=>{let active=true;setRecords([]);setError(false);setLoading(true);getCompetencyActivities(competencyId).then(rows=>{if(active)setRecords(rows)}).catch(()=>{if(active)setError(true)}).finally(()=>{if(active)setLoading(false)});return()=>{active=false};},[competencyId]);
  return <div className="min-w-0 space-y-4 bg-slate-50 p-3 sm:p-4">
    <div><h3 className="text-lg font-bold text-[#0d2140]">Activities to Teach {competency.replace(/\b\w/g, c => c.toUpperCase())}</h3><p className="text-sm text-slate-600">Choose the setup that best fits your players. Activities vary in organization, player roles and pressure. Arrows, where shown, indicate possible options, not prescribed solutions.</p></div>
    {loading && <p role="status" className="text-sm text-slate-500">Checking Activity Library…</p>}
    {error && <p role="alert" className="text-sm text-amber-800">Could not check database activities. Refresh to retry.</p>}
    {!loading && !error && !records.length && <p>No published activities yet.</p>}
    {records.map((record,i)=>{return <article key={record.id} className="min-w-0 rounded-lg border border-slate-200 bg-white p-4">
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
        <h4 className="min-w-0 text-lg font-bold text-[#0d2140]">{i+1}. {record.activityName}</h4>
        <div className="flex min-w-0 flex-col items-start gap-1 sm:items-end">
          <div className="flex flex-wrap gap-2"><Link href={`/activity/${record.id}`} className="text-sm underline self-center">Official Curriculum</Link><ActivityDownloadButton activity={record}/><AddToSessionButton activityId={record.id}/></div>
          <Link href={`/create/curriculum/${record.id}`} className="inline-flex rounded-lg bg-[#0d2140] px-4 py-2 text-sm font-semibold text-white hover:bg-[#19365c]">Edit/Save Activity</Link>
          <p className="text-xs text-slate-500 sm:text-right">Opens a new editable copy. Nothing is saved until you save it.</p>
        </div>
      </div>
      <div className="grid min-w-0 gap-4 md:grid-cols-[minmax(0,260px)_minmax(0,1fr)]">
        <div className="min-w-0"><div className="mx-auto max-w-[260px]"><CreatorStateActivityPreview activity={record} compact/></div><p className="mt-2 text-xs text-slate-600">Blue: team 1 · Red: team 2 · Yellow players: neutral (where used) · Yellow lines: zones or possible actions</p><p className="mt-1 text-sm font-semibold text-slate-700">{record.numberOfPlayers} players per field</p></div>
        <div className="min-w-0 space-y-3 text-sm leading-relaxed text-slate-700">
          <ActivityDetailsMarkdown value={record.activityDetails}/>
        </div>
      </div>
    </article>})}
  </div>;
}
