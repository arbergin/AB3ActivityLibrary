"use client";
import {useEffect,useId,useRef,useState, type ReactNode} from "react";
import AddToSessionButton from "@/components/AddToSessionButton";
import ActivityDetailsMarkdown from "@/components/ActivityDetailsMarkdown";
import {getCompetencyActivities} from "@/lib/curriculumDatabase";
import type {Activity} from "@/types/activity";
import Link from "next/link";
import {canManageActivity} from "@/lib/activityPermissions";
import type {UserProfile} from "@/lib/userProfile";
import {duplicateSupabaseActivity} from "@/lib/supabaseActivities";
import {useRouter} from "next/navigation";
import { CreatorStateActivityPreview } from "@/components/ActivityViewClient";

export default function CurriculumActivities({ competency, competencyId }: {competency: string; competencyId: string}) {
  const [records,setRecords]=useState<Activity[]>([]);
  const [error,setError]=useState(false);
  const [loading,setLoading]=useState(true);
  useEffect(()=>{let active=true;setRecords([]);setError(false);setLoading(true);getCompetencyActivities(competencyId).then(rows=>{if(active)setRecords(rows)}).catch(()=>{if(active)setError(true)}).finally(()=>{if(active)setLoading(false)});return()=>{active=false};},[competencyId]);
  return <div className="min-w-0 space-y-4 bg-slate-50 p-3 sm:p-4" data-curriculum-expanded={competencyId}>
    <CurriculumActivityCards competency={competency} records={records} loading={loading} error={error}/>
  </div>;
}

