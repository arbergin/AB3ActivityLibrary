"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import ActivityCreator from "@/components/ActivityCreator";
import {createCurriculumDraft,curriculumActivityGroups} from "@/lib/curriculumActivities";
import type {Activity} from "@/types/activity";

export default function CurriculumDraftCreator({templateId}:{templateId:string}) {
  const [draft,setDraft] = useState<Activity|null>(null);
  const template = curriculumActivityGroups.flatMap(g=>g.activities).find(a=>a.id===templateId);
  useEffect(()=>{if(template) setDraft(createCurriculumDraft(template));},[template]);
  if(!template) return <div className="rounded-xl bg-white p-6"><h1 className="text-xl font-bold">Curriculum activity not found</h1><Link href="/curriculum/u8-u13-development" className="underline">Back to Curriculum</Link></div>;
  if(!draft) return <p className="p-6">Opening editable activity…</p>;
  return <><div className="py-3 text-sm font-medium text-slate-700">Unsaved curriculum copy — edit the diagram and click Save to choose its visibility. <Link href="/curriculum/u8-u13-development" className="underline">Back to Curriculum</Link></div><ActivityCreator draftActivity={draft} draftKind="curriculum"/></>;
}
