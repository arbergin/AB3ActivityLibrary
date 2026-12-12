"use client";
import {useEffect,useState} from 'react';
import FormationThemeGroups, {formatFormationWeek} from "./FormationThemeGroups";
import Link from 'next/link';
import CurriculumActivities from './CurriculumActivities';
import CurriculumPdfExport from './CurriculumPdfExport';
import {splitCategoryGuidance} from '@/lib/curriculumLayout';
import {getPublishedCurricula,getCurriculumCompetencyIndex,type PublishedCurriculum,type CurriculumCompetency} from '@/lib/curriculumDatabase';

export default function CategoryOnlyCurriculumClient({slug}:{slug:string}) {
 const [catalog,setCatalog]=useState<PublishedCurriculum|null>(null);
 const [categories,setCategories]=useState<CurriculumCompetency[]>([]);
 const [expanded,setExpanded]=useState<Record<string,boolean>>({});
 const [expandedWeeks,setExpandedWeeks]=useState<Record<string,boolean>>({});
 const [message,setMessage]=useState('Loading curriculum…');
 useEffect(()=>{
  let active=true;setCatalog(null);setCategories([]);setExpanded({});setExpandedWeeks({});setMessage('Loading curriculum…');
  Promise.all([getPublishedCurricula(),getCurriculumCompetencyIndex(slug)]).then(([catalogs,rows])=>{
   if(!active)return;
   const match=catalogs.find(c=>c.slug===slug);
   if(!match){setMessage('Curriculum not available.');return;}
   setCatalog(match);setCategories(rows);setMessage('');
  }).catch(()=>{if(active)setMessage('Unable to load curriculum. Refresh to retry.');});
  return()=>{active=false;};
 },[slug]);
 const areas=Array.from(new Set(categories.map(c=>c.competency_area)));
 const isFormation=slug==="mastering-4-2-3-1";
 const weeks=[...areas].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
 const renderCategory=(c:CurriculumCompetency,nested=false)=><section key={c.id} className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
     <button type="button" className="flex w-full items-center gap-2 px-4 py-4 text-left text-base font-semibold text-[#0d2140] hover:bg-slate-50 focus-visible:outline focus-visible:outline-2" aria-expanded={!!expanded[c.id]} aria-controls={`category-${c.id}`} onClick={()=>setExpanded(old=>({...old,[c.id]:!old[c.id]}))}>
      <span aria-hidden="true" className="text-sm">{expanded[c.id]?'▼':'▶'}</span><span>{nested?c.competency_name.replace(/^Week\s+\d+\s*[·:–—-]\s*/i,""):c.competency_name}</span>
     </button>
     <div id={`category-${c.id}`} hidden={!expanded[c.id]}>{expanded[c.id]&&<><CategoryGuidance text={c.milestone}/><CurriculumActivities competency={c.competency_name} competencyId={c.id}/></>}</div>
    </section>;
 return <div className="min-w-0 space-y-4">
  <Link href="/curriculum" className="text-sm font-semibold text-[#0d2140] hover:underline">← Back to Curricula</Link>
  {message&&<p role="status">{message}</p>}
  {catalog&&<>
   <header className="rounded-xl bg-[#0d2140] p-5 text-white sm:p-6">
    <div className="flex flex-wrap items-start justify-between gap-3">
     <div className="min-w-0 flex-1"><h1 className="text-3xl font-bold">{catalog.name}</h1><p className="mt-2 text-sm text-slate-200">{catalog.description}</p></div>
     <CurriculumPdfExport slug={slug} name={catalog.name} description={catalog.description} age="Not Applicable" level="Not Applicable" area={areas[0]||''} areas={areas} categoryOnly ready={areas.length>0&&!message} matrixFor={(_area,rows)=>({headers:['Category'],rows:rows.map(c=>[c.competency_name])})}/>
    </div>
   </header>
   <div className="space-y-3">
    {!categories.length&&<p>No categories have been published yet.</p>}
    {isFormation?<FormationThemeGroups key={slug} weeks={weeks} renderWeek={w=><section key={w} className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
     <button type="button" className="flex w-full items-center gap-2 px-4 py-4 text-left text-lg font-bold text-[#0d2140] hover:bg-slate-50 focus-visible:outline focus-visible:outline-2" aria-expanded={!!expandedWeeks[w]} aria-controls={`week-${w}`} onClick={()=>setExpandedWeeks(old=>({...old,[w]:!old[w]}))}>
      <span aria-hidden="true" className="text-sm">{expandedWeeks[w]?'▼':'▶'}</span><span>{formatFormationWeek(w)}</span>
     </button>
     <div id={`week-${w}`} hidden={!expandedWeeks[w]}>{expandedWeeks[w]&&<div className="space-y-3 border-t border-slate-200 bg-slate-50 p-3 sm:p-4">{categories.filter(c=>c.competency_area===w).sort((a,b)=>a.sort_order-b.sort_order||a.competency_name.localeCompare(b.competency_name,undefined,{numeric:true})).map(c=>renderCategory(c,true))}</div>}</div>
    </section>}/>:categories.map(c=>renderCategory(c))}
   </div>
  </>}
 </div>;
}

function CategoryGuidance({text}:{text:string}){
 const guidance=splitCategoryGuidance(text);if(!guidance)return null;
 return <details className="m-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 sm:m-4"><summary className="cursor-pointer font-semibold text-[#0d2140]">{guidance.heading}</summary><p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-700">{guidance.body}</p></details>;
}
