"use client";
import {useEffect,useState} from 'react';
import Link from 'next/link';
import CurriculumActivities from './CurriculumActivities';
import CurriculumPdfExport from './CurriculumPdfExport';
import CategoryOnlyCurriculumClient from './CategoryOnlyCurriculumClient';
import FormationCurriculumClient from './FormationCurriculumClient';
import {isCategoryOnlyCurriculum} from '@/lib/curriculumLayout';
import {getPublishedCurricula,getCurriculumCompetencyIndex,getCurriculumCompetencies,type PublishedCurriculum,type CurriculumCompetency} from '@/lib/curriculumDatabase';
export default function GenericCurriculumClient({slug}:{slug:string}){
 if(slug === "mastering-4-2-3-1") return <FormationCurriculumClient key={slug} slug={slug}/>;
 return <GenericCurriculumLayout key={slug} slug={slug}/>;
}
function GenericCurriculumLayout({slug}:{slug:string}){
 const knownFlat=isCategoryOnlyCurriculum(slug);
 const [flat,setFlat]=useState<boolean|null>(knownFlat?true:null);
 const [failed,setFailed]=useState(false);
 useEffect(()=>{if(knownFlat)return;let active=true;getCurriculumCompetencyIndex(slug).then(rows=>{if(active)setFlat(isCategoryOnlyCurriculum(slug,rows));}).catch(()=>{if(active)setFailed(true);});return()=>{active=false};},[slug,knownFlat]);
 if(failed)return <p role="alert">Unable to load curriculum. Refresh to retry.</p>;
 if(flat===null)return <p role="status">Loading curriculum…</p>;
 return flat?<CategoryOnlyCurriculumClient slug={slug}/>:<TabbedCurriculumClient slug={slug}/>;
}
function TabbedCurriculumClient({slug}:{slug:string}){
 const [catalog,setCatalog]=useState<PublishedCurriculum|null>(null),[links,setLinks]=useState<CurriculumCompetency[]>([]),[message,setMessage]=useState('Loading curriculum…');
 const [age,setAge]=useState(''),[level,setLevel]=useState(''),[area,setArea]=useState(''),[rows,setRows]=useState<CurriculumCompetency[]>([]),[open,setOpen]=useState('');
 useEffect(()=>{let active=true;Promise.all([getPublishedCurricula(),getCurriculumCompetencyIndex(slug)]).then(([cs,ls])=>{if(!active)return;const c=cs.find(x=>x.slug===slug);const matches=ls;setCatalog(c||null);setLinks(matches);setAge('');setLevel('');setArea('');setMessage(c?'':'Curriculum not available.');}).catch(()=>{if(active)setMessage('Unable to load curriculum.');});return()=>{active=false};},[slug]);
 const ages=Array.from(new Set(links.map(x=>x.age_group))),selectedAge=ages.includes(age)?age:ages[0]||'';
 const levels=Array.from(new Set(links.filter(x=>x.age_group===selectedAge).map(x=>x.proficiency_level))),selectedLevel=levels.includes(level)?level:levels[0]||'';
 const areas=Array.from(new Set(links.filter(x=>x.age_group===selectedAge&&x.proficiency_level===selectedLevel).map(x=>x.competency_area))),selectedArea=areas.includes(area)?area:areas[0]||'';
 useEffect(()=>{let active=true;setRows([]);setOpen('');if(selectedAge&&selectedLevel&&selectedArea)getCurriculumCompetencies(slug,selectedAge,selectedLevel,selectedArea).then(r=>{if(active){setRows(r);setMessage('');}}).catch(()=>{if(active)setMessage('Unable to load competencies.');});return()=>{active=false};},[slug,selectedAge,selectedLevel,selectedArea]);
 return <div className="space-y-4"><Link href="/curriculum" className="underline">← Back to Curricula</Link>{message&&<p role="status">{message}</p>}{catalog&&<><div className="flex flex-wrap items-start justify-between gap-3"><h1 className="text-3xl font-bold">{catalog.name}</h1><CurriculumPdfExport slug={slug} name={catalog.name} description={catalog.description} age={selectedAge} level={selectedLevel} area={selectedArea} areas={areas} ready={!!selectedAge&&!!selectedLevel&&!!selectedArea&&!message} matrixFor={(_area,cs)=>({headers:["Competency","Domain","Age milestone","Proficiency evidence"],rows:cs.map(c=>[c.competency_name,c.domain,c.milestone,c.proficiency_evidence])})}/></div><p>{catalog.description}</p><div className="flex flex-wrap gap-4">{[{label:'Age',items:ages,value:selectedAge,set:setAge},{label:'Proficiency',items:levels,value:selectedLevel,set:setLevel},{label:'Area',items:areas,value:selectedArea,set:setArea}].map(x=><label key={x.label}>{x.label} <select className="rounded border p-2" value={x.value} onChange={e=>x.set(e.target.value)}>{x.items.map(v=><option key={v}>{v}</option>)}</select></label>)}</div>{!links.length&&<p>No competency records yet.</p>}{rows.map(c=><section key={c.id} className="rounded bg-white p-4"><button className="font-bold" aria-expanded={open===c.id} onClick={()=>setOpen(open===c.id?'':c.id)}>{open===c.id?'▼':'▶'} {c.competency_name}</button><p>{c.milestone}</p><p>{c.proficiency_evidence}</p>{open===c.id&&<CurriculumActivities competency={c.competency_name} competencyId={c.id}/>}</section>)}</>}</div>;
}
