import {supabase} from '@/lib/supabaseClient';
import {getCurrentUserProfile} from '@/lib/userProfile';
import type {SupabaseActivityRow} from '@/types/supabaseActivity';
export async function requireCurriculumAdmin(){const profile=await getCurrentUserProfile();if(profile?.role!=='admin')throw new Error('Administrator access required.');return profile;}
export async function publishOwnActivity(id:string){
 const profile=await requireCurriculumAdmin();
 const {data,error}=await supabase.from('activities').select('*').eq('id',id).single();if(error)throw error;
 const source=data as SupabaseActivityRow;
 if(source.is_curriculum_activity||source.created_by.toLowerCase()!==profile.email.toLowerCase()||!source.creator_state||!source.file_path||source.file_type!=='image/png')throw new Error('Choose your own saved editable activity with a PNG preview.');
 const {data:blob,error:downloadError}=await supabase.storage.from(source.file_bucket).download(source.file_path);if(downloadError)throw downloadError;
 if(!blob||blob.size>3145728||blob.type!=='image/png')throw new Error('A valid PNG preview under 3 MB is required.');
 const key=crypto.randomUUID(),path=`admin/${key}.png`;
 const {error:uploadError}=await supabase.storage.from('curriculum-activity-files').upload(path,blob,{contentType:'image/png',upsert:false});if(uploadError)throw uploadError;
 const state=structuredClone(source.creator_state);if('schemaVersion' in state)state.clientActivityId=key;
 const {data:row,error:insertError}=await supabase.from('activities').insert({activity_name:source.activity_name,field_location:source.field_location,game_phase:source.game_phase,category:source.category,positions_involved:source.positions_involved,number_of_players:source.number_of_players,activity_details:source.activity_details,creator_state:state,activity_source:'create',created_by:profile.email,visibility:'everyone',club_id:null,hidden:true,is_curriculum_activity:true,curriculum_template_key:`admin/${key}`,copied_from_activity_id:source.id,file_name:source.file_name,file_type:'image/png',file_path:path,file_bucket:'curriculum-activity-files'}).select('id').single();
 if(insertError)throw new Error(`Official insert failed; uploaded preview ${path} may remain. ${insertError.message}`);
 return row.id as string;
}
