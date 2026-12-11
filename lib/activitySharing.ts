import {supabase} from '@/lib/supabaseClient';
export type ShareRecord={id:string;activity_id:string;token:string;created_at:string;expires_at:string;revoked_at:string|null;activity_name?:string;eligible?:boolean};
export async function shareRequest<T>(path:string,body?:unknown):Promise<T>{
 const {data}=await supabase.auth.getSession();const token=data.session?.access_token;if(!token)throw new Error('Sign in required.');
 const r=await fetch(path,{method:body===undefined?'GET':'POST',cache:'no-store',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});
 const result=await r.json().catch(()=>null);if(!r.ok)throw new Error(result?.error||'Sharing request failed.');return result as T;
}
export const shareStatus=(id:string)=>shareRequest<{allowed:boolean;link:ShareRecord|null}>(`/api/activity/share?activityId=${encodeURIComponent(id)}`);
export const listShares=()=>shareRequest<{allowed:boolean;links:ShareRecord[]}>('/api/activity/share');
export const manageShare=(activityId:string,action:'create'|'renew'|'revoke')=>shareRequest<{link:ShareRecord|null}>('/api/activity/share',{activityId,action});
export const getShareDenials=()=>shareRequest<{denied:string[]}>('/api/admin/activity-sharing');
export const setSharePermission=(userId:string,allowed:boolean)=>shareRequest<{allowed:boolean}>('/api/admin/activity-sharing',{userId,allowed});
export function shareUrl(token:string){return `${window.location.origin}/shared/${token}`;}
export function shareActive(link:ShareRecord|null){return !!link&&!link.revoked_at&&Date.parse(link.expires_at)>Date.now();}
export function shareDate(date:string){return new Date(date).toLocaleString(undefined,{year:'numeric',month:'long',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'});}
