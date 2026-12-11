"use client";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";

// Only coarse areas are recorded, never URL IDs, query strings, input or note text.
function activityArea(path: string): string | null {
  if (path === "/") return "Dashboard";
  const root = path.split("/")[1];
  if (root === "activity") return path.endsWith("/edit") ? "Activity Creator" : "Activity Library";
  if (root === "team-planning") return path.includes("/games") ? "Game Planning" : path.includes("/players") ? "Player Profiles" : "Team Planning";
  return ({ create:"Activity Creator", search:"Search", "my-activities":"My Activities", sessions:"Sessions", curriculum:"Curriculum", "training-plans":"Training Plans", settings:"Settings", account:"Account", import:"Import Activities", "reset-password":"Password Management", "update-password":"Password Management", subscription:"Subscription", about:"About" } as Record<string,string>)[root] ?? null;
}
export default function UserLastActivityTracker() {
  const pathname = usePathname();
  const lastAttempt = useRef(0);
  const inFlight = useRef(false);
  useEffect(() => {
    const area = activityArea(pathname ?? "");
    if (!area) return;
    let disposed = false;
    async function record() {
      if (disposed || document.visibilityState !== "visible" || inFlight.current || Date.now()-lastAttempt.current<60_000) return;
      inFlight.current=true;
      lastAttempt.current=Date.now();
      try {
        const {data} = await supabase.auth.getSession();
        if (disposed) { lastAttempt.current=0; return; }
        if (!data.session || document.visibilityState !== "visible") return;
        const {error} = await supabase.rpc("ab3_record_last_activity", {p_area:area});
        if (error) console.warn("Last activity tracking unavailable", error.code);
      } catch { /* Telemetry must never interrupt coaching work. */ }
      finally { inFlight.current=false; }
    }
    function interact(event: Event) { if (event.isTrusted) void record(); }
    // Navigation counts only in a visible tab. No interval or idle heartbeat.
    void record();
    const events = ["pointerdown", "keydown", "wheel", "touchstart", "input", "pointermove"] as const;
    function drag(event: Event) { if ((event as PointerEvent).buttons) interact(event); }
    for (const type of events) window.addEventListener(type,type==="pointermove"?drag:interact,{capture:true,passive:true});
    return () => { disposed=true; for (const type of events) window.removeEventListener(type,type==="pointermove"?drag:interact,true); };
  }, [pathname]);
  return null;
}
