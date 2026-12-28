import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AdminFrame, AdminHomeLink } from "./AdminLayout";
import { takeRecovery } from "./recovery";
import { supabase } from "@/integrations/supabase/client";

const MIN_LENGTH = 8;

/** Opened from the reset or first-time setup email. Only a valid one-time link shows the form; being signed in is not enough. */
export function ResetPassword() {
  const [stage, setStage] = useState<"checking" | "form" | "invalid" | "done">("checking");
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    const link = takeRecovery();
    if (link.kind !== "tokens") { setStage("invalid"); return; }
    supabase.auth.setSession({ access_token: link.access_token, refresh_token: link.refresh_token })
      .then(({ error }) => { if (live) setStage(error ? "invalid" : "form"); })
      .catch(() => { if (live) setStage("invalid"); });
    return () => { live = false; };
  }, []);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (password !== again) { setProblem("The two passwords don't match."); return; }
    setBusy(true); setProblem(null);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (!error) setStage("done");
      else setProblem(error.code === "same_password" ? "Choose a password you haven't used here before." : error.code === "weak_password" ? "That password is too easy to guess. Choose a longer, less common one." : /current password/i.test(error.message) ? "This account needs a reset link to change its password. Use “Forgot password?” on the sign-in page." : "The password could not be saved. Ask for a new link and try again.");
    } catch {
      setProblem("The connection failed. Try again in a moment.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminFrame>
      <div className="adm-gate">
        {stage === "checking" && <p role="status">Checking your link…</p>}
        {stage === "invalid" && <><h1>This link no longer works</h1><p>Links work once and expire. Ask for a new one on the sign-in page.</p><AdminHomeLink /></>}
        {stage === "done" && <><h1>Password saved</h1><p>You are signed in with your new password.</p><Button asChild><a href="/admin">Continue</a></Button></>}
        {stage === "form" && <>
          <h1>Set a new password</h1>
          <p>Use at least {MIN_LENGTH} characters.</p>
          <form onSubmit={save} className="adm-form">
            <label>New password<Input type="password" autoComplete="new-password" minLength={MIN_LENGTH} required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
            <label>Repeat new password<Input type="password" autoComplete="new-password" minLength={MIN_LENGTH} required value={again} onChange={(e) => setAgain(e.target.value)} /></label>
            {problem && <p role="alert" className="adm-err">{problem}</p>}
            <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save password"}</Button>
          </form>
        </>}
      </div>
    </AdminFrame>
  );
}
