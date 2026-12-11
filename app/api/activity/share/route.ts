import {NextRequest} from 'next/server';
import {randomBytes} from 'node:crypto';
import {supabaseAdmin} from '@/lib/supabaseAdmin';
import {getJsonExportCaller,isExportUuid,jsonExportError,jsonExportResponse} from '@/lib/jsonExportServer';
import {callerScoped,getShareUser,shareEligible,type ShareLink} from '@/lib/activityShareServer';
import type {SupabaseActivityRow} from '@/types/supabaseActivity';
export const dynamic='force-dynamic';
export async function GET(req:NextRequest){try{
 const caller=await getJsonExportCaller(req);if(!caller)return jsonExportError('Sign in required.',401);
 const id=req.nextUrl.searchParams.get('activityId');
 const p=await getShareUser(caller.id);
 if(id!==null){
  if(!isExportUuid(id))return jsonExportError('Invalid activity.',400);
  const [{data:a,error},{data:l,error:le}]=await Promise.all([callerScoped(caller).from('activities').select('*').eq('id',id).maybeSingle(),supabaseAdmin.from('activity_share_links').select('*').eq('user_id',caller.id).eq('activity_id',id).maybeSingle()]);
  if(error||le)throw error||le;
  return jsonExportResponse({allowed:!!(p&&a&&shareEligible(a as SupabaseActivityRow,p)),link:l});
 }
 const links: (ShareLink & {activity_name:string;eligible:boolean})[]=[];
 for(let offset=0;;offset+=500){
  const {data,error}=await supabaseAdmin.from('activity_share_links').select('*,activities(id,activity_name,created_by,visibility,hidden,is_curriculum_activity)').eq('user_id',caller.id).order('created_at',{ascending:false}).order('id').range(offset,offset+499);
  if(error)throw error;
  for(const row of data||[]){const a=row.activities as unknown as SupabaseActivityRow; const {activities:_,...l}=row; links.push({...l,activity_name:a?.activity_name||'Activity unavailable',eligible:!!(p&&a&&shareEligible(a,p))});}
  if(!data||data.length<500)break;
 }
 return jsonExportResponse({links,allowed:!!p});
}catch(e){console.error('Share list failed',e);return jsonExportError('Unable to load sharing settings.',500);}}
export async function POST(req:NextRequest){try{
 const caller=await getJsonExportCaller(req);if(!caller)return jsonExportError('Sign in required.',401);
 const b=await req.json().catch(()=>null);if(!isExportUuid(b?.activityId)||!['create','renew','revoke'].includes(b?.action))return jsonExportError('Invalid share action.',400);
 if(b.action!=='revoke'){
  const p=await getShareUser(caller.id);if(!p)return jsonExportError('Activity sharing is disabled for your account.',403);
  const {data:a,error}=await callerScoped(caller).from('activities').select('*').eq('id',b.activityId).maybeSingle();if(error)throw error;
  if(!a||!shareEligible(a as SupabaseActivityRow,p))return jsonExportError('This activity cannot be shared publicly.',403);
 }
 const {data,error}=await supabaseAdmin.rpc('ab3_manage_activity_share',{p_user:caller.id,p_activity:b.activityId,p_action:b.action,p_token:randomBytes(32).toString('hex')});
 if(error){if(error.message.includes('Sharing is not permitted'))return jsonExportError('This activity cannot be shared publicly.',403);throw error;}
 if(b.action==='revoke' && data) { try { const {error:trackingError}=await supabaseAdmin.rpc("ab3_touch_last_activity",{p_user:caller.id,p_area:"Activity Sharing",p_at:new Date().toISOString(),p_throttle:false}); if(trackingError) console.warn("Share activity tracking unavailable",trackingError.code); } catch { /* Revocation already succeeded. */ } }
 return jsonExportResponse({link:data});
}catch(e){console.error('Share management failed',e);return jsonExportError('Unable to update share link.',500);}}
