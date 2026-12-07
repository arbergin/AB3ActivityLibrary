import {supabase} from "@/lib/supabaseClient";
import {supabaseRowToActivity, type SupabaseActivityRow} from "@/types/supabaseActivity";
import {getPublicActivityFileUrl} from "@/lib/supabaseActivities";
import type {Activity} from "@/types/activity";
export const developmentSlug = "u8-u13-development";
export type CurriculumAssociation = {activityId:string; curriculum:string; curriculumName:string; ageGroup:string; proficiency:string; competencyArea:string; competency:string};
export async function getCurriculumAssociations():Promise<CurriculumAssociation[]> {
  const result:CurriculumAssociation[]=[];
  for(let offset=0;;offset+=250){
    const {data,error}=await supabase.from("curriculum_activities").select("activity_id,activities!inner(hidden),curriculum_competencies!inner(age_group,proficiency_level,competency_area,competency_name,curriculums!inner(slug,name,is_published))").eq("curriculum_competencies.curriculums.is_published",true).eq("activities.hidden",false).order("id").range(offset,offset+249);
    if(error) throw error;
    for(const raw of data||[]){
      const row=raw as unknown as {activity_id:string;curriculum_competencies:{age_group:string;proficiency_level:string;competency_area:string;competency_name:string;curriculums:{slug:string;name:string}}};
      const c=row.curriculum_competencies; if(!c?.curriculums) continue;
      result.push({activityId:row.activity_id,curriculum:c.curriculums.slug,curriculumName:c.curriculums.name,ageGroup:c.age_group,proficiency:c.proficiency_level,competencyArea:c.competency_area,competency:c.competency_name});
    }
    if(!data||data.length<250) break;
  }
  return result;
}
export async function getPublishedCurriculumActivities(templateIds:string[]):Promise<Activity[]> {
 if(!templateIds.length)return [];
 const {data:catalog,error:catalogError}=await supabase.from("curriculums").select("id").eq("slug",developmentSlug).eq("is_published",true).maybeSingle();
 if(catalogError)throw catalogError;
 if(!catalog)return [];
 const {data,error}=await supabase.from("activities").select("*").eq("is_curriculum_activity",true).eq("hidden",false).in("curriculum_template_key",templateIds.map(id=>`${developmentSlug}/${id}`));
 if(error)throw error;
 return ((data||[]) as SupabaseActivityRow[]).map(row=>({...supabaseRowToActivity(row),previewDataUrl:getPublicActivityFileUrl(row.file_path||undefined,row.file_bucket)}));
}

export type CurriculumCompetency = {id:string; curriculum_id:string; competency_name:string; competency_area:string; age_group:string; proficiency_level:string; domain:string; milestone:string; proficiency_evidence:string; sort_order:number};
export type PublishedCurriculum = {id:string; slug:string; name:string; description:string; sort_order:number; use_database_activities?:boolean};
export async function getPublishedCurricula():Promise<PublishedCurriculum[]> {
 const {data,error}=await supabase.from('curriculums').select('*').eq('is_published',true).order('sort_order').order('id');
 if(error)throw error; return (data||[]) as PublishedCurriculum[];
}
export async function getCurriculumCompetencies(slug:string,age:string,level:string,area:string):Promise<CurriculumCompetency[]> {
 const {data,error}=await supabase.from('curriculum_competencies').select('*,curriculums!inner(slug,is_published)').eq('curriculums.slug',slug).eq('curriculums.is_published',true).eq('age_group',age).eq('proficiency_level',level).eq('competency_area',area).order('sort_order').order('id');
 if(error)throw error; return (data||[]) as CurriculumCompetency[];
}
export async function getCompetencyActivities(id:string):Promise<Activity[]> {
 const {data,error}=await supabase.from('curriculum_activities').select('sort_order,activities!inner(*)').eq('curriculum_competency_id',id).eq('activities.hidden',false).eq('activities.is_curriculum_activity',true).order('sort_order').order('id');
 if(error)throw error;
 return (data||[]).map(raw=>{const row=(raw as unknown as {activities:SupabaseActivityRow}).activities;return {...supabaseRowToActivity(row),previewDataUrl:getPublicActivityFileUrl(row.file_path||undefined,row.file_bucket)};});
}

// Generic curricula may define competencies before any activity is associated.
export async function getCurriculumCompetencyIndex(slug:string):Promise<CurriculumCompetency[]> {
 const rows:CurriculumCompetency[]=[];
 for(let offset=0;;offset+=200){
  const {data,error}=await supabase.from('curriculum_competencies').select('*,curriculums!inner(slug,is_published)').eq('curriculums.slug',slug).eq('curriculums.is_published',true).order('sort_order').order('id').range(offset,offset+199);
  if(error)throw error;rows.push(...((data||[]) as CurriculumCompetency[]));if(!data||data.length<200)return rows;
 }
}
