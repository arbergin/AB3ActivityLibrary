import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { canExportJson, getJsonExportCaller, isExportUuid, jsonExportError, jsonExportResponse } from "@/lib/jsonExportServer";
import type { SupabaseActivityRow } from "@/types/supabaseActivity";

export const dynamic = "force-dynamic";

// Check on every menu opening; the actual export independently rechecks access.
export async function GET(request: NextRequest) {
  try {
    const caller = await getJsonExportCaller(request);
    if (!caller) return jsonExportError("Sign in required.", 401);
    return jsonExportResponse({ allowed: await canExportJson(caller) });
  } catch (error) {
    console.error("JSON export availability failed", error);
    return jsonExportError("Unable to check JSON export access.", 500);
  }
}

export async function POST(request: NextRequest) {
  try {
    const caller = await getJsonExportCaller(request);
    if (!caller) return jsonExportError("Sign in required.", 401);
    if (!await canExportJson(caller)) return jsonExportError("JSON export is not enabled for your account.", 403);
    const body = await request.json().catch(() => null);
    if (!isExportUuid(body?.activityId)) return jsonExportError("A saved activity ID is required.", 400);
    // Use the caller's JWT, NOT the service role, for all activity reads.
    // Existing activity RLS continues to enforce ownership and club visibility.
    const scoped = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      global: { headers: { Authorization: `Bearer ${caller.token}` } },
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    const { data, error } = await scoped.from("activities")
      .select("id,activity_name,activity_details,field_location,game_phase,category,positions_involved,number_of_players,creator_state,hidden,file_name,file_type,file_path,file_bucket")
      .eq("id", body.activityId).maybeSingle();
    if (error) throw error;
    if (!data) return jsonExportError("Activity not found or not accessible.", 404);
    const row = data as Pick<SupabaseActivityRow, "id"|"activity_name"|"activity_details"|"field_location"|"game_phase"|"category"|"positions_involved"|"number_of_players"|"creator_state"|"hidden"|"file_name"|"file_type"|"file_path"|"file_bucket">;
    if (row.hidden && !caller.isAdmin) return jsonExportError("Activity not found or not accessible.", 404);
    const state = row.creator_state;
    const frameCount = state ? ("frames" in state && Array.isArray(state.frames) ? state.frames.length : 1) : 0;
    // Preserve the original coordinate system, object identities, all frames and timings.
    // File-only imports have no editable geometry; provide their original diagram reference.
    const sourceFile = !state && row.file_path ? {
      name: row.file_name, contentType: row.file_type,
      url: scoped.storage.from(row.file_bucket || "activity-files").getPublicUrl(row.file_path).data.publicUrl,
    } : undefined;
    const payload = {
      exportFormat: "ab3-activity-json", exportVersion: 1,
      activityId: row.id, activityName: row.activity_name,
      activityDetails: row.activity_details ?? "", fieldLocation: row.field_location ?? "",
      gamePhase: row.game_phase ?? "", category: row.category ?? "",
      positionsInvolved: row.positions_involved ?? "", numberOfPlayers: row.number_of_players ?? "",
      activityType: frameCount > 1 ? "animation" : "static", frameCount,
      creatorState: state ?? null, ...(sourceFile ? { sourceFile } : {}),
    };
    const filename = (row.activity_name || "activity").replace(/[^a-z0-9_-]+/gi, "_").slice(0, 120) || "activity";
    return new NextResponse(JSON.stringify(payload, null, 2), {
      headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": `attachment; filename="${filename}.json"`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
    });
  } catch (error) {
    console.error("Activity JSON export failed", error);
    return jsonExportError("Unable to export this activity as JSON.", 500);
  }
}
