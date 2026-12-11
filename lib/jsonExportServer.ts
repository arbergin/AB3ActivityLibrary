import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin, getActiveAuthUser } from "@/lib/supabaseAdmin";

export function jsonExportError(error: string, status: number) {
  return NextResponse.json({ error }, { status, headers: { "Cache-Control": "private, no-store" } });
}

export function jsonExportResponse(body: unknown) {
  return NextResponse.json(body, { headers: { "Cache-Control": "private, no-store" } });
}

export const isExportUuid = (value: unknown): value is string =>
  typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

export async function getJsonExportCaller(request: NextRequest) {
  const authorization = request.headers.get("authorization");
  const token = authorization?.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
  if (!token) return null;
  const { data: { user }, error } = await getActiveAuthUser(token);
  if (error || !user) return null;
  const { data: profile, error: profileError } = await supabaseAdmin.from("profiles")
    .select("id, role").eq("id", user.id).maybeSingle();
  if (profileError) throw profileError;
  if (!profile) return null;
  return { id: user.id, token, isAdmin: profile.role === "admin" };
}

export async function canExportJson(caller: NonNullable<Awaited<ReturnType<typeof getJsonExportCaller>>>) {
  if (caller.isAdmin) return true;
  const { data, error } = await supabaseAdmin.from("activity_json_export_permissions")
    .select("user_id").eq("user_id", caller.id).maybeSingle();
  if (error) throw error;
  return Boolean(data);
}
