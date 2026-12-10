import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import preview from '@/lib/curriculumPreviewData.json';
import framework from '@/lib/curriculumData.json';
export const dynamic = 'force-dynamic';
function references(age:string,name:string){
 const key=age as keyof typeof framework.technicalPages;
 const lines=[...(framework.technicalPages[key]||[]),...(framework.gamePages[key]||[])];
 return lines.filter(line=>line.split(':',1)[0].trim().toLowerCase()===name.trim().toLowerCase() && line.includes(':'));
}
export async function GET(request: NextRequest) {
  const params=request.nextUrl.searchParams;
  const age=params.get('age')||'', level=params.get('level')||'', area=params.get('area')||'';
  const key=`${age}|${level}|${area}`;
  if(!Object.prototype.hasOwnProperty.call(preview.selections,key))return NextResponse.json({error:'Invalid selection'},{status:400});
  try {
    const {data:catalog,error:catalogError}=await supabaseAdmin.from('curriculums').select('id').eq('slug','u8-u13-development').eq('is_published',true).maybeSingle();
    if(catalogError)throw catalogError;
    if(!catalog)return NextResponse.json({error:'Curriculum unavailable'},{status:404});
    const {data:rows,count,error}=await supabaseAdmin.from('curriculum_competencies').select('id,competency_name,domain,milestone,proficiency_evidence',{count:'exact'}).eq('curriculum_id',catalog.id).eq('age_group',age).eq('proficiency_level',level).eq('competency_area',area).order('sort_order').order('id').limit(2);
    if(error)throw error;
    if(!rows?.length){const fallback=preview.selections[key as keyof typeof preview.selections];return NextResponse.json({...fallback,rows:fallback.rows.map(row=>({...row,references:references(age,row.name)}))},{headers:{'Cache-Control':'no-store'}});}
    const visible=await Promise.all(rows.map(async row=>{
      const {data:links,error}=await supabaseAdmin.from('curriculum_activities').select('sort_order,activities!inner(id,activity_name,activity_details,creator_state,number_of_players)').eq('curriculum_competency_id',row.id).eq('activities.hidden',false).eq('activities.is_curriculum_activity',true).eq('activities.visibility','everyone').order('sort_order').order('id');
      if(error)throw error;
      const activities=(links||[]).map(link=>{const a=(link as unknown as {activities:{id:string;activity_name:string;activity_details:string;creator_state:unknown;number_of_players:unknown}}).activities;return {id:a.id,activityName:a.activity_name,activityDetails:a.activity_details,creatorState:a.creator_state,numberOfPlayers:a.number_of_players,fileType:'image/png',activitySource:'create',fieldLocation:'',gamePhase:'',category:'',positionsInvolved:'',createdBy:'AB3 Curriculum',hidden:false,visibility:'everyone'};});
      return {name:row.competency_name,domain:row.domain,milestone:row.milestone,evidence:row.proficiency_evidence,references:references(age,row.competency_name),activities};
    }));
    return NextResponse.json({rows:visible,locked:Math.max(0,(count||rows.length)-rows.length)},{headers:{'Cache-Control':'no-store'}});
  }catch{return NextResponse.json({error:'Unable to load curriculum preview'},{status:503});}
}
