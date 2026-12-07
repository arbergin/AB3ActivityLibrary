'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import AppHeader from './AppHeader';
import ProtectedPage from './ProtectedPage';
import ActivityCreator from './ActivityCreator';
import {requireCurriculumAdmin} from '@/lib/curriculumAdmin';
import {getSupabaseActivityById} from '@/lib/supabaseActivities';
import type {Activity} from '@/types/activity';
export default function OfficialActivityEditor({id}:{id:string}){
 const [activity,setActivity]=useState<Activity|null>(null),[message,setMessage]=useState('Checking administrator access…');
 useEffect(()=>{let active=true;requireCurriculumAdmin().then(()=>getSupabaseActivityById(id)).then(a=>{if(!active)return;if(!a?.isCurriculumActivity||!a.creatorState)throw new Error('Editable official activity not found.');setActivity(a);setMessage('');}).catch(e=>{if(active)setMessage(e.message||'Unable to open activity.');});return()=>{active=false};},[id]);
 return <ProtectedPage><main className="min-h-screen bg-slate-100"><AppHeader/><section className="mx-auto max-w-7xl p-4"><Link href="/settings/curricula" className="underline">← Manage Curricula</Link>{message&&<p role="status">{message}</p>}{activity&&<><p className="my-3 rounded bg-amber-50 p-3">Editing official original. Saving updates the activity used by existing sessions; independent copies stay unchanged.</p><ActivityCreator initialActivity={activity}/></>}</section></main></ProtectedPage>;
}