// Opt-in layout for formation training cards. Measure the diagram, not the
// entire left column, so the legend does not extend the collapsed text budget.
function FormationActivityLayout({diagram,legend,details}:{diagram:ReactNode;legend:ReactNode;details?:string|null}) {
  const diagramRef=useRef<HTMLDivElement>(null);
  const textRef=useRef<HTMLDivElement>(null);
  const [expanded,setExpanded]=useState(false);
  const [height,setHeight]=useState<number|null>(null);
  const [overflow,setOverflow]=useState(false);
  const detailsId=useId();
  useEffect(()=>{
    const diagramNode=diagramRef.current, textNode=textRef.current;
    if(!diagramNode||!textNode)return;
    const measure=()=>{
      const h=Math.ceil(diagramNode.getBoundingClientRect().height);
      // A missing or still-loading image should not clip the description.
      const limit=h>=100?h:null;
      setHeight(limit);
      setOverflow(limit!==null && textNode.getBoundingClientRect().height>limit+1);
    };
    measure();
    const observer=new ResizeObserver(measure);
    observer.observe(diagramNode);observer.observe(textNode);
    return()=>observer.disconnect();
  },[details]);
  const clipped=!expanded&&overflow&&height!==null;
  return <div className="ab3-pdf-activity-grid grid min-w-0 items-start gap-4 md:grid-cols-[minmax(0,45fr)_minmax(0,55fr)] print:grid-cols-[minmax(0,260px)_minmax(0,1fr)]">
    <div className="min-w-0 ab3-pdf-diagram">
      <div ref={diagramRef} className="w-full print:mx-auto print:max-w-[260px]">{diagram}</div>
      {legend}
    </div>
    <div className="min-w-0 text-sm leading-relaxed text-slate-700 ab3-pdf-instructions">
      <div id={detailsId} className={`relative ${clipped?"overflow-hidden":""} print:!max-h-none print:!overflow-visible`} style={clipped?{maxHeight:height}:undefined}>
        <div ref={textRef}><ActivityDetailsMarkdown value={details}/></div>
        {clipped&&<div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-white to-transparent print:hidden"/>}
      </div>
      {overflow&&<button type="button" aria-expanded={expanded} aria-controls={detailsId} onClick={()=>setExpanded(v=>!v)} className="mt-2 inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-[#0d2140] hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 print:hidden">{expanded?"See Less":"See More"}<span aria-hidden="true">{expanded?"▴":"▾"}</span></button>}
    </div>
  </div>;
}

export function CurriculumActivityCards({competency,records,loading=false,error=false,print=false,showIntro=true,numbered=true,profile,formationLayout=false}:{competency:string;records:Activity[];loading?:boolean;error?:boolean;print?:boolean;showIntro?:boolean;numbered?:boolean;profile?:UserProfile|null;formationLayout?:boolean}) {
  const router=useRouter();const [copying,setCopying]=useState<string|null>(null);const [copyError,setCopyError]=useState("");
  async function copy(record:Activity){if(copying)return;setCopying(record.id);setCopyError("");try{const copy=await duplicateSupabaseActivity(record.id,{privateCopy:true});router.push(`/activity/${copy.id}/edit`);}catch{setCopyError("Unable to create a copy. Open the activity to review available actions.");}finally{setCopying(null);}}
  return <div className="min-w-0 space-y-4 ab3-pdf-activities">
    {showIntro && <div><h3 className="text-lg font-bold text-[#0d2140]">Activities to Teach {competency.replace(/\b\w/g, c => c.toUpperCase())}</h3><p className="text-sm text-slate-600">Choose the setup that best fits your players. Activities vary in organization, player roles and pressure. Arrows, where shown, indicate possible options, not prescribed solutions.</p></div>}
    {loading && <p role="status" className="text-sm text-slate-500">Checking Activity Library…</p>}
    {error && <p role="alert" className="text-sm text-amber-800">Could not check database activities. Refresh to retry.</p>}
    {!loading && !error && !records.length && <p>No published activities yet.</p>}
    {records.map((record,i)=>{return <article key={record.id} className="min-w-0 rounded-lg border border-slate-200 bg-white p-4 ab3-pdf-activity">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <h4 className="min-w-0 flex-1 basis-[220px] text-lg font-bold text-[#0d2140]">{numbered ? `${i+1}. ` : ""}{record.activityName}</h4>
        {!print && <div className="flex min-w-0 max-w-full flex-col items-start gap-1 sm:ml-auto sm:items-end">
          <div className="flex max-w-full flex-wrap items-center gap-2 sm:justify-end">
            <Link href={`/activity/${record.id}`} className="inline-flex h-9 shrink-0 items-center justify-center whitespace-nowrap rounded-lg border border-[#0d2140] bg-white px-3 text-sm font-semibold text-[#0d2140] hover:bg-slate-50">Open</Link>
            <AddToSessionButton activityId={record.id} compact/>
            {record.isCurriculumActivity || profile===undefined ? <Link href={`/create/curriculum/${record.id}`} className="inline-flex h-9 shrink-0 items-center justify-center whitespace-nowrap rounded-lg border border-[#0d2140] bg-[#0d2140] px-3 text-sm font-semibold text-white hover:bg-[#19365c]">Edit/Save Activity</Link> : canManageActivity(record,profile) ? <Link href={`/activity/${record.id}/edit`} className="inline-flex h-9 items-center rounded-lg bg-[#0d2140] px-3 text-sm font-semibold text-white">Edit Activity</Link> : <button type="button" disabled={!!copying} onClick={()=>void copy(record)} className="inline-flex h-9 items-center rounded-lg bg-[#0d2140] px-3 text-sm font-semibold text-white disabled:opacity-50">{copying===record.id?"Copying…":"Create Editable Copy"}</button>}
          </div>
          {(record.isCurriculumActivity||profile===undefined)&&<p className="text-xs text-slate-500 sm:text-right">Opens a new editable copy. Nothing is saved until you save it.</p>}{profile!==undefined&&!record.isCurriculumActivity&&!canManageActivity(record,profile)&&<p className="text-xs text-slate-500 sm:text-right">Creates a private copy to edit; the original is unchanged.</p>}{copyError&&<p role="alert" className="text-xs text-red-700">{copyError}</p>}
        </div>}
      </div>
      {formationLayout&&!print ? <FormationActivityLayout diagram={record.creatorState?<CreatorStateActivityPreview activity={record} compact/>:record.previewDataUrl?<img src={record.previewDataUrl} alt={record.activityName} className="h-auto w-full rounded object-contain"/>:<p className="text-sm text-slate-500">No diagram available.</p>} legend={<>{(record.isCurriculumActivity||profile===undefined)&&<p className="mt-2 text-xs text-slate-600">{record.curriculumTemplateKey?.startsWith("coaching-positional-play/") ? "Blue and black: teams · Green: neutral/third team · Pale markers: alternate positions · Yellow arrows/lines: actions or zones" : record.curriculumTemplateKey?.startsWith("coaching-transitions/") ? "Blue = source black · Red = source red · Yellow = source orange (neutral or waiting team) · Teal = goalkeeper markers · Light blue = source blue team · Yellow lines = zones or actions" : "Blue: team 1 · Red: team 2 · Yellow players: neutral (where used) · Yellow lines: zones or possible actions"}</p>}<p className="mt-1 text-sm font-semibold text-slate-700">{record.numberOfPlayers ? `${record.numberOfPlayers} players per field` : "Player count not specified"}</p></>} details={record.activityDetails}/> : (
      <div className="ab3-pdf-activity-grid grid min-w-0 gap-4 md:grid-cols-[minmax(0,260px)_minmax(0,1fr)]">
        <div className="min-w-0 ab3-pdf-diagram"><div className="mx-auto max-w-[260px]">{record.creatorState?<CreatorStateActivityPreview activity={record} compact/>:record.previewDataUrl?<img src={record.previewDataUrl} alt={record.activityName} className="h-auto w-full rounded object-contain"/>:<p className="text-sm text-slate-500">No diagram available.</p>}</div>{(record.isCurriculumActivity||profile===undefined)&&<p className="mt-2 text-xs text-slate-600">{record.curriculumTemplateKey?.startsWith("coaching-positional-play/") ? "Blue and black: teams · Green: neutral/third team · Pale markers: alternate positions · Yellow arrows/lines: actions or zones" : record.curriculumTemplateKey?.startsWith("coaching-transitions/") ? "Blue = source black · Red = source red · Yellow = source orange (neutral or waiting team) · Teal = goalkeeper markers · Light blue = source blue team · Yellow lines = zones or actions" : "Blue: team 1 · Red: team 2 · Yellow players: neutral (where used) · Yellow lines: zones or possible actions"}</p>}<p className="mt-1 text-sm font-semibold text-slate-700">{record.numberOfPlayers ? `${record.numberOfPlayers} players per field` : "Player count not specified"}</p></div>
        <div className="min-w-0 space-y-3 text-sm leading-relaxed text-slate-700 ab3-pdf-instructions">
          <ActivityDetailsMarkdown value={record.activityDetails}/>
        </div>
      </div>
      )}
    </article>})}
  </div>;
}
