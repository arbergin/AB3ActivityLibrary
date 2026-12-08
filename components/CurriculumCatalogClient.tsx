"use client";
import Image from "next/image";
import Link from "next/link";
import {useEffect,useState} from "react";
import {curriculumHref,type CurriculumCatalogEntry} from "@/lib/curriculumCatalog";
import {getPublishedCurricula,getCurriculumAssociations} from "@/lib/curriculumDatabase";
import {isCategoryOnlyCurriculum} from "@/lib/curriculumLayout";
export default function CurriculumCatalogClient(){
 const [curricula,setCurricula]=useState<CurriculumCatalogEntry[]>([]);
 const [status,setStatus]=useState("Loading curricula…");
 useEffect(()=>{let active=true; async function load(){try{const rows=await getPublishedCurricula();const associations=await getCurriculumAssociations();if(!active)return;setCurricula(rows.map(c=>{const links=associations.filter(a=>a.curriculum===c.slug);return {slug:c.slug,title:c.name,description:c.description,icon:"/curriculum.svg",stats:isCategoryOnlyCurriculum(c.slug,links)?[{label:"Categories",value:String(new Set(links.map(a=>a.competencyArea)).size)},{label:"Training activities",value:String(new Set(links.map(a=>a.activityId)).size)}]:[{label:"Age groups",value:String(new Set(links.map(a=>a.ageGroup)).size)},{label:"Competency areas",value:String(new Set(links.map(a=>a.competencyArea)).size)},{label:"Training activities",value:String(new Set(links.map(a=>a.activityId)).size)}]};}));setStatus(rows.length?"":"No published curricula.");}catch{if(active)setStatus("Unable to load curricula. Refresh to retry.");}}void load();return()=>{active=false};},[]);
 return <>{status&&<p role="status">{status}</p>}
          <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2">
            {curricula.map((curriculum) => (
              <Link key={curriculum.slug} href={curriculumHref(curriculum.slug)} className="group block min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-[#0d2140] hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d2140] sm:p-6">
                <div className="flex items-start gap-3 sm:gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-slate-100 sm:h-14 sm:w-14">
                    <Image src={curriculum.icon} alt="" width={40} height={40} className="h-9 w-9 object-contain sm:h-10 sm:w-10" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-lg font-bold text-[#0d2140] sm:text-xl">{curriculum.title}</h2>
                    <p className="mt-2 text-sm leading-6 text-slate-600">{curriculum.description}</p>
                  </div>
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mt-1 h-5 w-5 shrink-0 text-slate-500 transition group-hover:translate-x-0.5"><path d="m9 18 6-6-6-6" /></svg>
                </div>
                <dl className={`mt-5 grid ${curriculum.stats.length===2?"grid-cols-2":"grid-cols-3"} gap-2 border-t border-slate-200 pt-4 sm:gap-4`}>
                  {curriculum.stats.map(({label,value}) => (
                    <div key={label} className="min-w-0">
                      <dt className="text-xs text-slate-500 sm:text-sm">{label}</dt>
                      <dd className="mt-1 text-xl font-bold tabular-nums text-[#0d2140]">{value}</dd>
                    </div>
                  ))}
                </dl>
              </Link>
            ))}
          </div>
</>;
}
