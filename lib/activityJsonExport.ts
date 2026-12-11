import { supabase } from "@/lib/supabaseClient";

async function authorizedRequest(path: string, options: RequestInit = {}) {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Sign in required.");
  const response = await fetch(path, { ...options, cache: "no-store", headers: {
    Authorization: `Bearer ${token}`, "Content-Type": "application/json",
  } });
  if (!response.ok) {
    const result = await response.json().catch(() => null);
    throw new Error(result?.error || "JSON export request failed.");
  }
  return response;
}

export async function checkActivityJsonExportPermission(): Promise<boolean> {
  const response = await authorizedRequest("/api/activity/json-export");
  return (await response.json()).allowed === true;
}

export async function listActivityJsonExportPermissions(): Promise<string[]> {
  const response = await authorizedRequest("/api/admin/json-export-permissions");
  return (await response.json()).userIds;
}

export async function setActivityJsonExportPermission(userId: string, allowed: boolean) {
  await authorizedRequest("/api/admin/json-export-permissions", {
    method: "POST", body: JSON.stringify({ userId, allowed }),
  });
}

export async function downloadActivityJson(activityId: string, activityName: string) {
  const response = await authorizedRequest("/api/activity/json-export", {
    method: "POST", body: JSON.stringify({ activityId }),
  });
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = `${activityName.replace(/[^a-z0-9_-]+/gi, "_").slice(0, 120) || "activity"}.json`;
  document.body.appendChild(link);
  try { link.click(); } finally { link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
}
