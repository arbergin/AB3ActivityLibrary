import "server-only";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { createClient } from "@supabase/supabase-js";
import { getJsonExportCaller } from "@/lib/jsonExportServer";
import type { SupabaseActivityRow } from "@/types/supabaseActivity";
export const shareTokenValid = (v: unknown): v is string => typeof v === 'string' && /^[a-f0-9]{64}$/.test(v);
export type ShareLink = {id:string;activity_id:string;user_id:string;token:string;created_at:string;expires_at:string;revoked_at:string|null};
export const shareHeaders = {'Cache-Control':'private, no-store, max-age=0','X-Robots-Tag':'noindex, nofollow, noarchive','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'};
export function shareEligible(a: SupabaseActivityRow, p: {id:string;email:string}) {
 const owner = (a.created_by||'').trim().toLowerCase();
 return !a.hidden && !a.is_curriculum_activity && (a.visibility==='everyone'||(a.visibility==='private'&&!!owner&&(owner===p.id.toLowerCase()||(!!p.email&&owner===p.email.trim().toLowerCase()))));
}
export async function getShareUser(id:string) {
 const [{data:p,error},{data:auth,error:authError},{data:denied,error:denyError}]=await Promise.all([
  supabaseAdmin.from('profiles').select('id,email,role').eq('id',id).maybeSingle(),
  supabaseAdmin.auth.admin.getUserById(id),
  supabaseAdmin.from('activity_sharing_denials').select('user_id').eq('user_id',id).maybeSingle(),
 ]);
 if(error||denyError) throw error||denyError;
 if(authError||!auth.user||!p||denied||((auth.user.banned_until && Date.parse(auth.user.banned_until)>Date.now())))return null;
 return {id:p.id as string,email:auth.user.email||"",role:p.role as string};
}
export function callerScoped(caller:NonNullable<Awaited<ReturnType<typeof getJsonExportCaller>>>) {
 return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,{global:{headers:{Authorization:`Bearer ${caller.token}`}},auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
}
export async function resolveShare(token:string) {
 if(!shareTokenValid(token))return null;
 const {data,error}=await supabaseAdmin.rpc('ab3_resolve_activity_share',{p_token:token});
 if(error)throw error;
 return data as {link:ShareLink;activity:SupabaseActivityRow}|null;
}
export async function recordShareEvent(resolved:NonNullable<Awaited<ReturnType<typeof resolveShare>>>,type:'view'|'registration') {
 const {error}=await supabaseAdmin.from('activity_share_events').insert({link_id:resolved.link.id,user_id:resolved.link.user_id,activity_id:resolved.activity.id,activity_name:resolved.activity.activity_name,event_type:type});
 if(error)console.warn('Share analytics write failed',error.code);
}
