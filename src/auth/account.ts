import { useCallback, useState, useSyncExternalStore } from "react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { endSession } from "@/crm/access";
import { leaveToSignIn } from "@/crm/leave";

/** undefined: not known yet. null: signed out. */
export type Account = { id: string; email: string } | null | undefined;

let account: Account;
let stop: (() => void) | null = null;
const listeners = new Set<() => void>();

function set(next: Account) {
  if (account !== undefined && account?.id === next?.id && account?.email === next?.email) return;
  account = next;
  listeners.forEach((tell) => tell());
}

/** One auth listener for the whole page. It starts with the stored session, then reports every change, other tabs included. */
function subscribe(tell: () => void) {
  listeners.add(tell);
  if (!stop) {
    const { data } = supabase.auth.onAuthStateChange((_event, session) =>
      set(session ? { id: session.user.id, email: session.user.email ?? "" } : null),
    );
    stop = () => data.subscription.unsubscribe();
  }
  return () => {
    listeners.delete(tell);
    if (listeners.size) return;
    stop?.();
    stop = null;
  };
}

/** Who is signed in, from the session stored in this browser. For display only: the database decides what they may open. */
export const useAccount = (): Account => useSyncExternalStore(subscribe, () => account, () => undefined);

let leaving = false;
/** True while this tab signs itself out, so the CRM doesn't also react to the session ending. */
export const isSigningOut = () => leaving;

/** Signs this browser out. CRM pages go to sign-in; any other page stays. Returns false when the session is still here. */
export async function signOutHere(qc: QueryClient): Promise<boolean> {
  leaving = true;
  try {
    await qc.cancelQueries({ queryKey: ["crm"] });
    const { error } = await endSession();
    // An error can also mean the server wasn't told, after this browser had already dropped the session.
    if (error && (await supabase.auth.getSession()).data.session) return false;
    qc.removeQueries({ queryKey: ["crm"] });
    if (/^\/crm(\/|$)/.test(window.location.pathname)) leaveToSignIn();
    return true;
  } catch {
    return false;
  } finally {
    leaving = false;
  }
}

export function useSignOut() {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const signOut = useCallback(async () => {
    setBusy(true);
    setError(null);
    const done = await signOutHere(qc);
    setBusy(false);
    if (!done) setError("You're still signed in. Check your connection and try again.");
    return done;
  }, [qc]);
  return { signOut, busy, error };
}
