import {NextRequest} from 'next/server';
import {supabaseAdmin} from '@/lib/supabaseAdmin';
import {getJsonExportCaller,isExportUuid,jsonExportError,jsonExportResponse} from '@/lib/jsonExportServer';
export const dynamic='force-dynamic';
export async function GET(req:NextRequest){try{
 const caller=await getJsonExportCaller(req);if(!caller?.isAdmin)return jsonExportError('Administrator access required.',403);
 if(req.nextUrl.searchParams.get('report')==='1'){
  const from=req.nextUrl.searchParams.get('from')||null,to=req.nextUrl.searchParams.get('to')||null;
  if((from&&!Number.isFinite(Date.parse(from)))||(to&&!Number.isFinite(Date.parse(to))))return jsonExportError('Invalid dates.',400);
  const {data,error}=await supabaseAdmin.rpc('ab3_activity_share_report',{p_start:from,p_end:to});if(error)throw error;return jsonExportResponse(data);
 }
 const denied:string[]=[];for(let offset=0;;offset+=500){const {data,error}=await supabaseAdmin.from('activity_sharing_denials').select('user_id').order('user_id').range(offset,offset+499);if(error)throw error;denied.push(...(data||[]).map(r=>r.user_id));if(!data||data.length<500)break;}
 return jsonExportResponse({denied});
}catch(e){console.error('Sharing admin read failed',e);return jsonExportError('Unable to load activity sharing settings.',500);}}
export async function POST(req:NextRequest){try{
 const caller=await getJsonExportCaller(req);if(!caller?.isAdmin)return jsonExportError('Administrator access required.',403);
 const b=await req.json().catch(()=>null);if(!isExportUuid(b?.userId)||typeof b?.allowed!=='boolean')return jsonExportError('Invalid permission.',400);
 const {error}=await supabaseAdmin.rpc('ab3_set_activity_sharing',{p_user:b.userId,p_allowed:b.allowed});if(error)throw error;
 return jsonExportResponse({allowed:b.allowed});
}catch(e){console.error('Sharing permission update failed',e);return jsonExportError('Unable to update sharing permission.',500);}}
