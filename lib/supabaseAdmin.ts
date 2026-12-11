import "server-only";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl) {
  throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL environment variable.");
}

if (!supabaseServiceRoleKey) {
  throw new Error("Missing SUPABASE_SERVICE_ROLE_KEY environment variable.");
}

export const supabaseAdmin = createClient(supabaseUrl, supabaseServiceRoleKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});
/** A verified access token alone is insufficient: an already-issued JWT may
 * outlive an account ban. Always consult the current Auth account record. */
export async function getActiveAuthUser(accessToken: string) {
  const result = await supabaseAdmin.auth.getUser(accessToken);
  if (result.error || !result.data.user) return result;
  const current = await supabaseAdmin.auth.admin.getUserById(result.data.user.id);
  if (current.error || !current.data.user) return { data: { user: null }, error: current.error };
  if (current.data.user.banned_until && Date.parse(current.data.user.banned_until) > Date.now()) {
    return { data: { user: null }, error: null };
  }
  return { data: { user: current.data.user }, error: null };
}
