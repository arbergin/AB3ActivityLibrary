import { normalizeSessionDetails, type SessionDetails, type SessionVisibility } from "@/lib/sessionTactics";
import { getPublicActivityFileUrl } from "@/lib/supabaseActivities";
import { supabaseRowToActivity, type SupabaseActivityRow } from "@/types/supabaseActivity";
import { supabase } from "@/lib/supabaseClient";

export type PlanningTeam = {
  id: string;
  userId: string;
  name: string;
  kind: "team" | "session";
  sessionDetails?: SessionDetails;
  isOwner?: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type PlanningWeek = {
  id: string;
  teamId: string;
  name: string;
  objectives: string;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
};

export type PlanningPractice = {
  id: string;
  weekId: string;
  name: string;
  keyFocus: string;
  practiceDate: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
};

export type PlanningPracticeActivity = {
  id: string;
  practiceId: string;
  activityId: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
};

export type PlanningNote = {
  id: string;
  practiceId: string;
  weekId: string | null;
  afterActivityRowId: string | null;
  noteScope: "week" | "practice" | "activity";
  noteText: string;
  noteDate: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
};

type PlanningTeamRow = {
  id: string;
  user_id: string;
  name: string;
  kind: "team" | "session";
  session_details?: Partial<SessionDetails> | null;
  session_visibility?: SessionVisibility;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

type PlanningWeekRow = {
  id: string;
  team_id: string;
  name: string;
  objectives: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

type PlanningPracticeRow = {
  id: string;
  week_id: string;
  name: string;
  key_focus: string | null;
  practice_date: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

type PlanningPracticeActivityRow = {
  id: string;
  practice_id: string;
  activity_id: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

type PlanningNoteRow = {
  id: string;
  practice_id: string;
  week_id: string | null;
  after_activity_row_id: string | null;
  note_scope: "week" | "practice" | "activity";
  note_text: string;
  note_date: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

function rowToPlanningTeam(row: PlanningTeamRow): PlanningTeam {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    kind: row.kind,
    ...(row.kind === "session" ? { sessionDetails: normalizeSessionDetails({ ...row.session_details, visibility: row.session_visibility ?? "private" }) } : {}),
    isActive: row.is_active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function rowToPlanningWeek(row: PlanningWeekRow): PlanningWeek {
  return {
    id: row.id,
    teamId: row.team_id,
    name: row.name,
    objectives: row.objectives ?? "",
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function rowToPlanningPractice(row: PlanningPracticeRow): PlanningPractice {
  return {
    id: row.id,
    weekId: row.week_id,
    name: row.name,
    keyFocus: row.key_focus ?? "",
    practiceDate: row.practice_date,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function rowToPlanningPracticeActivity(
  row: PlanningPracticeActivityRow
): PlanningPracticeActivity {
  return {
    id: row.id,
    practiceId: row.practice_id,
    activityId: row.activity_id,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function rowToPlanningNote(row: PlanningNoteRow): PlanningNote {
  return {
    id: row.id,
    practiceId: row.practice_id,
    weekId: row.week_id,
    afterActivityRowId: row.after_activity_row_id,
    noteScope: row.note_scope,
    noteText: row.note_text,
    noteDate: row.note_date,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function getCurrentUserId() {
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error) {
    throw error;
  }

  if (!user) {
    throw new Error("You must be logged in to use Team Planning.");
  }

  return user.id;
}

export async function getPlanningTeams(): Promise<PlanningTeam[]> {
  const userId = await getCurrentUserId();

  const { data, error } = await supabase
    .from("planning_teams")
    .select("id, user_id, name, kind, is_active, created_at, updated_at")
    .eq("user_id", userId)
    .eq("is_active", true)
    .eq("kind", "team")
    .order("name", { ascending: true });

  if (error) throw error;

  return ((data ?? []) as PlanningTeamRow[]).map(rowToPlanningTeam);
}

/** Retrieve archived teams belonging to the current user. */
export async function getInactivePlanningTeams(): Promise<PlanningTeam[]> {
  const userId = await getCurrentUserId();
  const { data, error } = await supabase
    .from("planning_teams")
    .select("id, user_id, name, kind, is_active, created_at, updated_at")
    .eq("user_id", userId)
    .eq("is_active", false)
    .eq("kind", "team")
    .order("name", { ascending: true });

  if (error) throw error;
  return ((data ?? []) as PlanningTeamRow[]).map(rowToPlanningTeam);
}

/** Restore an archived team without changing any of its related records. */
export async function restorePlanningTeam(teamId: string): Promise<PlanningTeam> {
  const userId = await getCurrentUserId();
  const { data, error } = await supabase
    .from("planning_teams")
    .update({ is_active: true })
    .eq("id", teamId)
    .eq("user_id", userId)
    .eq("is_active", false)
    .select("id, user_id, name, kind, is_active, created_at, updated_at")
    .single();

  if (error) throw error;
  return rowToPlanningTeam(data as PlanningTeamRow);
}

/** Permanently delete only an archived team owned by the logged-in user.
 * Double-check the record before deletion, then repeat BOTH conditions in the
 * DELETE itself to protect against a restore/ownership change between calls.
 * Related planning records follow DB foreign-key rules; Library activities
 * are not deleted by this operation.
 */
export async function permanentlyDeletePlanningTeam(teamId: string): Promise<void> {
  if (!teamId.trim()) {
    throw new Error("A team must be selected before permanent deletion.");
  }

  const userId = await getCurrentUserId();
  const { data: team, error: lookupError } = await supabase
    .from("planning_teams")
    .select("id, user_id, is_active")
    .eq("id", teamId)
    .eq("user_id", userId)
    .maybeSingle();

  if (lookupError) throw lookupError;
  if (!team) {
    throw new Error("Team not found or you do not have permission to delete it.");
  }
  if (team.user_id !== userId) {
    throw new Error("You can only permanently delete your own teams.");
  }
  if (team.is_active !== false) {
    throw new Error("This team is active. Move it to Inactive Teams before permanently deleting it.");
  }

  // Keep ownership AND inactive status in the DELETE itself: the preflight
  // check alone is not sufficient if the row changes between requests.
  const { data: deletedTeam, error: deleteError } = await supabase
    .from("planning_teams")
    .delete()
    .eq("id", teamId)
    .eq("user_id", userId)
    .eq("is_active", false)
    .select("id")
    .maybeSingle();

  if (deleteError) throw deleteError;
  if (!deletedTeam) {
    throw new Error("Team was not deleted. It may have been restored or your permissions may have changed.");
  }
}

export async function getPlanningTeamById(
  teamId: string
): Promise<PlanningTeam | null> {
  const { data, error } = await supabase
    .from("planning_teams")
    .select("id, user_id, name, kind, is_active, created_at, updated_at")
    .eq("id", teamId)
    .eq("is_active", true)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;

  return rowToPlanningTeam(data as PlanningTeamRow);
}

export async function createPlanningTeam(name: string): Promise<PlanningTeam> {
  const cleanName = name.trim();
  if (!cleanName) throw new Error("Team name is required.");

  const userId = await getCurrentUserId();

  const { data, error } = await supabase
    .from("planning_teams")
    .insert({ user_id: userId, name: cleanName, kind: "team", is_active: true })
    .select("id, user_id, name, kind, is_active, created_at, updated_at")
    .single();

  if (error) throw error;
  return rowToPlanningTeam(data as PlanningTeamRow);
}

export async function renamePlanningTeam(
  teamId: string,
  name: string
): Promise<PlanningTeam> {
  const cleanName = name.trim();
  if (!cleanName) throw new Error("Team name is required.");

  const { data, error } = await supabase
    .from("planning_teams")
    .update({ name: cleanName })
    .eq("id", teamId)
    .select("id, user_id, name, kind, is_active, created_at, updated_at")
    .single();

  if (error) throw error;
  return rowToPlanningTeam(data as PlanningTeamRow);
}

/** Archive a team without deleting any related planning or player records. */
export async function deletePlanningTeam(teamId: string): Promise<void> {
  const userId = await getCurrentUserId();
  const { data, error } = await supabase
    .from("planning_teams")
    .update({ is_active: false })
    .eq("id", teamId)
    .eq("user_id", userId)
    .eq("is_active", true)
    .select("id")
    .single();

  if (error) throw error;
  if (!data) throw new Error("Team could not be archived.");
}

async function getNextSortOrder(
  table: "planning_weeks" | "planning_practices" | "planning_practice_activities",
  foreignKey: "team_id" | "week_id" | "practice_id",
  foreignId: string
) {
  const { data, error } = await supabase
    .from(table)
    .select("sort_order")
    .eq(foreignKey, foreignId)
    .order("sort_order", { ascending: false })
    .limit(1);

  if (error) throw error;

  const currentMax = data?.[0]?.sort_order ?? -1;
  return currentMax + 1;
}

export async function getPlanningWeeks(
  teamId: string
): Promise<PlanningWeek[]> {
  const { data, error } = await supabase
    .from("planning_weeks")
    .select("id, team_id, name, objectives, sort_order, created_at, updated_at")
    .eq("team_id", teamId)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) throw error;

  return ((data ?? []) as PlanningWeekRow[]).map(rowToPlanningWeek);
}

export async function createPlanningWeek(
  teamId: string,
  name = "New Week"
): Promise<PlanningWeek> {
  const sortOrder = await getNextSortOrder(
    "planning_weeks",
    "team_id",
    teamId
  );

  const { data, error } = await supabase
    .from("planning_weeks")
    .insert({
      team_id: teamId,
      name: name.trim() || "New Week",
      sort_order: sortOrder,
    })
    .select("id, team_id, name, objectives, sort_order, created_at, updated_at")
    .single();

  if (error) throw error;

  return rowToPlanningWeek(data as PlanningWeekRow);
}

export async function renamePlanningWeek(
  weekId: string,
  name: string
): Promise<PlanningWeek> {
  const cleanName = name.trim();
  if (!cleanName) throw new Error("Week name is required.");

  const { data, error } = await supabase
    .from("planning_weeks")
    .update({ name: cleanName })
    .eq("id", weekId)
    .select("id, team_id, name, objectives, sort_order, created_at, updated_at")
    .single();

  if (error) throw error;
  return rowToPlanningWeek(data as PlanningWeekRow);
}

export async function updatePlanningWeekObjectives(
  weekId: string,
  objectives: string
): Promise<PlanningWeek> {
  const { data, error } = await supabase
    .from("planning_weeks")
    .update({ objectives: objectives.trim() || null })
    .eq("id", weekId)
    .select("id, team_id, name, objectives, sort_order, created_at, updated_at")
    .single();

  if (error) throw error;

  return rowToPlanningWeek(data as PlanningWeekRow);
}

export async function deletePlanningWeek(weekId: string): Promise<void> {
  const { error } = await supabase
    .from("planning_weeks")
    .delete()
    .eq("id", weekId);

  if (error) throw error;
}

export async function getPlanningPractices(
  weekIds: string[]
): Promise<PlanningPractice[]> {
  if (weekIds.length === 0) return [];

  const { data, error } = await supabase
    .from("planning_practices")
    .select("id, week_id, name, key_focus, practice_date, sort_order, created_at, updated_at")
    .in("week_id", weekIds)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) throw error;

  return ((data ?? []) as PlanningPracticeRow[]).map(rowToPlanningPractice);
}

export async function createPlanningPractice(
  weekId: string,
  name = "New Practice"
): Promise<PlanningPractice> {
  const sortOrder = await getNextSortOrder(
    "planning_practices",
    "week_id",
    weekId
  );

  const { data, error } = await supabase
    .from("planning_practices")
    .insert({
      week_id: weekId,
      name: name.trim() || "New Practice",
      sort_order: sortOrder,
    })
    .select("id, week_id, name, key_focus, practice_date, sort_order, created_at, updated_at")
    .single();

  if (error) throw error;
  return rowToPlanningPractice(data as PlanningPracticeRow);
}

export async function renamePlanningPractice(
  practiceId: string,
  name: string
): Promise<PlanningPractice> {
  const cleanName = name.trim();
  if (!cleanName) throw new Error("Practice name is required.");

  const { data, error } = await supabase
    .from("planning_practices")
    .update({ name: cleanName })
    .eq("id", practiceId)
    .select("id, week_id, name, key_focus, practice_date, sort_order, created_at, updated_at")
    .single();

  if (error) throw error;
  return rowToPlanningPractice(data as PlanningPracticeRow);
}

export async function updatePlanningPracticeKeyFocus(
  practiceId: string,
  keyFocus: string
): Promise<PlanningPractice> {
  const { data, error } = await supabase
    .from("planning_practices")
    .update({ key_focus: keyFocus.trim() || null })
    .eq("id", practiceId)
    .select("id, week_id, name, key_focus, practice_date, sort_order, created_at, updated_at")
    .single();

  if (error) throw error;

  return rowToPlanningPractice(data as PlanningPracticeRow);
}

export async function updatePlanningPracticeDate(practiceId: string, practiceDate: string | null): Promise<PlanningPractice> {
  const { data, error } = await supabase.from("planning_practices")
    .update({ practice_date: practiceDate || null }).eq("id", practiceId)
    .select("id, week_id, name, key_focus, practice_date, sort_order, created_at, updated_at").single();
  if (error) throw error;
  return rowToPlanningPractice(data as PlanningPracticeRow);
}

export async function deletePlanningPractice(
  practiceId: string
): Promise<void> {
  const { error } = await supabase
    .from("planning_practices")
    .delete()
    .eq("id", practiceId);

  if (error) throw error;
}

export async function getPlanningPracticeActivities(
  practiceIds: string[]
): Promise<PlanningPracticeActivity[]> {
  if (practiceIds.length === 0) return [];

  const { data, error } = await supabase
    .from("planning_practice_activities")
    .select("id, practice_id, activity_id, sort_order, created_at, updated_at")
    .in("practice_id", practiceIds)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) throw error;

  return ((data ?? []) as PlanningPracticeActivityRow[]).map(
    rowToPlanningPracticeActivity
  );
}

export async function createPlanningActivitySlot(
  practiceId: string
): Promise<PlanningPracticeActivity> {
  const sortOrder = await getNextSortOrder(
    "planning_practice_activities",
    "practice_id",
    practiceId
  );

  const { data, error } = await supabase
    .from("planning_practice_activities")
    .insert({
      practice_id: practiceId,
      activity_id: null,
      sort_order: sortOrder,
    })
    .select("id, practice_id, activity_id, sort_order, created_at, updated_at")
    .single();

  if (error) throw error;

  return rowToPlanningPracticeActivity(data as PlanningPracticeActivityRow);
}

export async function assignActivityToPlanningRow(
  rowId: string,
  activityId: string
): Promise<PlanningPracticeActivity> {
  const { data, error } = await supabase
    .from("planning_practice_activities")
    .update({ activity_id: activityId })
    .eq("id", rowId)
    .select("id, practice_id, activity_id, sort_order, created_at, updated_at")
    .single();

  if (error) throw error;

  return rowToPlanningPracticeActivity(
    data as PlanningPracticeActivityRow
  );
}

export async function clearActivityFromPlanningRow(
  rowId: string
): Promise<PlanningPracticeActivity> {
  const { data, error } = await supabase
    .from("planning_practice_activities")
    .update({ activity_id: null })
    .eq("id", rowId)
    .select("id, practice_id, activity_id, sort_order, created_at, updated_at")
    .single();

  if (error) throw error;

  return rowToPlanningPracticeActivity(
    data as PlanningPracticeActivityRow
  );
}

export async function getPlanningNotes(
  practiceIds: string[]
): Promise<PlanningNote[]> {
  if (practiceIds.length === 0) return [];

  const { data, error } = await supabase
    .from("planning_notes")
    .select(
      "id, practice_id, week_id, after_activity_row_id, note_scope, note_text, note_date, sort_order, created_at, updated_at"
    )
    .in("practice_id", practiceIds)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) throw error;

  return ((data ?? []) as PlanningNoteRow[]).map(rowToPlanningNote);
}

export async function createPlanningNote(
  practiceId: string,
  afterActivityRowId: string | null,
  noteScope: "week" | "practice" | "activity",
  weekId: string | null = null
): Promise<PlanningNote> {
  const { data: existing, error: existingError } = await supabase
    .from("planning_notes")
    .select("sort_order")
    .eq("practice_id", practiceId)
    .order("sort_order", { ascending: false })
    .limit(1);

  if (existingError) throw existingError;

  const sortOrder = (existing?.[0]?.sort_order ?? -1) + 1;

  const { data, error } = await supabase
    .from("planning_notes")
    .insert({
      practice_id: practiceId,
      week_id: weekId,
      after_activity_row_id: afterActivityRowId,
      note_scope: noteScope,
      note_text: "",
      sort_order: sortOrder,
    })
    .select(
      "id, practice_id, week_id, after_activity_row_id, note_scope, note_text, note_date, sort_order, created_at, updated_at"
    )
    .single();

  if (error) throw error;

  return rowToPlanningNote(data as PlanningNoteRow);
}

export async function updatePlanningNote(
  noteId: string,
  noteText: string,
  noteDate?: string | null
): Promise<PlanningNote> {
  const updates = noteDate === undefined ? { note_text: noteText } : { note_text: noteText, note_date: noteDate };
  const { data, error } = await supabase
    .from("planning_notes")
    .update(updates)
    .eq("id", noteId)
    .select(
      "id, practice_id, week_id, after_activity_row_id, note_scope, note_text, note_date, sort_order, created_at, updated_at"
    )
    .single();

  if (error) throw error;

  return rowToPlanningNote(data as PlanningNoteRow);
}

export async function deletePlanningNote(noteId: string): Promise<void> {
  const { error } = await supabase
    .from("planning_notes")
    .delete()
    .eq("id", noteId);

  if (error) throw error;
}

export async function deletePlanningPracticeActivity(
  rowId: string
): Promise<void> {
  const { error } = await supabase
    .from("planning_practice_activities")
    .delete()
    .eq("id", rowId);

  if (error) throw error;
}
export type PlanningPracticeOrderUpdate = {
  id: string;
  weekId: string;
  sortOrder: number;
};

export type PlanningActivityOrderUpdate = {
  id: string;
  practiceId: string;
  sortOrder: number;
};

/**
 * Persists practice ordering, including moves between weeks. Week-level notes
 * are re-anchored to the final practice in their week so they continue to
 * render in the correct location after a reorder.
 */
export async function reorderPlanningPractices(
  updates: PlanningPracticeOrderUpdate[]
): Promise<void> {
  if (updates.length === 0) return;

  const results = await Promise.all(
    updates.map((update) =>
      supabase
        .from("planning_practices")
        .update({
          week_id: update.weekId,
          sort_order: update.sortOrder,
        })
        .eq("id", update.id)
    )
  );

  const failed = results.find((result) => result.error);
  if (failed?.error) throw failed.error;

  const finalPracticeByWeek = new Map<string, PlanningPracticeOrderUpdate>();

  for (const update of updates) {
    const current = finalPracticeByWeek.get(update.weekId);
    if (!current || update.sortOrder > current.sortOrder) {
      finalPracticeByWeek.set(update.weekId, update);
    }
  }

  const noteResults = await Promise.all(
    Array.from(finalPracticeByWeek.entries()).map(([weekId, lastPractice]) =>
      supabase
        .from("planning_notes")
        .update({ practice_id: lastPractice.id })
        .eq("note_scope", "week")
        .eq("week_id", weekId)
    )
  );

  const failedNoteUpdate = noteResults.find((result) => result.error);
  if (failedNoteUpdate?.error) throw failedNoteUpdate.error;
}

/**
 * Persists activity-row ordering, including moves between practices. Notes
 * attached to an activity row follow that row into its destination practice.
 */
export async function reorderPlanningPracticeActivities(
  updates: PlanningActivityOrderUpdate[]
): Promise<void> {
  if (updates.length === 0) return;

  const results = await Promise.all(
    updates.map((update) =>
      supabase
        .from("planning_practice_activities")
        .update({
          practice_id: update.practiceId,
          sort_order: update.sortOrder,
        })
        .eq("id", update.id)
    )
  );

  const failed = results.find((result) => result.error);
  if (failed?.error) throw failed.error;

  const noteResults = await Promise.all(
    updates.map((update) =>
      supabase
        .from("planning_notes")
        .update({ practice_id: update.practiceId })
        .eq("note_scope", "activity")
        .eq("after_activity_row_id", update.id)
    )
  );

  const failedNoteUpdate = noteResults.find((result) => result.error);
  if (failedNoteUpdate?.error) throw failedNoteUpdate.error;
}


export type PlanningNotePlacementUpdate = {
  noteId: string;
  practiceId: string;
  weekId: string | null;
  afterActivityRowId: string | null;
  noteScope: "week" | "practice" | "activity";
  sortOrder: number;
};

/** Moves a note to a new week, practice, or activity placement. */
export async function movePlanningNote(
  update: PlanningNotePlacementUpdate
): Promise<PlanningNote> {
  const { data, error } = await supabase
    .from("planning_notes")
    .update({
      practice_id: update.practiceId,
      week_id: update.weekId,
      after_activity_row_id: update.afterActivityRowId,
      note_scope: update.noteScope,
      sort_order: update.sortOrder,
    })
    .eq("id", update.noteId)
    .select(
      "id, practice_id, week_id, after_activity_row_id, note_scope, note_text, note_date, sort_order, created_at, updated_at"
    )
    .single();

  if (error) throw error;
  return rowToPlanningNote(data as PlanningNoteRow);
}

/** Standalone sessions use the existing planning hierarchy, without an associated team. */
export async function getStandaloneSessions(includeArchived = false, search = ""): Promise<PlanningTeam[]> {
  const userId = await getCurrentUserId();
  const { data, error } = await (search.trim() ? supabase.rpc("ab3_search_sessions", {p_search:search.trim()}) : supabase.rpc("ab3_list_sessions"));
  if (error) throw error;
  return ((data ?? []) as PlanningTeamRow[]).filter(row=>includeArchived||row.is_active).map(row=>({...rowToPlanningTeam(row),isOwner:row.user_id===userId}));
}

export async function getStandaloneSessionBundle(id: string) {
  const userId = await getCurrentUserId();
  const { data, error } = await supabase.rpc("ab3_session_bundle", { p_id:id });
  if (error) throw error;
  const bundle = data as {team:PlanningTeamRow;weeks:PlanningWeekRow[];practices:PlanningPracticeRow[];activityRows:PlanningPracticeActivityRow[];notes:PlanningNoteRow[];activities:SupabaseActivityRow[]};
  return {
    team:{...rowToPlanningTeam(bundle.team),isOwner:bundle.team.user_id===userId},
    weeks:bundle.weeks.map(rowToPlanningWeek), practices:bundle.practices.map(rowToPlanningPractice),
    activityRows:bundle.activityRows.map(rowToPlanningPracticeActivity), notes:bundle.notes.map(rowToPlanningNote),
    activities:bundle.activities.map(row=>({...supabaseRowToActivity(row),previewDataUrl:getPublicActivityFileUrl(row.file_path??undefined,row.file_bucket)})),
  };
}

export async function copyStandaloneSession(id:string):Promise<string> {
  const {data:{session},error}=await supabase.auth.getSession();
  if(error)throw error;
  if(!session)throw new Error("Login required.");
  const response=await fetch("/api/sessions/copy",{method:"POST",headers:{"Content-Type":"application/json",Authorization:`Bearer ${session.access_token}`},body:JSON.stringify({sessionId:id})});
  const result=await response.json();
  if(!response.ok||!result.id)throw new Error(result.error??"Unable to copy session.");
  return result.id;
}

export async function createStandaloneSession(name: string, details: SessionDetails): Promise<PlanningTeam> {
  const cleanName = name.trim();
  if (!cleanName) throw new Error("Session name is required.");
  const userId = await getCurrentUserId();
  const { data, error } = await supabase
    .from("planning_teams")
    .insert({ user_id: userId, name: cleanName, kind: "session", is_active: true, session_details: normalizeSessionDetails(details), session_visibility: normalizeSessionDetails(details).visibility })
    .select("id, user_id, name, kind, is_active, created_at, updated_at, session_details, session_visibility")
    .single();
  if (error) throw error;
  return {...rowToPlanningTeam(data as PlanningTeamRow),isOwner:true};
}

export async function updateStandaloneSession(id: string, name: string, details: SessionDetails): Promise<PlanningTeam> {
  const cleanName = name.trim();
  if (!cleanName) throw new Error("Session name is required.");
  const userId = await getCurrentUserId();
  const { data, error } = await supabase
    .from("planning_teams")
    .update({ name: cleanName, session_details: normalizeSessionDetails(details), session_visibility: normalizeSessionDetails(details).visibility })
    .eq("id", id)
    .eq("user_id", userId)
    .eq("kind", "session")
    .eq("is_active", true)
    .select("id, user_id, name, kind, is_active, created_at, updated_at, session_details, session_visibility")
    .single();
  if (error) throw error;
  return {...rowToPlanningTeam(data as PlanningTeamRow),isOwner:true};
}

/** Archive, preserving all weeks, practices, notes and linked library activities. */
export async function archiveStandaloneSession(id: string): Promise<void> {
  const userId = await getCurrentUserId();
  const { data, error } = await supabase
    .from("planning_teams")
    .update({ is_active: false })
    .eq("id", id)
    .eq("user_id", userId)
    .eq("kind", "session").eq("is_active", true).select("id").maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("Session could not be archived.");
}

export async function getStandaloneSessionById(id: string): Promise<PlanningTeam | null> {
  return (await getStandaloneSessionBundle(id)).team;
}

/** Only the owner can restore or permanently delete an archived session. */
export async function restoreStandaloneSession(id: string): Promise<PlanningTeam> {
  const userId = await getCurrentUserId();
  const { data, error } = await supabase.from("planning_teams")
    .update({ is_active: true })
    .eq("id", id).eq("user_id", userId).eq("kind", "session").eq("is_active", false)
    .select("id, user_id, name, kind, is_active, created_at, updated_at, session_details, session_visibility").maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("Archived session could not be restored.");
  return {...rowToPlanningTeam(data as PlanningTeamRow),isOwner:true};
}

export async function permanentlyDeleteStandaloneSession(id: string): Promise<void> {
  const userId = await getCurrentUserId();
  // Delete the planning parent only, never the referenced library activities.
  // The existing planning foreign keys handle dependent records atomically.
  const { data, error } = await supabase.from("planning_teams").delete()
    .eq("id", id).eq("user_id", userId).eq("kind", "session").eq("is_active", false)
    .select("id").maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("Session was not deleted. It may have been restored or your permissions may have changed.");
}

/** Attach an existing library activity to an owned, active standalone session. */
export async function addLibraryActivityToStandaloneSession(sessionId: string, activityId: string): Promise<void> {
  const userId = await getCurrentUserId();
  const { data: session, error: sessionError } = await supabase
    .from("planning_teams")
    .select("id")
    .eq("id", sessionId)
    .eq("user_id", userId)
    .eq("kind", "session")
    .eq("is_active", true)
    .maybeSingle();
  if (sessionError) throw sessionError;
  if (!session) throw new Error("Session not found or you cannot edit it.");

  const { data: activity, error: activityError } = await supabase
    .from("activities").select("id").eq("id", activityId).maybeSingle();
  if (activityError) throw activityError;
  if (!activity) throw new Error("This activity is not available in the online library.");

  const bundle = await getStandaloneSessionBundle(sessionId);
  if (bundle.activityRows.some(row => row.activityId === activityId)) {
    throw new Error("This activity is already in that session.");
  }
  const practice = bundle.practices[0] ?? await (async () => {
    const week = bundle.weeks[0] ?? await createPlanningWeek(sessionId, "Session");
    return createPlanningPractice(week.id, "Session");
  })();
  const slot = await createPlanningActivitySlot(practice.id);
  try {
    await assignActivityToPlanningRow(slot.id, activityId);
  } catch (error) {
    // Do not leave an empty slot in the destination session after a failed attachment.
    await supabase.from("planning_practice_activities").delete().eq("id", slot.id);
    throw error;
  }
}
