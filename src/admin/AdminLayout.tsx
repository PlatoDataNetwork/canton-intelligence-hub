import { Suspense, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { LogOut } from "lucide-react";
import { BrandMark } from "@/components/BrandMark";
import { ThemeToggle } from "@/components/site/ThemeToggle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { ADMIN_HOME, ADMIN_PAGES } from "./pages";
import { useAdminAccess } from "./use-admin-access";
import "@/components/dashboard/dashboard.css";
import "@/components/dashboard/terminal-frame.css";
import "./admin.css";

/** Header and page frame shared by the sign-in screens and the administrator pages. */
export function AdminFrame({ children, menu, account }: { children: ReactNode; menu?: ReactNode; account?: ReactNode }) {
  return (
    <div className="ci-dash adm">
      <header className="adm-top">
        <a href="/" className="adm-brand notranslate" translate="no" aria-label="Canton Signals — home"><BrandMark size={24} /></a>
        {menu}
        <div className="adm-account">{account}<ThemeToggle /></div>
      </header>
      <div className="ci-main"><div className="ci-page">{children}</div></div>
    </div>
  );
}

const Loading = () => <p className="adm-gate" role="status">Loading…</p>;

/** Everything under /admin: signed-out visitors get the sign-in form in place, so a shared link opens after sign-in. */
export function AdminLayout({ children }: { children: ReactNode }) {
  const { status, email, recheck } = useAdminAccess();
  const queryClient = useQueryClient();

  // Administrator data must not stay in memory for whoever uses this tab next.
  useEffect(() => {
    if (status === "signed-out" || status === "denied") queryClient.clear();
  }, [status, queryClient]);

  const signOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
  };
  const leave = <Button variant="outline" size="sm" onClick={() => void signOut()}><LogOut aria-hidden="true" />Sign out</Button>;

  if (status === "loading") return <AdminFrame><Loading /></AdminFrame>;
  if (status === "signed-out") return <AdminFrame><SignIn /></AdminFrame>;
  if (status === "denied" || status === "error") {
    return (
      <AdminFrame>
        <div className="adm-gate">
          <h1>{status === "denied" ? "No administrator access" : "Access could not be checked"}</h1>
          <p>{status === "denied" ? `You are signed in as ${email}. This account is not an administrator.` : "The connection failed. Try again in a moment."}</p>
          <div className="adm-row">{status === "error" && <Button size="sm" onClick={recheck}>Try again</Button>}{leave}</div>
        </div>
      </AdminFrame>
    );
  }
  return (
    <AdminFrame
      menu={<nav className="adm-menu" aria-label="Administrator menu">
        {ADMIN_PAGES.map((page) => <Link key={page.to} to={page.to} activeOptions={{ includeSearch: false }}>{page.label}</Link>)}
      </nav>}
      account={<><span className="adm-email" title={email ?? ""}>{email}</span>{leave}</>}
    >
      <Suspense fallback={<Loading />}>{children}</Suspense>
    </AdminFrame>
  );
}

function SignIn() {
  const [mode, setMode] = useState<"password" | "forgot">("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true); setNote(null);
    const address = email.trim().toLowerCase();
    try {
      if (mode === "password") {
        const { error } = await supabase.auth.signInWithPassword({ email: address, password });
        if (error) setNote({ ok: false, text: error.code === "invalid_credentials" ? "That email and password don't match." : error.code === "email_not_confirmed" ? "Confirm your email address first, using the link you were sent." : "Sign-in failed. Try again in a moment." });
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(address, { redirectTo: `${window.location.origin}/admin/reset-password` });
        // The same answer whether or not the account exists.
        setNote(error ? { ok: false, text: error.status === 429 ? "Too many requests. Wait a minute, then try again." : "The email could not be sent. Try again in a moment." }
          : { ok: true, text: `If ${address} has an account, a link to set a new password is on its way.` });
      }
    } catch {
      setNote({ ok: false, text: "The connection failed. Try again in a moment." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="adm-gate">
      <h1>{mode === "password" ? "Administrator sign-in" : "Reset your password"}</h1>
      <p>{mode === "password" ? "For Canton Signals administrators." : "We'll email you a link to set a new password."}</p>
      <form onSubmit={submit} className="adm-form">
        <label>Email<Input type="email" name="email" autoComplete="username" spellCheck={false} required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        {mode === "password" && <label>Password<Input type="password" name="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label>}
        {note && <p role={note.ok ? "status" : "alert"} className={note.ok ? "adm-ok" : "adm-err"}>{note.text}</p>}
        <Button type="submit" disabled={busy}>{busy ? "Please wait…" : mode === "password" ? "Sign in" : "Email me a link"}</Button>
        <Button type="button" variant="link" className="adm-switch" onClick={() => { setMode(mode === "password" ? "forgot" : "password"); setNote(null); }}>
          {mode === "password" ? "Forgot password?" : "Back to sign-in"}
        </Button>
      </form>
    </div>
  );
}

export const AdminHomeLink = () => <Button asChild variant="outline"><a href={ADMIN_HOME}>Go to administrator sign-in</a></Button>;
