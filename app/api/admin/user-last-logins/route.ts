import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin, getActiveAuthUser } from "@/lib/supabaseAdmin";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const reply = (body: object, status = 200) => NextResponse.json(body, {
    status, headers: { "Cache-Control": "private, no-store" },
  });
  try {
    const token = request.headers.get("authorization")?.match(/^Bearer (.+)$/i)?.[1];
    if (!token) return reply({ error: "Missing authorization token." }, 401);
    const { data: { user }, error: authError } = await getActiveAuthUser(token);
    if (authError || !user) return reply({ error: "You must be logged in." }, 401);
    const { data: profile, error: profileError } = await supabaseAdmin
      .from("profiles").select("role").eq("id", user.id).single();
    if (profileError || profile?.role !== "admin") {
      return reply({ error: "Only admins can view last login information." }, 403);
    }
    const lastLogins: Record<string, string | null> = {};
    const accountStatuses: Record<string, "active" | "deactivated"> = {};
    const perPage = 200;
    for (let page = 1; ; page++) {
      const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage });
      if (error) throw error;
      for (const account of data.users) {
        lastLogins[account.id] = account.last_sign_in_at ?? null;
        accountStatuses[account.id] = account.banned_until && Date.parse(account.banned_until)>Date.now() ? "deactivated" : "active";
      }
      if (data.users.length < perPage) break;
    }
    const lastActivities: Record<string, {at:string;area:string} | null> = {};
    let lastActivityUnavailable = false;
    try {
      for (const [id, at] of Object.entries(lastLogins)) lastActivities[id] = at ? {at,area:"Login"} : null;
      for (let offset=0;;offset+=500) {
        const {data,error}=await supabaseAdmin.from("user_last_activity").select("user_id,last_activity_at,last_activity_area").order("user_id").range(offset,offset+499);
        if (error) throw error;
        for (const row of data ?? []) {
          const previous=lastActivities[row.user_id];
          if (!previous || Date.parse(row.last_activity_at)>=Date.parse(previous.at)) lastActivities[row.user_id]={at:row.last_activity_at,area:row.last_activity_area};
        }
        if (!data || data.length<500) break;
      }
    } catch (error) {
      console.warn("Last activity unavailable; check migration 20.",error);
      lastActivityUnavailable=true;
    }
    return reply({ lastLogins,lastActivities,lastActivityUnavailable,accountStatuses });
  } catch (error) {
    console.error("Unable to retrieve last login information.", error);
    return reply({ error: "Unable to retrieve last login information." }, 500);
  }
}
