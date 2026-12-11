import { NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getJsonExportCaller, isExportUuid, jsonExportError, jsonExportResponse } from "@/lib/jsonExportServer";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const caller = await getJsonExportCaller(request);
    if (!caller) return jsonExportError("Sign in required.", 401);
    if (!caller.isAdmin) return jsonExportError("Administrator access required.", 403);
    const userIds: string[] = [];
    for (let offset = 0; ; offset += 500) {
      const { data, error } = await supabaseAdmin.from("activity_json_export_permissions")
        .select("user_id").order("user_id").range(offset, offset + 499);
      if (error) throw error;
      userIds.push(...(data ?? []).map(row => String(row.user_id)));
      if (!data || data.length < 500) break;
    }
    return jsonExportResponse({ userIds });
  } catch (error) {
    console.error("JSON export permission lookup failed", error);
    return jsonExportError("Unable to load JSON export permissions. Confirm the migration has been installed.", 500);
  }
}

export async function POST(request: NextRequest) {
  try {
    const caller = await getJsonExportCaller(request);
    if (!caller) return jsonExportError("Sign in required.", 401);
    if (!caller.isAdmin) return jsonExportError("Administrator access required.", 403);
    const body = await request.json().catch(() => null);
    if (!isExportUuid(body?.userId) || typeof body?.allowed !== "boolean") {
      return jsonExportError("A valid user ID and permission value are required.", 400);
    }
    const { data: target, error: targetError } = await supabaseAdmin.from("profiles")
      .select("id, role").eq("id", body.userId).maybeSingle();
    if (targetError) throw targetError;
    if (!target) return jsonExportError("User not found.", 404);
    if (target.role === "admin") return jsonExportError("Administrators already have JSON export access.", 400);
    const result = body.allowed
      ? await supabaseAdmin.from("activity_json_export_permissions").upsert({ user_id: target.id }, { onConflict: "user_id" })
      : await supabaseAdmin.from("activity_json_export_permissions").delete().eq("user_id", target.id);
    if (result.error) throw result.error;
    return jsonExportResponse({ allowed: body.allowed });
  } catch (error) {
    console.error("JSON export permission update failed", error);
    return jsonExportError("Unable to update JSON export permission.", 500);
  }
}
