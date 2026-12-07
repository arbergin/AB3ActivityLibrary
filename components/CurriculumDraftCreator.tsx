"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import ActivityCreator from "@/components/ActivityCreator";
import {createCurriculumDraft} from "@/lib/curriculumDraft";
import {getSupabaseActivityById} from "@/lib/supabaseActivities";
import {getPublishedCurricula,getPublishedCurriculumActivities} from "@/lib/curriculumDatabase";
import type {Activity} from "@/types/activity";

export default function CurriculumDraftCreator({templateId}:{templateId:string}) {
  const [draft,setDraft] = useState<Activity|null>(null);
  const [error,setError]=useState("");
  useEffect(()=>{let active=true;
    async function load(){try{
      const isUuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(templateId);
      const source=isUuid?await getSupabaseActivityById(templateId):(await getPublishedCurriculumActivities([templateId]))[0];
      if(!active)return;
      if(source?.isCurriculumActivity&&!source.hidden&&source.creatorState){
        const state=structuredClone(source.creatorState);
        if("schemaVersion" in state)state.clientActivityId=crypto.randomUUID();
        setDraft({...source,id:crypto.randomUUID(),createdBy:"",hidden:false,visibility:"private",clubId:null,isCurriculumActivity:false,curriculumTemplateKey:undefined,copiedFromActivityId:source.id,creatorState:state,fileName:undefined,fileType:undefined,previewDataUrl:undefined,createdAt:undefined,updatedAt:undefined});
      }else if(!isUuid && (await getPublishedCurricula()).some(c=>c.slug==="u8-u13-development"&&!c.use_database_activities)){
        const {curriculumActivityGroups}=await import("@/lib/curriculumActivities");
        const template=curriculumActivityGroups.flatMap(g=>g.activities).find(a=>a.id===templateId);
        if(active){if(template)setDraft(createCurriculumDraft(template));else setError("Official activity not available.");}
      }else if(active)setError("Official activity not available.");
    }catch{if(active)setError("Unable to load activity. Refresh and try again.");}}
    void load();return()=>{active=false};
  },[templateId]);
  if(error)return <div className="rounded-xl bg-white p-6"><h1 className="text-xl font-bold">{error}</h1><Link href="/curriculum/u8-u13-development" className="underline">Back to Curriculum</Link></div>;
  if(!draft) return <p className="p-6">Opening editable activity…</p>;
  return <><div className="py-3 text-sm font-medium text-slate-700">Unsaved curriculum copy — edit the diagram and click Save to choose its visibility. <Link href="/curriculum/u8-u13-development" className="underline">Back to Curriculum</Link></div><ActivityCreator draftActivity={draft} draftKind="curriculum"/></>;
}
