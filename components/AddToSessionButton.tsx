"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  addLibraryActivityToStandaloneSession,
  createStandaloneSession,
  getStandaloneSessions,
  type PlanningTeam,
} from "@/lib/teamPlanning";
import { emptySessionDetails } from "@/lib/sessionTactics";

type Props = { activityId: string; onMessage?: (message: string) => void; compact?: boolean };

export default function AddToSessionButton({ activityId, onMessage, compact = false }: Props) {
  const [open, setOpen] = useState(false);
  const [sessions, setSessions] = useState<PlanningTeam[]>([]);
  const [search, setSearch] = useState("");
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [addedTo, setAddedTo] = useState<PlanningTeam | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const all = await getStandaloneSessions(false);
      setSessions(all.filter(s => s.isOwner && s.isActive));
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load sessions.");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { if (open) void load(); }, [open, load]);
  useEffect(() => {
    if (!open) return;
    const onEscape = (e: KeyboardEvent) => { if (e.key === "Escape" && !busy) setOpen(false); };
    window.addEventListener("keydown", onEscape);
    return () => window.removeEventListener("keydown", onEscape);
  }, [open, busy]);

  async function attach(session: PlanningTeam) {
    if (busy) return;
    setBusy(true); setError("");
    try {
      await addLibraryActivityToStandaloneSession(session.id, activityId);
      setAddedTo(session);
      onMessage?.(`Activity added to session: ${session.name}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to add activity to session.");
    } finally { setBusy(false); }
  }

  async function createAndAttach(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || !newName.trim()) return;
    setBusy(true); setError("");
    try {
      const session = await createStandaloneSession(newName.trim(), emptySessionDetails());
      setSessions(current => [session, ...current]);
      setNewName("");
      await addLibraryActivityToStandaloneSession(session.id, activityId);
      setAddedTo(session);
      onMessage?.(`Activity added to new session: ${session.name}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to create session and add activity.");
    } finally { setBusy(false); }
  }

  const matching = sessions.filter(s => s.name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));
  return <>
    <button type="button" onClick={() => { setAddedTo(null); setError(""); setCreating(false); setSearch(""); setOpen(true); }} className={compact ? "inline-flex h-9 shrink-0 items-center justify-center whitespace-nowrap rounded-lg border border-[#0d2140] bg-white px-3 text-sm font-semibold text-[#0d2140] hover:bg-slate-50" : "rounded-lg border border-[#0d2140] bg-white px-3 py-1.5 text-sm font-semibold text-[#0d2140] hover:bg-slate-50"}>
      Add to Session
    </button>
    {open && <div className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-950/60 p-4" onMouseDown={e => { if (e.target === e.currentTarget && !busy) setOpen(false); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="add-to-session-heading" className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white p-5 shadow-2xl sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div><h2 id="add-to-session-heading" className="text-xl font-bold text-slate-900">Add to Session</h2><p className="mt-1 text-sm text-slate-600">Choose one of your sessions or create a new one.</p></div>
          <button type="button" disabled={busy} onClick={() => setOpen(false)} aria-label="Close" className="rounded-md px-2 py-1 text-2xl text-slate-600 hover:bg-slate-100">×</button>
        </div>
        {addedTo ? <div className="mt-5 space-y-4"><p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">Activity added to “{addedTo.name}”.</p><div className="flex flex-wrap justify-end gap-2"><button type="button" onClick={() => setOpen(false)} className="rounded-lg border px-4 py-2 text-sm font-semibold">Close</button><Link href={`/sessions/${addedTo.id}`} className="rounded-lg bg-[#0d2140] px-4 py-2 text-sm font-semibold text-white">Open Session</Link></div></div> : <>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3"><label htmlFor="session-search" className="text-sm font-semibold text-slate-700">Search sessions by name</label><button type="button" onClick={() => { setCreating(v => !v); setError(""); }} className="rounded-lg bg-[#0d2140] px-3 py-2 text-sm font-semibold text-white">{creating ? "Choose Existing" : "+ Create Session"}</button></div>
          {creating ? <form className="mt-4 space-y-3" onSubmit={e => void createAndAttach(e)}><label className="block text-sm font-semibold text-slate-700" htmlFor="new-session-name">Session Name</label><input id="new-session-name" autoFocus required maxLength={150} value={newName} onChange={e => setNewName(e.target.value)} placeholder="Enter session name" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"/><p className="text-xs text-slate-500">Only a name is required. You can edit the session details later.</p><button type="submit" disabled={busy || !newName.trim()} className="rounded-lg bg-[#0d2140] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Creating…" : "Create & Add Activity"}</button></form> : <><input id="session-search" autoFocus value={search} onChange={e => setSearch(e.target.value)} placeholder="Search my sessions..." className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"/><div className="mt-3 max-h-64 space-y-2 overflow-y-auto">{loading ? <p className="py-4 text-sm text-slate-500">Loading sessions...</p> : matching.length ? matching.map(s => <div key={s.id} className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-3"><span className="min-w-0 break-words text-sm font-medium text-slate-800">{s.name}</span><button type="button" disabled={busy} onClick={() => void attach(s)} className="shrink-0 rounded-lg border border-[#0d2140] px-3 py-1.5 text-sm font-semibold text-[#0d2140] hover:bg-slate-50 disabled:opacity-50">{busy ? "Adding..." : "Add"}</button></div>) : <p className="py-4 text-sm text-slate-500">{sessions.length ? "No matching sessions." : "No sessions yet. Create your first session."}</p>}</div></>}
          {error && <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          <div className="mt-5 flex justify-end"><button type="button" disabled={busy} onClick={() => setOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold">Cancel</button></div>
        </>}
      </div>
    </div>}
  </>;
}
