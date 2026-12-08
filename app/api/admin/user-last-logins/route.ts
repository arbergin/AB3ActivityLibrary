import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const reply = (body: object, status = 200) => NextResponse.json(body, {
    status, headers: { "Cache-Control": "private, no-store" },
  });
  try {
    const token = request.headers.get("authorization")?.match(/^Bearer (.+)$/i)?.[1];
    if (!token) return reply({ error: "Missing authorization token." }, 401);
    const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(token);
    if (authError || !user) return reply({ error: "You must be logged in." }, 401);
    const { data: profile, error: profileError } = await supabaseAdmin
      .from("profiles").select("role").eq("id", user.id).single();
    if (profileError || profile?.role !== "admin") {
      return reply({ error: "Only admins can view last login information." }, 403);
    }
    const lastLogins: Record<string, string | null> = {};
    const perPage = 200;
    for (let page = 1; ; page++) {
      const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage });
      if (error) throw error;
      for (const account of data.users) {
        lastLogins[account.id] = account.last_sign_in_at ?? null;
      }
      if (data.users.length < perPage) break;
    }
    return reply({ lastLogins });
  } catch (error) {
    console.error("Unable to retrieve last login information.", error);
    return reply({ error: "Unable to retrieve last login information." }, 500);
  }
}
