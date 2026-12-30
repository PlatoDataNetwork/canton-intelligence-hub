import { useEffect, useRef, useState } from "react";
import {
  createFileRoute,
  Outlet,
  useRouter,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { LogOut } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { crmAccess, endSession } from "@/crm/access";
import { leaveToSignIn } from "@/crm/leave";
import { useSession } from "@/crm/ui";
import { CRM_HOME, safeNext } from "@/lib/safe-next";
import "@/crm/crm.css";

/**
 * CRM inside the dashboard, for any signed-in account with a confirmed email. Every CRM page waits here until the
 * database confirms the session, so nothing from the CRM shows before that. The database enforces the same rule.
 */
export const Route = createFileRoute("/_dashboard/crm")({
  ssr: false,
  head: () => ({
    meta: [{ title: "CRM · Canton Signals" }, { name: "robots", content: "noindex, nofollow" }],
  }),
  beforeLoad: async () => ({ access: await crmAccess() }),
  pendingComponent: Waiting,
  errorComponent: GateError,
  component: CrmGate,
});

function Waiting() {
  return (
    <div className="crm">
      <p className="crm-gate" role="status">
        Loading…
      </p>
    </div>
  );
}

const here = () => safeNext(window.location.pathname + window.location.search) ?? CRM_HOME;

/** Signed out: go to sign-in once the page has started (a redirect during startup can leave it blank). */
function CrmGate() {
  const { access } = Route.useRouteContext();
  useEffect(() => {
    if (access === "out") leaveToSignIn(here());
  }, [access]);
  return access === "out" ? <Waiting /> : <CrmLayout />;
}

function GateError({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <div className="crm">
      <div className="crm-gate">
        <h1>The CRM didn't open</h1>
        <p role="alert">{error instanceof Error ? error.message : "Try again in a moment."}</p>
        <button
          className="crm-btn"
          onClick={() => {
            void router.invalidate();
            reset();
          }}
        >
          Try again
        </button>
      </div>
    </div>
  );
}

function CrmLayout() {
  const { access } = Route.useRouteContext();
  const session = useSession();
  const qc = useQueryClient();
  const leaving = useRef(false);
  const [err, setErr] = useState<string | null>(null);

  // The session ended while a page was open: it expired, or another tab signed out.
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event !== "SIGNED_OUT" || leaving.current) return;
      qc.removeQueries({ queryKey: ["crm"] });
      leaveToSignIn(here());
    });
    return () => data.subscription.unsubscribe();
  }, [qc]);

  const signOut = async () => {
    leaving.current = true;
    setErr(null);
    await qc.cancelQueries({ queryKey: ["crm"] });
    const { error } = await endSession();
    if (error) {
      leaving.current = false;
      setErr("You're still signed in. Check your connection and try again.");
      return;
    }
    qc.removeQueries({ queryKey: ["crm"] });
    leaveToSignIn();
  };

  const account = (
    <div className="crm-account">
      {err && (
        <span className="crm-err" role="alert">
          {err}
        </span>
      )}
      <span className="crm-account-email" title={session?.user.email}>
        {session?.user.email}
      </span>
      <button className="crm-btn" onClick={() => void signOut()}>
        <LogOut size={15} aria-hidden="true" /> Sign out
      </button>
    </div>
  );

  if (access === "unconfirmed")
    return (
      <div className="crm">
        <div className="crm-gate">
          <h1>Confirm your email first</h1>
          <p>Open the confirmation link we emailed you, then come back to the CRM.</p>
          {account}
        </div>
      </div>
    );
  return (
    <div className="crm crm-in-dash">
      <div className="crm-main">
        {account}
        <Outlet />
      </div>
    </div>
  );
}
