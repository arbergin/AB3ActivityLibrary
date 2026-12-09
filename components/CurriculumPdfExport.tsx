"use client";

import {trackAnalytics} from "@/lib/userAnalytics";

import { useEffect, useState, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { supabase } from '@/lib/supabaseClient';
import { getCurrentUserProfile } from '@/lib/userProfile';
import { getCurriculumCompetencies, getCompetencyActivities, type CurriculumCompetency } from '@/lib/curriculumDatabase';
import { CurriculumActivityCards } from './CurriculumActivities';
import {splitCategoryGuidance} from '@/lib/curriculumLayout';
import type { Activity } from '@/types/activity';

type Scope = 'current' | 'area' | 'age';
type Matrix = {headers:string[];rows:string[][]};
type Props = {slug:string; name:string; description:string; age:string; level:string; area:string; areas:string[]; matrixFor:(area:string,rows:CurriculumCompetency[])=>Matrix; context?:ReactNode; renderAreaReference?:(area:string)=>ReactNode; referenceSelector?:string; areaReferenceSelector?:string; ready?:boolean; categoryOnly?:boolean};
type Group = {area:string;matrix:Matrix;activities:{competency:CurriculumCompetency;records:Activity[]}[]};

async function authorize(){
  const {data:{session}}=await supabase.auth.getSession();
  if(!session) throw new Error('Please sign in again.');
  const response=await fetch('/api/admin/curriculum-export',{method:'POST',headers:{Authorization:`Bearer ${session.access_token}`},cache:'no-store'});
  if(!response.ok || !(await response.json()).authorized) throw new Error('Administrator access could not be verified.');
}

function captureReference(selector:string|undefined, expand:boolean){
  const source=selector?document.querySelector(selector):null;
  if(!source) return null;
  const copy=source.cloneNode(true) as HTMLElement;
  if(expand) copy.querySelectorAll('details').forEach(d=>d.open=true);
  return copy;
}

const printCss = `
html,body { margin:0!important; width:auto!important; max-width:none!important; overflow:visible!important; background:white!important; color:#0f172a!important; font-family:Arial,Helvetica,sans-serif; }
* { print-color-adjust:exact!important; -webkit-print-color-adjust:exact!important; }
#curriculum-pdf { box-sizing:border-box; width:100%; max-width:1120px; margin:0 auto; padding:20px; font-size:14px; }
#curriculum-pdf .pdf-title { background:#0d2140; color:white; border-radius:8px; padding:16px; margin-bottom:12px; }
#curriculum-pdf .pdf-title h1 { font-size:24px; font-weight:700; margin:0 0 6px; }
#curriculum-pdf .pdf-title p { margin:3px 0; }
#curriculum-pdf .pdf-area-title { font-size:18px; font-weight:700; color:#0d2140; margin:18px 0 8px; break-after:avoid; }
#curriculum-pdf table { display:table; border-collapse:collapse; width:100%; table-layout:auto; font-size:inherit; }
#curriculum-pdf thead { display:table-header-group; background:#0d2140; color:white; }
#curriculum-pdf th,#curriculum-pdf td { padding:8px 10px; border:1px solid #e2e8f0; text-align:left; vertical-align:top; overflow-wrap:anywhere; }
#curriculum-pdf tr { break-inside:avoid; }
#curriculum-pdf .ab3-reference-mobile { display:none!important; }
#curriculum-pdf .ab3-reference-desktop { display:block!important; overflow:visible!important; }
#curriculum-pdf .ab3-pdf-activities { margin:10px 0 16px; }
#curriculum-pdf .ab3-pdf-activity { margin-top:10px; padding:12px; break-inside:avoid; overflow:visible; }
#curriculum-pdf .ab3-pdf-activity-grid { display:grid!important; grid-template-columns:minmax(0, 28%) minmax(0, 1fr)!important; gap:14px!important; align-items:start; }
#curriculum-pdf .ab3-pdf-diagram { break-inside:avoid; }
#curriculum-pdf .ab3-pdf-diagram button { display:none!important; }
#curriculum-pdf .ab3-pdf-instructions { font-size:inherit; line-height:1.35; }
#curriculum-pdf .ab3-pdf-instructions > div > div { break-inside:avoid; }
#curriculum-pdf .ab3-pdf-instructions > div > div:has(>strong:only-child) { break-after:avoid; }
#curriculum-pdf h2,#curriculum-pdf h3,#curriculum-pdf h4,#curriculum-pdf summary { break-after:avoid; }
#curriculum-pdf details { overflow:visible; }
#curriculum-pdf details > summary { font-weight:700; }
#curriculum-pdf .pdf-reference button { display:none!important; }
#curriculum-pdf .pdf-reference { margin-top:14px; }
#pdf-toolbar { position:sticky; top:0; z-index:100; background:white; border-bottom:1px solid #cbd5e1; padding:12px 20px; display:flex; align-items:center; gap:12px; }
#pdf-toolbar button { background:#0d2140; color:white; padding:8px 14px; border-radius:6px; font-weight:600; }
@media print {
  #pdf-toolbar { display:none!important; }
  #curriculum-pdf { max-width:none!important; padding:0!important; font-size:10pt; }
  #curriculum-pdf .pdf-title h1 { font-size:18pt; }
  #curriculum-pdf .pdf-area-title { font-size:13pt; }
  #curriculum-pdf th,#curriculum-pdf td { padding:4px 8px; line-height:1.25; }
  #curriculum-pdf .ab3-pdf-activities > div:first-child { break-inside:avoid; break-after:avoid; }
  #curriculum-pdf .ab3-pdf-activity h4 { font-size:12pt; }
  #curriculum-pdf .ab3-pdf-activities h3 { font-size:12pt; }
  #curriculum-pdf .ab3-pdf-activities p { font-size:10pt; }
  #curriculum-pdf .ab3-pdf-diagram p { font-size:8pt; }
  #curriculum-pdf .ab3-pdf-activity { box-shadow:none!important; padding:9px; }
  #curriculum-pdf .ab3-pdf-instructions > div > div { margin-block:2px!important; }
  #curriculum-pdf .ab3-pdf-instructions > div > div.h-2 { height:4px!important; margin-block:0!important; }
  #curriculum-pdf .ab3-pdf-instructions > div > div.h-1 { height:3px!important; margin-block:0!important; }
  #curriculum-pdf .pdf-reference .shadow-sm { box-shadow:none!important; }
}
`;

function PrintContent({props,groups,matrix,activities,refs,scope}:{props:Props;groups:Group[];matrix:boolean;activities:boolean;refs:boolean;scope:Scope}){
  return <div id="curriculum-pdf">
    <header className="pdf-title"><div style={{display:"flex",alignItems:"center",gap:12}}><img src="/AB3Icon.png" alt="AB3" style={{width:40,height:40,objectFit:"contain"}}/><div><h1>{props.name}</h1>{!props.categoryOnly&&<p>{props.age} · {props.level}{scope!=='age'?` · ${props.area}`:''}</p>}<p>{props.description}</p></div></div></header>
    {props.context}
    {groups.map(group=><section key={group.area}>
      <h2 className="pdf-area-title">{props.categoryOnly?group.area:`${props.age} · ${props.level} · ${group.area}`}</h2>
      {matrix&&!props.categoryOnly&&<table><thead><tr>{group.matrix.headers.map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{group.matrix.rows.map((r,i)=><tr key={i}>{r.map((v,j)=><td key={j}>{v}</td>)}</tr>)}</tbody></table>}
      {activities&&group.activities.map(({competency,records})=>{const guidance=props.categoryOnly?splitCategoryGuidance(competency.milestone):null;return <div key={competency.id}>{guidance&&<section className="my-3"><h3 className="font-semibold">{guidance.heading}</h3><p className="whitespace-pre-line">{guidance.body}</p></section>}<CurriculumActivityCards competency={competency.competency_name} records={records} print/></div>;})}
      {refs&&scope!=='current'&&props.renderAreaReference&&<div className="pdf-reference">{props.renderAreaReference(group.area)}</div>}
    </section>)}
    <div id="pdf-extra-references" className="pdf-reference"/>
  </div>;
}

export default function CurriculumPdfExport(props:Props){
  const [admin,setAdmin]=useState(false),[open,setOpen]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const [scope,setScope]=useState<Scope>('current'),[paper,setPaper]=useState('letter'),[orientation,setOrientation]=useState('landscape');
  const [matrix,setMatrix]=useState(true),[activities,setActivities]=useState(true),[refs,setRefs]=useState(true);
  useEffect(()=>{let active=true;const check=()=>getCurrentUserProfile().then(p=>{if(active)setAdmin(p?.role==='admin'&&!p.must_change_password)}).catch(()=>{if(active)setAdmin(false)});void check();const {data:{subscription}}=supabase.auth.onAuthStateChange(()=>{setAdmin(false);window.setTimeout(()=>{if(active)void check()},0)});return()=>{active=false;subscription.unsubscribe()}},[]);
  async function exportPdf(){
    if(busy||!admin||props.ready===false)return;
    if((!matrix||props.categoryOnly)&&!activities&&!(refs&&(props.referenceSelector||props.renderAreaReference))){setError('Select at least one section to include.');return;}
    // Open synchronously from the click to avoid popup blocking, but put no data in it until authorized.
    const popup=window.open('','_blank');
    if(!popup){setError('Allow pop-ups for AB3 Activity Library and try again.');return;}
    setBusy(true);setError('');
    const doc=popup.document;
    doc.title='Preparing Curriculum PDF';doc.body.textContent='Preparing Curriculum PDF…';
    let root:Root|undefined;
    try{
      const expanded=new Set(Array.from(document.querySelectorAll<HTMLElement>('[data-curriculum-expanded]')).map(el=>el.dataset.curriculumExpanded));
      const currentReference=refs&&scope==='current'?captureReference(props.areaReferenceSelector,false):null;
      const developmentReference=refs?captureReference(props.referenceSelector,scope!=='current'):null;
      await authorize();
      const groups:Group[]=[];
      for(const area of (props.categoryOnly||scope==='age')?props.areas:[props.area]){
        if(popup.closed)throw new Error('PDF preview was closed.');
        const rows=await getCurriculumCompetencies(props.slug,props.age,props.level,area);
        const selected=activities?rows.filter(c=>scope!=='current'||expanded.has(c.id)):[];
        if(props.categoryOnly&&scope==='current'&&!selected.length)continue;
        const records:Group['activities']=[];
        // Small batches avoid issuing hundreds of simultaneous requests.
        for(let i=0;i<selected.length;i+=4){
          if(popup.closed)throw new Error('PDF preview was closed.');
          const batch=await Promise.all(selected.slice(i,i+4).map(async competency=>({competency,records:await getCompetencyActivities(competency.id)})));
          records.push(...batch);
        }
        groups.push({area,matrix:props.matrixFor(area,rows),activities:records});
      }
      if(activities&&(!matrix||props.categoryOnly)&&!(refs&&(props.referenceSelector||props.renderAreaReference))&&!groups.some(g=>g.activities.some(a=>a.records.length)))throw new Error('No activities to export. Expand a competency or select all activities in the area.');
      await authorize();
      if(popup.closed)throw new Error('PDF preview was closed.');
      doc.title=props.categoryOnly?props.name:`${props.name} - ${props.age} - ${props.level}${scope==='age'?'':` - ${props.area}`}`;
      doc.documentElement.lang='en';doc.documentElement.className=document.documentElement.className;
      const styleLoads:Promise<void>[]=[];
      document.querySelectorAll('link[rel="stylesheet"],style').forEach(node=>{
        const copy=doc.importNode(node,true);
        if(copy.nodeName==='LINK'){const link=copy as HTMLLinkElement;link.href=(node as HTMLLinkElement).href;styleLoads.push(new Promise<void>((resolve,reject)=>{link.onload=()=>resolve();link.onerror=()=>reject(new Error('Could not load website styles.'));}));}
        doc.head.append(copy);
      });
      const css=doc.createElement('style');css.textContent=`@page { size:${paper} ${orientation}; margin:0.45in; @bottom-left { content:'AB3 Activity Library'; font-size:9pt; color:#64748b; } @bottom-right { content:'Page ' counter(page) ' of ' counter(pages); font-size:9pt; color:#64748b; } }`+printCss;doc.head.append(css);
      doc.body.replaceChildren();
      const toolbar=doc.createElement('div');toolbar.id='pdf-toolbar';
      const save=doc.createElement('button');save.textContent='Print / Save as PDF';save.disabled=true;
      const note=doc.createElement('span');note.textContent='Preparing diagrams and styles…';toolbar.append(save,note);doc.body.append(toolbar);
      const mount=doc.createElement('div');doc.body.append(mount);root=createRoot(mount);
      flushSync(()=>root!.render(<PrintContent props={props} groups={groups} matrix={matrix} activities={activities} refs={refs} scope={scope}/>));
      const extra=doc.getElementById('pdf-extra-references');
      if(currentReference)extra?.append(doc.importNode(currentReference,true));
      if(developmentReference)extra?.append(doc.importNode(developmentReference,true));
      // Resolve relative image URLs against the original website; await all visible assets.
      await Promise.race([Promise.all(styleLoads),new Promise<never>((_,reject)=>setTimeout(()=>reject(new Error('Website styles timed out.')),20000))]);
      // The popup inherits the opener's base URL. Use absolute image URLs without
      // a <base> tag, which could redirect SVG fragment references to the opener.
      const images=Array.from(doc.images);
      for(const image of images){const src=image.getAttribute('src');if(src)image.src=new URL(src,window.location.href).href;image.loading='eager';}
      await Promise.race([Promise.all([doc.fonts.ready,...images.map(image=>image.decode())]),new Promise<never>((_,reject)=>setTimeout(()=>reject(new Error('Preview images or fonts timed out.')),30000))]);
      if(popup.closed)throw new Error('PDF preview was closed.');
      save.disabled=false;note.textContent='Choose Save as PDF in the print dialog. Enable background graphics if your browser requires it.';
      save.onclick=async()=>{save.disabled=true;try{await authorize();popup.focus();trackAnalytics("download",{format:"curriculum-pdf"});popup.print();}catch{note.textContent='Administrator access could not be verified. Reopen the export.';}finally{save.disabled=false;}};
      const renderedRoot=root;popup.addEventListener('pagehide',()=>{renderedRoot?.unmount()},{once:true});
      setOpen(false);
    }catch(e){root?.unmount();if(!popup.closed)popup.close();setError(e instanceof Error?e.message:'Could not prepare Curriculum PDF.');}
    finally{setBusy(false);}
  }
  if(!admin)return null;
  return <div className="relative text-slate-900">
    <button type="button" disabled={props.ready===false||busy} onClick={()=>{setOpen(v=>!v);setError('')}} aria-expanded={open} className="rounded-lg border border-white bg-white px-4 py-2 text-sm font-semibold text-[#0d2140] shadow-sm disabled:opacity-50">Download PDF ▾</button>
    {open&&<div className="fixed inset-x-4 top-24 z-40 mt-2 max-h-[calc(100dvh-8rem)] overflow-y-auto sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:w-[340px] sm:max-h-[75vh] space-y-3 rounded-xl border border-slate-200 bg-white p-4 text-sm shadow-lg" role="group" aria-label="Curriculum PDF options">
      <h3 className="font-bold">Download Curriculum PDF</h3>
      <label className="block">Export scope<select disabled={busy} className="mt-1 w-full rounded border border-slate-300 p-2" value={scope} onChange={e=>setScope(e.target.value as Scope)}><option value="current">Current view (expanded activities)</option>{!props.categoryOnly&&<option value="area">Selected competency area — all activities</option>}<option value="age">{props.categoryOnly?"All categories — all activities":"Selected age and proficiency — all areas"}</option></select></label>
      <fieldset disabled={busy} className="space-y-1"><legend className="font-semibold">Include</legend>{!props.categoryOnly&&<label className="block"><input type="checkbox" checked={matrix} onChange={e=>setMatrix(e.target.checked)}/> Competency matrix</label>}<label className="block"><input type="checkbox" checked={activities} onChange={e=>setActivities(e.target.checked)}/> Activity diagrams and instructions</label>{(props.referenceSelector||props.renderAreaReference)&&<label className="block"><input type="checkbox" checked={refs} onChange={e=>setRefs(e.target.checked)}/> Development references</label>}</fieldset>
      <div className="grid grid-cols-2 gap-2"><label>Paper size<select disabled={busy} className="mt-1 w-full rounded border border-slate-300 p-2" value={paper} onChange={e=>setPaper(e.target.value)}><option value="letter">US Letter</option><option value="A4">A4</option><option value="legal">US Legal</option></select></label><label>Orientation<select disabled={busy} className="mt-1 w-full rounded border border-slate-300 p-2" value={orientation} onChange={e=>setOrientation(e.target.value)}><option value="landscape">Landscape</option><option value="portrait">Portrait</option></select></label></div>
      <button type="button" disabled={busy} onClick={()=>void exportPdf()} className="w-full rounded-lg bg-[#0d2140] px-3 py-2 font-semibold text-white disabled:opacity-50">{busy?'Preparing PDF…':'Open PDF Preview'}</button>
      <p className="text-xs text-slate-600">Current view includes activities only from expanded {props.categoryOnly?"categories":"competencies"}. Choose Print / Save as PDF in the preview to save the file.</p>
      {error&&<p role="alert" className="text-red-700">{error}</p>}
    </div>}
  </div>;
}
