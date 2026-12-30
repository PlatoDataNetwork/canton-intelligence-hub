import { useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Message, PasswordField } from "@/auth/AuthPage";
import { AuthShell } from "@/auth/AuthShell";
import { authMessage, readLink } from "@/auth/messages";
import { supabase } from "@/integrations/supabase/client";

/** Remembers, for this tab, whose reset link was opened: a reload loses the link's details from the address. */
const KEY = "cs-password-reset";
const store = {
  get: () => {
    try {
      return sessionStorage.getItem(KEY);
    } catch {
      return null;
    }
  },
  set: (id: string | null) => {
    try {
      if (id) sessionStorage.setItem(KEY, id);
      else sessionStorage.removeItem(KEY);
    } catch {
      /* storage unavailable */
    }
  },
};

/** Where the emailed reset link lands. Works only for someone who arrived through that link. */
export const Route = createFileRoute("/reset-password")({
  ssr: false,
  head: () => ({
    meta: [{ title: "Choose a new password · Canton Signals" }, { name: "robots", content: "noindex, nofollow" }],
  }),
  beforeLoad: async () => {
    const { recovery } = readLink(window.location.hash);
    const { data } = await supabase.auth.getSession();
    const user = data.session?.user;
    if (user && recovery) store.set(user.id);
    return { email: user && store.get() === user.id ? (user.email ?? "") : null };
  },
  component: ResetPage,
});

function ResetPage() {
  const { email } = Route.useRouteContext();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  if (saved)
    return (
      <AuthShell>
        <h1>Password changed</h1>
        <p className="auth-lead" role="status">
          You’re signed in. Use the new password next time.
        </p>
        <Link to="/crm" className="auth-btn is-primary">
          Continue to the CRM
        </Link>
      </AuthShell>
    );

  if (email === null)
    return (
      <AuthShell>
        <h1>This link doesn’t work</h1>
        <p className="auth-lead">Reset links work once and expire quickly. Request a new one to continue.</p>
        <Link to="/auth" search={{ step: "forgot" }} className="auth-btn is-primary">
          Request a new link
        </Link>
      </AuthShell>
    );

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (password.length < 8) return setErr("Use at least 8 characters for your password.");
    setBusy(true);
    setErr(null);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) return setErr(authMessage(error));
    store.set(null);
    setSaved(true);
  };

  return (
    <AuthShell>
      <h1>Choose a new password</h1>
      <p className="auth-lead">
        For <b>{email}</b>.
      </p>
      <form onSubmit={(e) => void save(e)} noValidate>
        <input type="text" name="username" autoComplete="username" value={email} readOnly hidden />
        <PasswordField
          id="new-password"
          label="New password (at least 8 characters)"
          autoComplete="new-password"
          value={password}
          onChange={setPassword}
          invalid={!!err}
        />
        <Message err={err} />
        <button className="auth-btn is-primary" type="submit" disabled={busy}>
          {busy ? "Saving…" : "Save new password"}
        </button>
      </form>
    </AuthShell>
  );
}
