import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Outlet } from "@tanstack/react-router";
import { LogOut } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/crm/ui";
import "@/crm/crm.css";

/** Internal CRM inside the dashboard. Pages are listed in the sidebar's CRM group; only the team can open them. */
export const Route = createFileRoute("/_dashboard/crm")({
  ssr: false,
  head: () => ({
    meta: [{ title: "CRM · Canton Signals" }, { name: "robots", content: "noindex, nofollow" }],
  }),
  component: CrmLayout,
});

/** Emails that may create a team account with a sign-in link. The database checks this again. */
export const TEAM_DOMAIN = "@platodata.io";

function useIsMember(signedIn: boolean) {
  const [member, setMember] = useState<boolean | undefined>(undefined);
  useEffect(() => {
    if (!signedIn) {
      setMember(undefined);
      return;
    }
    let live = true;
    supabase.rpc("is_crm_member").then(({ data, error }) => {
      if (live) setMember(!error && data === true);
    });
    return () => {
      live = false;
    };
  }, [signedIn]);
  return member;
}

function CrmLayout() {
  const session = useSession();
  const member = useIsMember(!!session);

  if (session === undefined || (session && member === undefined)) {
    return (
      <div className="crm">
        <p className="crm-gate" role="status">
          Loading…
        </p>
      </div>
    );
  }
  if (!session) {
    return (
      <div className="crm">
        <SignIn />
      </div>
    );
  }
  if (!member) {
    return (
      <div className="crm">
        <div className="crm-gate">
          <h1>No CRM access</h1>
          <p>
            {session.user.email} isn't on the CRM team. Sign in with your {TEAM_DOMAIN} address, or ask an
            admin to add you.
          </p>
          <button className="crm-btn" onClick={() => void supabase.auth.signOut()}>
            <LogOut size={15} aria-hidden="true" /> Sign out
          </button>
        </div>
      </div>
    );
  }
  return (
    <div className="crm crm-in-dash">
      <div className="crm-me crm-me-bar">
        <span className="crm-me-email" title={session.user.email}>
          {session.user.email}
        </span>
        <button className="crm-btn crm-btn-quiet" onClick={() => void supabase.auth.signOut()} aria-label="Sign out">
          <LogOut size={15} aria-hidden="true" />
          <span className="crm-hide-sm">Sign out</span>
        </button>
      </div>
      <div className="crm-main">
        <Outlet />
      </div>
    </div>
  );
}

function SignIn() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"link" | "password">("link");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const addr = email.trim().toLowerCase();
    if (mode === "link" && !addr.endsWith(TEAM_DOMAIN)) {
      setMsg({ ok: false, text: `Use your ${TEAM_DOMAIN} work email.` });
      return;
    }
    setBusy(true);
    setMsg(null);
    const { error } =
      mode === "password"
        ? await supabase.auth.signInWithPassword({ email: addr, password })
        : await supabase.auth.signInWithOtp({
            email: addr,
            options: { shouldCreateUser: true, emailRedirectTo: `${window.location.origin}/crm` },
          });
    setBusy(false);
    if (error)
      setMsg({
        ok: false,
        text:
          error.message === "Invalid login credentials"
            ? "That email and password don't match a team account."
            : error.message,
      });
    else if (mode === "link") setMsg({ ok: true, text: `Check ${addr} for a sign-in link.` });
  };

  return (
    <div className="crm-gate">
      <h1>Canton Signals CRM</h1>
      <p>Internal developer outreach for the team. Sign in with your {TEAM_DOMAIN} email.</p>
      <form onSubmit={submit} className="crm-form">
        <label>
          Work email
          <input
            type="email"
            name="email"
            spellCheck={false}
            autoComplete="email"
            placeholder={`name${TEAM_DOMAIN}`}
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        {mode === "password" && (
          <label>
            Password
            <input
              type="password"
              name="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
        )}
        {msg && (
          <p className={msg.ok ? "crm-ok" : "crm-err"} role={msg.ok ? "status" : "alert"}>
            {msg.text}
          </p>
        )}
        <button className="crm-btn crm-btn-primary" type="submit" disabled={busy}>
          {busy ? "Please wait…" : mode === "password" ? "Sign in" : "Email me a sign-in link"}
        </button>
        <button
          className="crm-link"
          type="button"
          onClick={() => {
            setMode(mode === "password" ? "link" : "password");
            setMsg(null);
          }}
        >
          {mode === "password" ? "Use a sign-in link instead" : "Use a password instead"}
        </button>
      </form>
    </div>
  );
}
