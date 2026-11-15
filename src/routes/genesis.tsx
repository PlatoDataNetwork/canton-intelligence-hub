import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import { SiteLayout, meta } from "@/components/site/SiteLayout";
import { PaymentTestModeBanner } from "@/components/PaymentTestModeBanner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { getPaddleEnvironment, openGenesisCheckout } from "@/lib/paddle";
import { GENESIS_LIMIT, GENESIS_PRICE_LABEL, genesisRemaining } from "@/research/genesis";

export const Route = createFileRoute("/genesis")({
  head: () =>
    meta(
      "Genesis Lifetime Access — Canton Open Intelligence",
      `Back open Canton research with a one-time ${GENESIS_PRICE_LABEL} Genesis supporter pass. Only ${GENESIS_LIMIT.toLocaleString()} will ever exist.`,
    ),
  component: Genesis,
});

function Genesis() {
  const env = getPaddleEnvironment();
  const [user, setUser] = useState<User | null>(null);
  const [hasPass, setHasPass] = useState<boolean | null>(null);
  const [sold, setSold] = useState<number | null>(null);
  const [mode, setMode] = useState<"signin" | "signup">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [justPaid, setJustPaid] = useState(false);

  useEffect(() => {
    setJustPaid(new URLSearchParams(window.location.search).get("checkout") === "success");
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setUser(s?.user ?? null));
    supabase.auth.getUser().then(({ data }) => setUser(data.user ?? null));
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    supabase.rpc("genesis_passes_sold", { check_env: env }).then(({ data }) => setSold(Number(data ?? 0)));
  }, [env, hasPass]);

  useEffect(() => {
    if (!user) return setHasPass(null);
    let tries = 0;
    let timer: ReturnType<typeof setTimeout>;
    const check = async () => {
      const { data } = await supabase
        .from("genesis_passes")
        .select("id")
        .eq("user_id", user.id)
        .eq("environment", env)
        .eq("status", "active")
        .limit(1)
        .maybeSingle();
      setHasPass(!!data);
      // After checkout, the purchase lands a few seconds later.
      if (!data && justPaid && tries++ < 20) timer = setTimeout(check, 3000);
    };
    check();
    return () => clearTimeout(timer);
  }, [user, env, justPaid]);

  async function auth(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const res =
      mode === "signup"
        ? await supabase.auth.signUp({ email, password, options: { emailRedirectTo: `${window.location.origin}/genesis` } })
        : await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (res.error) return setMsg(res.error.message);
    if (mode === "signup" && !res.data.session) setMsg("Check your email to confirm your account, then sign in here.");
  }

  async function buy() {
    if (!user) return;
    setBusy(true);
    setMsg(null);
    try {
      await openGenesisCheckout({ userId: user.id, email: user.email ?? undefined });
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Checkout could not open");
    } finally {
      setBusy(false);
    }
  }

  const left = sold == null ? null : genesisRemaining(sold);

  return (
    <SiteLayout>
      <PaymentTestModeBanner />
      <section className="site-page-head">
        <div className="site-eyebrow">Genesis Lifetime Access</div>
        <h1 className="site-h1" style={{ textAlign: "left" }}>
          Back open research.<br /><em>Be one of the first {GENESIS_LIMIT.toLocaleString()}.</em>
        </h1>
        <p className="site-p">
          A one-time {GENESIS_PRICE_LABEL} supporter pass. Everything on Canton Open Intelligence stays free for
          everyone. Genesis holders get a permanent supporter badge, and only {GENESIS_LIMIT.toLocaleString()} passes will ever be sold.
        </p>
      </section>

      <section className="site-sec" style={{ paddingTop: 20, maxWidth: 560 }}>
        <div className="site-card" style={{ display: "grid", gap: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12 }}>
            <h3 style={{ margin: 0 }}>{GENESIS_PRICE_LABEL} · one-time</h3>
            <span className="site-num">{left == null ? "…" : `${left.toLocaleString()} of ${GENESIS_LIMIT.toLocaleString()} left`}</span>
          </div>

          {hasPass ? (
            <div role="status" style={{ display: "grid", gap: 6 }}>
              <span className="site-pill" style={{ justifySelf: "start" }}>Genesis Supporter <i className="site-dot" /></span>
              <p style={{ margin: 0 }}>Thank you. Your Genesis badge is on your account for life.</p>
            </div>
          ) : user ? (
            <>
              {justPaid && hasPass === false && <p style={{ margin: 0 }}>Confirming your payment… this takes a few seconds.</p>}
              <Button onClick={buy} disabled={busy || left === 0}>
                {left === 0 ? "Sold out" : busy ? "Opening checkout…" : `Get Genesis Access — ${GENESIS_PRICE_LABEL}`}
              </Button>
              <p style={{ margin: 0, fontSize: 13, opacity: 0.75 }}>
                Signed in as {user.email}.{" "}
                <button type="button" className="underline" onClick={() => supabase.auth.signOut()}>Sign out</button>
              </p>
            </>
          ) : (
            <form onSubmit={auth} style={{ display: "grid", gap: 10 }}>
              <p style={{ margin: 0 }}>{mode === "signup" ? "Create an account so your badge stays with you." : "Sign in to your account."}</p>
              <Input type="email" required placeholder="Email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              <Input type="password" required minLength={8} placeholder="Password (8+ characters)" autoComplete={mode === "signup" ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} />
              <Button type="submit" disabled={busy}>{mode === "signup" ? "Create account" : "Sign in"}</Button>
              <button type="button" className="underline" style={{ fontSize: 13, justifySelf: "start" }} onClick={() => setMode(mode === "signup" ? "signin" : "signup")}>
                {mode === "signup" ? "Already have an account? Sign in" : "New here? Create an account"}
              </button>
            </form>
          )}
          {msg && <p role="alert" style={{ margin: 0 }}>{msg}</p>}
        </div>
      </section>
    </SiteLayout>
  );
}
