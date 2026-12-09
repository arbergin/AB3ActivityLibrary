import data from "@/lib/trainingPlansData.json";
import { supabase } from "@/lib/supabaseClient";
import { getPublicActivityFileUrl } from "@/lib/supabaseActivities";
import { supabaseRowToActivity, type SupabaseActivityRow } from "@/types/supabaseActivity";
import type { Activity } from "@/types/activity";
import { getPlanningTeams, getPlanningWeeks, createPlanningWeek, updatePlanningWeekObjectives, createPlanningPractice, updatePlanningPracticeKeyFocus, deletePlanningPractice, deletePlanningWeek } from "@/lib/teamPlanning";

export const AGES = ["U8", "U9", "U10", "U11", "U12", "U13"] as const;
export type Age = typeof AGES[number];
export type TrainingSession = typeof data.sessions[number];
export type TrainingAssignment = TrainingSession["activities"][number];
export const trainingSessions = data.sessions;
export const sessionKey = (s: TrainingSession) => `${s.age_group}-${s.week}-${s.practice}`;
export function getTrainingSessions(age: Age, frequency: 1 | 2) {
  return trainingSessions.filter(s => s.age_group === age && s.practice <= frequency).sort((a,b) => a.week-b.week || a.practice-b.practice);
}
export function errorText(error: unknown) {
  return error instanceof Error ? error.message : typeof error === "object" && error !== null && "message" in error ? String(error.message) : String(error);
}
export async function loadTrainingActivities(sessions: TrainingSession[]): Promise<Record<string, Activity>> {
  const ids = [...new Set(sessions.flatMap(s => s.activities.map(a => a.activity_id)))];
  const result: Record<string, Activity> = {};
  for (let i=0;i<ids.length;i+=12) {
    const {data: rows,error} = await supabase.from("activities").select("*").in("id",ids.slice(i,i+12)).eq("is_curriculum_activity",true).eq("hidden",false);
    if(error) throw error;
    for(const row of (rows ?? []) as SupabaseActivityRow[]) {
      const activity = supabaseRowToActivity(row);
      activity.previewDataUrl = getPublicActivityFileUrl(row.file_path || undefined,row.file_bucket || "activity-files");
      result[activity.id] = activity;
    }
  }
  return result;
}
export function missingAssignments(sessions: TrainingSession[], records: Record<string,Activity>) {
  return sessions.flatMap(s => s.activities).filter(a => !records[a.activity_id] || records[a.activity_id].curriculumTemplateKey !== a.curriculum_template_key);
}
// Uses the existing authenticated Team Planning tables and policies. No service key or new schema.
// Copies append only; existing weeks/practices are never overwritten. On error, compensate for new rows.
export async function copyTrainingSessions(teamId: string, destinationWeekId: string | null, sessions: TrainingSession[]) {
  if(!sessions.length || (destinationWeekId && sessions.length!==1)) throw new Error("Invalid copy selection.");
  const teams = await getPlanningTeams();
  if(!teams.some(t=>t.id===teamId)) throw new Error("Choose an active team you own.");
  const weeks = await getPlanningWeeks(teamId);
  if(destinationWeekId && !weeks.some(w=>w.id===destinationWeekId)) throw new Error("Destination week is unavailable.");
  const records = await loadTrainingActivities(sessions);
  if(missingAssignments(sessions,records).length) throw new Error("One or more official activities are unavailable. Nothing was copied.");
  const createdWeeks: string[] = [];
  const createdPractices: string[] = [];
  const byWeek = new Map<number,string>();
  try {
    for(const s of sessions) {
      let weekId = destinationWeekId || byWeek.get(s.week);
      if(!weekId) {
        const week = await createPlanningWeek(teamId, `${s.age_group} Training Plan — Week ${s.week}`);
        weekId=week.id; createdWeeks.push(weekId); byWeek.set(s.week,weekId);
        await updatePlanningWeekObjectives(weekId,s.weekly_theme);
      }
      const practice = await createPlanningPractice(weekId,`Practice ${s.practice} — ${s.practice_focus}`);
      createdPractices.push(practice.id);
      await updatePlanningPracticeKeyFocus(practice.id,`${s.session_objective} (90 minutes; 20 / 30 / 30 minutes plus 10 minutes breaks)`);
      const {error} = await supabase.from("planning_practice_activities").insert(s.activities.map((a,i)=>({practice_id:practice.id,activity_id:a.activity_id,sort_order:i})));
      if(error) throw error;
      // Preserve coaching guidance as an undated, system-generated practice note.
      const {error:noteError} = await supabase.from("planning_notes").insert({practice_id:practice.id,week_id:null,after_activity_row_id:null,note_scope:"practice",note_text:`Coaching points:\n${s.coaching_points}\n\nGuided discovery:\n${s.guided_question}\n\nFinal play:\n${s.final_play_note}`,sort_order:0});
      if(noteError) throw noteError;
    }
  } catch(error) {
    const cleanupErrors: string[] = [];
    for(const id of createdPractices.reverse()) { try { await deletePlanningPractice(id); } catch(e) { cleanupErrors.push(errorText(e)); } }
    for(const id of createdWeeks.reverse()) { try { await deletePlanningWeek(id); } catch(e) { cleanupErrors.push(errorText(e)); } }
    throw new Error(`${errorText(error)} ${cleanupErrors.length ? "Cleanup was incomplete; inspect Team Planning before retrying." : "Newly created rows were rolled back."}`);
  }
}
