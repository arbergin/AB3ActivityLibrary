"use client";
import {useEffect,useState} from 'react';
import {supabase} from '@/lib/supabaseClient';
const metrics=[['page_view','Free session page views'],['activity_download','Individual activity downloads'],['session_download','Complete session downloads'],['registration_click','Registration link clicks']] as const;
export default function FreeSessionAnalytics({from,to,refresh}:{from:string|null;to:string|null;refresh:number}){
 const [data,setData]=useState<Record<string,number>|null>(null),[error,setError]=useState('');
 useEffect(()=>{let active=true;setData(null);setError('');if(from&&to&&from>=to){setError('Invalid date range.');return;}void supabase.rpc('ab3_free_session_report',{p_start:from,p_end:to}).then(({data,error})=>{if(!active)return;if(error)setError(error.message);else setData(data as Record<string,number>);});return()=>{active=false;};},[from,to,refresh]);
 return <section className="space-y-2 rounded-xl border border-slate-200 p-4"><h3 className="text-lg font-bold text-[#0d2140]">Free Session Engagement</h3><p className="text-xs text-slate-600">Anonymous visitor interactions for the selected date range. User, club and role filters do not apply. Counts are events, not unique visitors; downloads count initiated exports.</p>{error?<p role="alert" className="text-sm text-red-700">Free session analytics unavailable: {error}</p>:!data?<p role="status" className="text-sm">Loading free session engagement…</p>:<div className="grid grid-cols-2 gap-2 lg:grid-cols-4">{metrics.map(([k,label])=><div className="rounded-lg border bg-slate-50 p-3" key={k}><p className="text-xs text-slate-600">{label}</p><p className="text-2xl font-bold text-[#0d2140]">{(data[k]||0).toLocaleString()}</p></div>)}</div>}</section>;
}
