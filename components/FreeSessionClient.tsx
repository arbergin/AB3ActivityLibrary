"use client";

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import AppHeader from '@/components/AppHeader';
import ActivityDetailsMarkdown from '@/components/ActivityDetailsMarkdown';
import { CreatorStateActivityPreview } from '@/components/ActivityViewClient';
import AddToSessionButton from '@/components/AddToSessionButton';
import { supabase } from '@/lib/supabaseClient';
import { getActiveActivityCreatorFrame } from '@/lib/activityCreatorFrames';
import { renderActivityFramePreview } from '@/lib/activityAnimationExport';
import { buildActivityPdf, type ActivityPdfLayout } from '@/lib/downloadActivityPdf';
import { trackAnalytics } from '@/lib/userAnalytics';
import data from '@/lib/freeSessionData.json';
import type { Activity } from '@/types/activity';

const activities = data as unknown as Activity[];
const stages = ['Initial Play', 'Focused Practice', 'Final Play'];
const minutes = [20, 30, 30];
const focus = 'Recognize available space, move away from crowded areas and create passing options for teammates.';
const points = ['Create width and depth around the ball.', 'Look for open spaces rather than following the ball.', 'Move into a position where teammates can find you.', 'Recognize how your movement creates opportunities for others.'];
const question = 'Where can you move to give your teammate another option?';
const layouts: { value: ActivityPdfLayout; label: string }[] = [
  {value:'full-page',label:'Full Page'}, {value:'half-page',label:'Half Page – Portrait – Front'},
  {value:'half-page-landscape-front',label:'Half Page – Landscape – Front'},
  {value:'half-page-landscape-front-back',label:'Half Page – Landscape – Front and Back'},
  {value:'quarter-page',label:'Quarter Page'},
];
const primary = 'inline-flex items-center justify-center rounded-lg bg-[#0d2140] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#17345f] disabled:opacity-50';
const secondary = 'inline-flex items-center justify-center rounded-lg border border-[#0d2140] bg-white px-3 py-2 text-sm font-semibold text-[#0d2140] hover:bg-slate-50';
type PublicEvent = 'page_view'|'activity_download'|'session_download'|'registration_click';
function anonymousEvent(type:PublicEvent, activityIndex?:number) {
  try {
    void fetch('/api/free-session/engagement', {method:'POST',headers:{'Content-Type':'application/json'},keepalive:true,body:JSON.stringify({id:crypto.randomUUID(),type,activityIndex})}).catch(()=>{});
  } catch { /* analytics never blocks access */ }
}
async function pdfActivity(activity:Activity,layout:ActivityPdfLayout) {
  const frame=getActiveActivityCreatorFrame(activity.creatorState);
  if(!frame)throw new Error('Activity diagram is unavailable.');
  const previewDataUrl=await renderActivityFramePreview(activity,frame);
  return buildActivityPdf({...activity,previewDataUrl,fileType:'image/png'},layout);
}
function savePdf(bytes:Uint8Array,name:string) {
  const url=URL.createObjectURL(new Blob([new Uint8Array(bytes)],{type:'application/pdf'}));
  const link=document.createElement('a');link.href=url;link.download=name;document.body.append(link);link.click();link.remove();window.setTimeout(()=>URL.revokeObjectURL(url),30000);
}
async function sessionPdf() {
  const doc=await PDFDocument.create();const page=doc.addPage([612,792]);
  const bold=await doc.embedFont(StandardFonts.HelveticaBold),regular=await doc.embedFont(StandardFonts.Helvetica);
  const navy=rgb(.05,.13,.25);let y=735;
  const line=(text:string,size=12,heading=false)=>{page.drawText(text,{x:48,y,size,font:heading?bold:regular,color:navy});y-=size+10;};
  const paragraph=(text:string)=>{let row='';for(const word of text.split(' ')){const next=row?`${row} ${word}`:word;if(regular.widthOfTextAtSize(next,12)>516){line(row);row=word;}else row=next;}if(row)line(row);};
  line('AB3 Soccer Activity Library',16,true);line('U10 - Stop Bunching Together',24,true);line('90 minutes | 3 activities | Intermediate');y-=12;
  line('Development focus',15,true);paragraph(focus);y-=10;line('Coaching points',15,true);points.forEach(p=>paragraph('- '+p));y-=8;line('Guided discovery',15,true);paragraph(question);y-=8;line('Practice sequence',15,true);
  activities.forEach((a,i)=>paragraph(`${stages[i]} (${minutes[i]} min): ${a.activityName}`));paragraph('Allow 10 additional minutes for hydration and transitions.');
  for(const activity of activities){const bytes=await pdfActivity(activity,'full-page');const part=await PDFDocument.load(bytes);const pages=await doc.copyPages(part,part.getPageIndices());pages.forEach(p=>doc.addPage(p));}
  return doc.save();
}
export default function FreeSessionClient(){
  const [signedIn,setSignedIn]=useState<boolean|null>(null),[busy,setBusy]=useState(''),[message,setMessage]=useState(''),[error,setError]=useState(''),[formats,setFormats]=useState<ActivityPdfLayout[]>(['full-page','full-page','full-page']);
  const recorded=useRef(false),lock=useRef(false);
  useEffect(()=>{let live=true;async function check(){try{const {data:{session}}=await supabase.auth.getSession();let verified=false;if(session){const {data:{user}}=await supabase.auth.getUser();verified=!!user;}if(live)setSignedIn(verified);}catch{if(live)setSignedIn(false);}}void check();const {data:{subscription}}=supabase.auth.onAuthStateChange(()=>{setTimeout(()=>{if(live)void check();},0);});return()=>{live=false;subscription.unsubscribe();};},[]);
  useEffect(()=>{if(signedIn===false&&!recorded.current){recorded.current=true;anonymousEvent('page_view');}},[signedIn]);
  function record(type:PublicEvent,index?:number){if(signedIn===true){if(type==='activity_download')trackAnalytics('download',{format:formats[index!],source:'free-session'},activities[index!].id);if(type==='session_download')trackAnalytics('download',{format:'free-session-pdf',source:'free-session'});}else anonymousEvent(type,index);}
  async function download(index?:number){if(lock.current)return;lock.current=true;setBusy(index===undefined?'session':String(index));setError('');setMessage('');try{if(index===undefined){savePdf(await sessionPdf(),'AB3-U10-Free-Training-Session.pdf');record('session_download');}else{savePdf(await pdfActivity(activities[index],formats[index]),`${activities[index].activityName.replace(/[^a-z0-9]+/gi,'-')}-${formats[index]}.pdf`);record('activity_download',index);}setMessage('PDF download started.');}catch(e){setError(e instanceof Error?e.message:'Unable to prepare the PDF. Please try again.');}finally{setBusy('');lock.current=false;}}
  const signup=()=>{if(signedIn!==true)anonymousEvent('registration_click');};
  return <main className="min-h-screen bg-slate-100 text-slate-900"><AppHeader/><div className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6">
    <header className="rounded-xl bg-[#0d2140] p-5 text-white sm:p-7"><p className="text-xs font-bold uppercase tracking-widest text-slate-200">Free training session</p><h1 className="mt-2 text-2xl font-bold sm:text-4xl">Do Your Players Chase the Ball and Bunch Together?</h1><p className="mt-3">A complete U10 training session designed to develop spatial awareness, width, depth and supporting movement.</p><p className="mt-3 font-semibold">U10 · Intermediate · 90 minutes · 3 activities</p><div className="mt-4 flex flex-wrap gap-2">{signedIn!==true&&<><Link href="/signup" onClick={signup} className="rounded-lg bg-white px-4 py-2 font-semibold text-[#0d2140]">Create an Account</Link><Link href="/login#login-form" className="rounded-lg border border-white px-4 py-2 font-semibold text-white">Log in</Link></>}{signedIn===true&&<Link href="/" className="rounded-lg bg-white px-4 py-2 font-semibold text-[#0d2140]">Back to Dashboard</Link>}</div></header>
    <section className="rounded-xl bg-white p-5 shadow-sm"><h2 className="text-xl font-bold text-[#0d2140]">Development focus</h2><p className="mt-2">{focus}</p><div className="mt-4 rounded-lg bg-slate-100 p-4"><h3 className="font-bold">Key coaching points</h3><ul className="mt-2 list-disc space-y-1 pl-5">{points.map(p=><li key={p}>{p}</li>)}</ul><p className="mt-4"><strong>Guided discovery:</strong> {question}</p></div><p className="mt-3 text-sm text-slate-600">20 minutes initial play, 30 minutes focused practice, 30 minutes final play, plus 10 minutes for hydration and transitions.</p></section>
    <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-bold text-[#0d2140]">Training Activities</h2><button type="button" className={primary} disabled={!!busy||signedIn===null} onClick={()=>void download()}>{busy==='session'?'Preparing session PDF…':'Download Complete Session (PDF)'}</button></div>
    {activities.map((a,i)=><article key={a.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{i+1}. {stages[i]} · {minutes[i]} min · {a.numberOfPlayers} players</p><h3 className="mt-1 text-xl font-bold text-[#0d2140]">{a.activityName}</h3></div><div className="flex flex-wrap gap-2 items-center">{signedIn===true&&<><Link className={secondary} href={`/activity/${a.id}`}>Open</Link><AddToSessionButton activityId={a.id} compact/><Link className={secondary} href={`/create/curriculum/${a.id}`}>Edit/Save Activity</Link></>}<label className="sr-only" htmlFor={`free-format-${i}`}>PDF layout for {a.activityName}</label><select id={`free-format-${i}`} className="max-w-full rounded-lg border border-slate-300 p-2 text-sm" value={formats[i]} disabled={!!busy} onChange={e=>setFormats(old=>old.map((v,j)=>j===i?e.target.value as ActivityPdfLayout:v))}>{layouts.map(l=><option key={l.value} value={l.value}>{l.label}</option>)}</select><button className={primary} disabled={!!busy||signedIn===null} onClick={()=>void download(i)}>{busy===String(i)?'Preparing PDF…':'Download Activity (PDF)'}</button></div></div><div className="mt-4 grid gap-5 md:grid-cols-[minmax(0,260px)_minmax(0,1fr)]"><div className="mx-auto w-full max-w-[260px]"><CreatorStateActivityPreview activity={a} compact/><p className="mt-2 text-xs text-slate-600">Blue / red: teams · Yellow: neutral players or zones where shown.</p></div><ActivityDetailsMarkdown value={a.activityDetails} className="text-sm leading-relaxed text-slate-700"/></div></article>)}
    {(busy||message||error)&&<div role={error?'alert':'status'} className="sticky bottom-2 rounded-lg border border-slate-300 bg-white p-3 shadow-lg text-sm">{error?<span className="text-red-700">{error}</span>:busy?'Preparing your PDF…':message}</div>}
    <section className="rounded-xl bg-white p-6 text-center shadow-sm"><h2 className="text-xl font-bold text-[#0d2140]">Want more training sessions like this?</h2><p className="mt-2 text-slate-700">Explore hundreds of editable soccer activities, age-specific training plans and coaching solutions.</p><div className="mt-4 flex flex-wrap justify-center gap-3"><button className={primary} disabled={!!busy||signedIn===null} onClick={()=>void download()}>Download Complete Session (PDF)</button>{signedIn!==true?<><Link className={primary} href="/signup" onClick={signup}>Create an Account</Link><Link className={secondary} href="/login#login-form">Log in</Link></>:<Link className={primary} href="/">Explore Activity Library</Link>}</div></section>
  </div></main>;
}
