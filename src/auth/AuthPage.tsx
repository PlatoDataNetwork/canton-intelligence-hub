import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import type { AuthError } from "@supabase/supabase-js";
import { Eye, EyeOff, Mail } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AuthShell } from "./AuthShell";
import { authMessage, isOffline } from "./messages";

/**
 * Turn on once sign-in emails carry the 6-digit code. The built-in email only has a link; a code needs a sender
 * domain and a customised template, and a code screen without a code in the email would be a dead end.
 */
export const EMAIL_HAS_CODE = false;

const RESEND_WAIT = 45;
/** The mail service allows one email per address per minute, and a held-back reset can't be reported (see send). */
const RESET_WAIT = 60;
const MIN_PASSWORD = 8;

type Step = "email" | "password" | "create" | "forgot" | "sent";
/** What the email on its way is for. */
type Sent = "signin" | "confirm" | "reset";

const TITLE: Record<Exclude<Step, "sent">, string> = {
  email: "Sign in",
  password: "Sign in with a password",
  create: "Create an account",
  forgot: "Reset your password",
};
const SUBMIT: Record<Exclude<Step, "sent">, string> = {
  email: "Continue with email",
  password: "Sign in",
  create: "Create account",
  forgot: "Email me a reset link",
};

export function AuthPage({
  next,
  notice = null,
  start = "email",
  emailCode = EMAIL_HAS_CODE,
  onSignedIn,
}: {
  next: string;
  /** Shown on arrival, for example when an emailed link had expired. */
  notice?: string | null;
  start?: "email" | "forgot";
  emailCode?: boolean;
  onSignedIn: () => void;
}) {
  const [step, setStep] = useState<Step>(start);
  const [sent, setSent] = useState<Sent>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(notice);
  const [info, setInfo] = useState<string | null>(null);
  const [wait, setWait] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const done = useRef(onSignedIn);
  done.current = onSignedIn;

  // One way in for every method, including an emailed link opened in another tab.
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" && session) setTimeout(() => done.current(), 0);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  useEffect(() => {
    if (step === "sent") heading.current?.focus();
  }, [step]);

  const go = (to: Step) => {
    setStep(to);
    setErr(null);
    setInfo(null);
    setCode("");
    setPassword("");
  };

  const address = email.trim().toLowerCase();
  /** The link comes back to the address this page was opened on. */
  const back = `${window.location.origin}/auth?next=${encodeURIComponent(next)}`;

  const send = async (kind: Sent): Promise<AuthError | null> => {
    if (kind === "signin")
      return (
        await supabase.auth.signInWithOtp({
          email: address,
          options: { shouldCreateUser: true, emailRedirectTo: back },
        })
      ).error;
    if (kind === "confirm")
      return (
        await supabase.auth.resend({ type: "signup", email: address, options: { emailRedirectTo: back } })
      ).error;
    const { error } = await supabase.auth.resetPasswordForEmail(address, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    // Any other refusal only happens for addresses that have an account, so it must look like success.
    return error && isOffline(error) ? error : null;
  };

  const showSent = (kind: Sent) => {
    go("sent");
    setSent(kind);
    setWait(kind === "reset" ? RESET_WAIT : RESEND_WAIT);
  };

  const run = async (work: () => Promise<AuthError | null>) => {
    setBusy(true);
    setErr(null);
    setInfo(null);
    try {
      const error = await work();
      if (error) setErr(authMessage(error));
    } catch {
      setErr("Sign-in couldn't be reached. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) return setErr("Enter a valid email address.");
    if (step === "password" && !password) return setErr("Enter your password.");
    if (step === "create" && password.length < MIN_PASSWORD)
      return setErr(`Use at least ${MIN_PASSWORD} characters for your password.`);
    void run(async () => {
      if (step === "email" || step === "forgot") {
        const kind = step === "email" ? "signin" : "reset";
        const error = await send(kind);
        if (!error) showSent(kind);
        return error;
      }
      if (step === "password") {
        const { error } = await supabase.auth.signInWithPassword({ email: address, password });
        if (error?.code !== "email_not_confirmed") return error;
        const again = await send("confirm");
        if (!again) showSent("confirm");
        return again;
      }
      const { data, error } = await supabase.auth.signUp({
        email: address,
        password,
        options: { emailRedirectTo: back },
      });
      // An address that already has an account gets the same screen as a new one.
      if (error && error.code !== "user_already_exists" && error.code !== "email_exists") return error;
      if (!data.session) showSent("confirm");
      return null;
    });
  };

  const verify = (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!/^\d{6}$/.test(code)) return setErr("Enter the 6 digits from the email.");
    void run(async () => {
      const { error } = await supabase.auth.verifyOtp({ email: address, token: code, type: "email" });
      return error;
    });
  };

  const resend = () =>
    void run(async () => {
      const error = await send(sent);
      if (!error) {
        setWait(sent === "reset" ? RESET_WAIT : RESEND_WAIT);
        setInfo(sent === "signin" ? "Sent again. Use the newest email." : "Requested again. Use the newest email.");
      }
      return error;
    });

  if (step === "sent") {
    const withCode = emailCode && sent !== "reset";
    return (
      <AuthShell>
        <h1 ref={heading} tabIndex={-1}>
          {withCode ? "Enter your code" : "Check your email"}
        </h1>
        <p className="auth-lead">
          {withCode ? (
            <>
              We sent a 6-digit code to <b>{address}</b>.
            </>
          ) : sent === "signin" ? (
            <>
              We sent a sign-in link to <b>{address}</b>. Open it on this device to continue.
            </>
          ) : sent === "confirm" ? (
            <>
              If <b>{address}</b> is new here, we sent it a link to confirm the account. Already have an account?
              Sign in instead.
            </>
          ) : (
            <>
              If <b>{address}</b> has an account, we sent it a link to choose a new password.
            </>
          )}
        </p>
        {withCode ? (
          <form onSubmit={verify} noValidate>
            <label htmlFor="auth-code">6-digit code</label>
            <input
              id="auth-code"
              className="auth-input auth-code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              aria-invalid={!!err}
              aria-describedby="auth-msg"
            />
            <Message err={err} info={info} />
            <button className="auth-btn is-primary" type="submit" disabled={busy}>
              {busy ? "Checking…" : "Verify"}
            </button>
          </form>
        ) : (
          <Message err={err} info={info} />
        )}
        <button className="auth-btn" type="button" onClick={resend} disabled={busy || wait > 0}>
          {wait > 0 ? `Resend in ${wait}s` : "Resend email"}
        </button>
        <p className="auth-links">
          <button type="button" onClick={() => go("email")}>
            Use a different email
          </button>
          {sent !== "signin" && (
            <button type="button" onClick={() => go("password")}>
              Sign in with a password
            </button>
          )}
        </p>
        <p className="auth-foot">Nothing after a minute or two? Check your spam folder, then resend.</p>
      </AuthShell>
    );
  }

  const withPassword = step === "password" || step === "create";
  return (
    <AuthShell>
      <h1>{TITLE[step]}</h1>
      <p className="auth-lead">
        {step === "email"
          ? emailCode
            ? "Enter your email and we’ll send you a one-time code. No password needed."
            : "Enter your email and we’ll send you a sign-in link. No password needed."
          : step === "password"
            ? "Use the email and password for your account."
            : step === "create"
              ? "Choose a password. We’ll email you a link to confirm your address."
              : "Enter your email and we’ll send a link to choose a new password."}
      </p>
      <form onSubmit={submit} noValidate>
        <label htmlFor="auth-email">Email address</label>
        <input
          id="auth-email"
          className="auth-input"
          type="email"
          name="email"
          autoComplete="email"
          spellCheck={false}
          placeholder="you@company.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          aria-invalid={!!err}
          aria-describedby="auth-msg"
        />
        {withPassword && (
          <PasswordField
            key={step}
            id="auth-password"
            label={step === "create" ? `Password (at least ${MIN_PASSWORD} characters)` : "Password"}
            autoComplete={step === "create" ? "new-password" : "current-password"}
            value={password}
            onChange={setPassword}
            invalid={!!err}
          />
        )}
        <Message err={err} info={info} />
        <button className="auth-btn is-primary" type="submit" disabled={busy}>
          {step === "email" && <Mail size={17} aria-hidden="true" />}
          {busy ? "Please wait…" : SUBMIT[step]}
        </button>
      </form>
      <p className="auth-links">
        {step === "email" ? (
          <button type="button" onClick={() => go("password")}>
            Use password instead
          </button>
        ) : (
          <button type="button" onClick={() => go("email")}>
            {emailCode ? "Use an email code instead" : "Use an email link instead"}
          </button>
        )}
        {step === "password" && (
          <button type="button" onClick={() => go("forgot")}>
            Forgot password?
          </button>
        )}
      </p>
      <p className="auth-links">
        {step === "create" ? (
          <>
            Already have an account?{" "}
            <button type="button" onClick={() => go("password")}>
              Sign in
            </button>
          </>
        ) : (
          <>
            Don’t have an account?{" "}
            <button type="button" onClick={() => go("create")}>
              Create an account
            </button>
          </>
        )}
      </p>
      <p className="auth-foot">
        CRM records are shared: every member can see and change them. By continuing you agree to the{" "}
        <Link to="/disclaimer">disclaimer</Link>.
      </p>
    </AuthShell>
  );
}

/** Keeps its height when empty, so an error never pushes the button down. */
export function Message({ err, info = null }: { err: string | null; info?: string | null }) {
  return (
    <div id="auth-msg" className="auth-msg">
      {err ? <p role="alert">{err}</p> : info ? <p role="status">{info}</p> : null}
    </div>
  );
}

export function PasswordField({
  id,
  label,
  autoComplete,
  value,
  onChange,
  invalid,
}: {
  id: string;
  label: string;
  autoComplete: string;
  value: string;
  onChange: (v: string) => void;
  invalid: boolean;
}) {
  const [shown, setShown] = useState(false);
  return (
    <>
      <label htmlFor={id}>{label}</label>
      <span className="auth-pw">
        <input
          id={id}
          className="auth-input"
          type={shown ? "text" : "password"}
          name="password"
          autoComplete={autoComplete}
          maxLength={72}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={invalid}
          aria-describedby="auth-msg"
        />
        <button
          type="button"
          onClick={() => setShown(!shown)}
          aria-label={shown ? "Hide password" : "Show password"}
        >
          {shown ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
        </button>
      </span>
    </>
  );
}
