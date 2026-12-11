"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabaseClient";
import { ensureUserProfile } from "@/lib/userProfile";

type ProtectedPageProps = {
  children: React.ReactNode;
};

const AUTH_TIMEOUT_MS = 10000;

function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  message: string,
): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => {
      window.setTimeout(() => {
        reject(new Error(message));
      }, timeoutMs);
    }),
  ]);
}

export default function ProtectedPage({ children }: ProtectedPageProps) {
  const router = useRouter();
  const pathname = usePathname();

  const [user, setUser] = useState<User | null>(null);
  const [hasCheckedAuth, setHasCheckedAuth] = useState(false);
  const [accessError,setAccessError]=useState(false);

  // Prevent an older async auth check from overwriting a newer one.
  const authCheckIdRef = useRef(0);

  useEffect(() => {
    let isMounted = true;

    async function finishAuthCheck(session: Session | null) {
      const checkId = ++authCheckIdRef.current;
      const sessionUser = session?.user ?? null;

      if (!sessionUser) {
        if (isMounted && checkId === authCheckIdRef.current) {
          setUser(null);
          setHasCheckedAuth(true);
          router.replace("/login");
        }
        return;
      }

      // Check the database, not just the cached Auth session. The pre-request
      // guard rejects a still-valid JWT belonging to a deactivated account.
      try {
        const {data:active,error}=await withTimeout(Promise.resolve(supabase.rpc("ab3_account_is_active")),AUTH_TIMEOUT_MS,"Timed out checking account status.");
        if (!isMounted || checkId!==authCheckIdRef.current) return;
        if (active===false || error?.code==="42501") {
          setUser(null);setHasCheckedAuth(true);setAccessError(false);
          void supabase.auth.signOut({scope:"local"}).catch(()=>{});
          router.replace("/login");return;
        }
        if (error || active!==true) throw error || new Error("Account status unavailable");
        setAccessError(false);
      } catch(error) {
        console.error("Unable to verify account status",error);
        if (isMounted && checkId===authCheckIdRef.current) {setUser(null);setHasCheckedAuth(true);setAccessError(true);}
        return;
      }
      try {
        const profile = await withTimeout(
          ensureUserProfile(sessionUser),
          AUTH_TIMEOUT_MS,
          "Timed out while checking the user profile.",
        );

        if (!isMounted || checkId !== authCheckIdRef.current) {
          return;
        }

        if (
          profile.must_change_password &&
          pathname !== "/reset-password"
        ) {
          setUser(sessionUser);
          setHasCheckedAuth(true);
          router.replace("/reset-password");
          return;
        }
      } catch (error) {
        // A profile lookup failure should not leave the app permanently
        // stuck on "Checking login...".
        console.error("Unable to check profile access.", error);
      }

      if (!isMounted || checkId !== authCheckIdRef.current) {
        return;
      }

      setUser(sessionUser);
      setHasCheckedAuth(true);
    }

    async function checkAuth() {
      try {
        const { data, error } = await withTimeout(
          supabase.auth.getSession(),
          AUTH_TIMEOUT_MS,
          "Timed out while checking the login session.",
        );

        if (!isMounted) {
          return;
        }

        if (error) {
          console.error("Unable to get auth session.", error);
        }

        await finishAuthCheck(data.session ?? null);
      } catch (error) {
        console.error("Unable to initialize authentication.", error);

        if (!isMounted) {
          return;
        }

        // Do not leave the page permanently stuck if Supabase fails to respond.
        setUser(null);
        setHasCheckedAuth(true);
        router.replace("/login");
      }
    }

    void checkAuth();
    // Recheck an already-open page without recording a user activity event.
    let checkingStatus=false;
    async function recheckStatus() {
      if (!isMounted || checkingStatus || document.visibilityState!=="visible") return;
      checkingStatus=true;
      try {
        const {data:{session}}=await supabase.auth.getSession();
        if (!session || !isMounted) return;
        const {data:active,error}=await supabase.rpc("ab3_account_is_active");
        if (isMounted && (active===false || error?.code==="42501")) {
          authCheckIdRef.current+=1;setUser(null);setHasCheckedAuth(true);setAccessError(false);
          void supabase.auth.signOut({scope:"local"}).catch(()=>{});router.replace("/login");
        }
      } catch { /* The database and server routes still enforce access. */ }
      finally {checkingStatus=false;}
    }
    const statusInterval=window.setInterval(()=>void recheckStatus(),30_000);
    const onFocus=()=>void recheckStatus();
    window.addEventListener("focus",onFocus);
    document.addEventListener("visibilitychange",onFocus);

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      /*
       * Keep the Supabase auth callback synchronous.
       *
       * Supabase recommends avoiding awaited Supabase/database work directly
       * inside onAuthStateChange callbacks. Scheduling the async profile check
       * for the next task prevents the auth callback from blocking Supabase's
       * internal auth processing.
       */
      window.setTimeout(() => {
        if (isMounted) {
          void finishAuthCheck(session);
        }
      }, 0);
    });

    return () => {
      isMounted = false;
      authCheckIdRef.current += 1;
      subscription.unsubscribe();
      window.clearInterval(statusInterval);
      window.removeEventListener("focus",onFocus);
      document.removeEventListener("visibilitychange",onFocus);
    };
  }, [pathname, router]);

  if (!hasCheckedAuth || !user) {
    return (
      <main className="min-h-screen bg-slate-100 text-slate-900">
        <div className="mx-auto max-w-4xl px-8 py-10">
          <div className="rounded-xl bg-white p-6 shadow-sm">
            {accessError ? <div>Unable to verify account access. <button type="button" className="underline" onClick={()=>window.location.reload()}>Retry</button></div> : "Checking login..."}
          </div>
        </div>
      </main>
    );
  }

  return <>{children}</>;
}
