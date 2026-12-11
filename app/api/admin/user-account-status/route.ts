import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin, getActiveAuthUser } from "@/lib/supabaseAdmin";
export const dynamic = "force-dynamic";
const reply = (body: object, status = 200) => NextResponse.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
export async function POST(request: NextRequest) {
  try {
    const token=request.headers.get("authorization")?.match(/^Bearer (.+)$/i)?.[1];
    if (!token) return reply({error:"Sign in required."},401);
    const {data:{user},error}=await getActiveAuthUser(token);
    if (error || !user) return reply({error:"Sign in required."},401);
    const {data:profile,error:profileError}=await supabaseAdmin.from("profiles").select("role").eq("id",user.id).single();
    if (profileError || profile?.role!=="admin") return reply({error:"Administrator access required."},403);
    const body=await request.json();
    if (typeof body?.userId!=="string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.userId) || !["deactivate","reactivate"].includes(body.action) || body.confirmed!==true) return reply({error:"Invalid account status request."},400);
    if (body.userId===user.id) return reply({error:"You cannot change your own account status."},400);
    const {data:ready,error:readyError}=await supabaseAdmin.rpc("ab3_account_status_ready");
    if (readyError || ready!==true) return reply({error:"Account status protection is unavailable. Install SQL migration 22 and run validation 23."},503);
    const {data:target,error:targetError}=await supabaseAdmin.from("profiles").select("id").eq("id",body.userId).maybeSingle();
    if (targetError || !target) return reply({error:"User profile not found."},404);
    // 100-year Auth ban; 'none' clears the ban. The DB trigger revokes share links
    // in the same transaction as the ban, without changing any permission flags.
    const {data,error:updateError}=await supabaseAdmin.auth.admin.updateUserById(body.userId,{ban_duration:body.action==="deactivate"?"876000h":"none"});
    if (updateError || !data.user) return reply({error:updateError?.message || "Unable to change account status."},400);
    const inactive=Boolean(data.user.banned_until && Date.parse(data.user.banned_until)>Date.now());
    if (inactive!==(body.action==="deactivate")) return reply({error:"Auth did not return the requested status. Reload the user list and verify."},409);
    return reply({success:true, status:inactive?"deactivated":"active"});
  } catch (error) {
    console.error("Unable to change user account status",error);
    return reply({error:"Unable to change account status. Reload the user list before retrying."},500);
  }
}
