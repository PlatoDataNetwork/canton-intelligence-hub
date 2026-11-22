import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { supabase } from "@/integrations/supabase/client";
import { SecretDoorModal } from "./SecretDoor";
import { BrandOrb } from "@/components/BrandMark";
import { Input } from "@/components/ui/input";
type Voucher = { code: string; projectId: string; amount: number; exp: number; sig: string };

const KEY = "cipx-voucher";
type Step = "opening" | "reveal" | "auth" | "onboard" | "done";

/** Pulsing orb in the dashboard header (after the theme switch) that opens a CIPX token voucher. */
export function HeaderVoucher() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="pb-btn pb-orb-btn" aria-label="Open a hidden reward" title="Something's hidden here…" onClick={() => setOpen(true)}>
        <span className="pb-orb" aria-hidden="true"><BrandOrb size={24} /></span>
      </button>
      {open && createPortal(<SecretDoorModal onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}

export function VoucherModal({ projectId, onClose }: { projectId: string; onClose: () => void }) {
  const [step, setStep] = useState<Step>("opening");
  const [v, setV] = useState<Voucher | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState(""), [pw, setPw] = useState(""), [mode, setMode] = useState<"up" | "in">("up"), [sent, setSent] = useState(false);
  const [name, setName] = useState(""), [wallet, setWallet] = useState(""), [consent, setConsent] = useState(false);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const saved = JSON.parse(localStorage.getItem(KEY) || "null") as Voucher | null;
        const voucher = saved && saved.exp > Date.now() ? saved : await (async () => { const r = await supabase.rpc("open_cipx_voucher", { _project_id: projectId }); if (r.error) throw r.error; return r.data as unknown as Voucher; })();
        localStorage.setItem(KEY, JSON.stringify(voucher));
        await new Promise((r) => setTimeout(r, 1400));
        if (live) { setV(voucher); setStep("reveal"); }
      } catch { if (live) setErr("The orb fizzled. Please try again."); }
    })();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => { live = false; window.removeEventListener("keydown", esc); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const claim = async () => { const { data } = await supabase.auth.getUser(); setErr(""); setStep(data.user ? "onboard" : "auth"); };
  const auth = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr("");
    const r = mode === "up"
      ? await supabase.auth.signUp({ email, password: pw, options: { emailRedirectTo: `${window.location.origin}/app/registry` } })
      : await supabase.auth.signInWithPassword({ email, password: pw });
    setBusy(false);
    if (r.error) {
      if (/already registered|already exists/i.test(r.error.message)) { setMode("in"); return setErr("This email is already registered. Please sign in instead."); }
      return setErr(r.error.message);
    }
    // An existing email returns a user with no identities instead of an error.
    if (mode === "up" && r.data.user && (r.data.user.identities?.length ?? 0) === 0) { setMode("in"); return setErr("This email is already registered. Please sign in instead."); }
    if (r.data.session) setStep("onboard"); else setSent(true);
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); if (!v) return; setBusy(true); setErr("");
    try {
      const r = await supabase.rpc("claim_cipx_voucher", { _code: v.code, _project_id: v.projectId, _amount: v.amount, _exp: v.exp, _sig: v.sig, _display_name: name, _wallet: wallet.trim() }); if (r.error) throw new Error(r.error.message);
      localStorage.removeItem(KEY); setStep("done");
    } catch (x) { setErr(x instanceof Error ? x.message : "Could not save your claim."); }
    setBusy(false);
  };

  return (
    <div className="ci-dash vo-back" role="dialog" aria-modal="true" aria-label="CIPX token voucher" onClick={onClose}>
      <div className="vo-card" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="vo-x" aria-label="Close" onClick={onClose}>×</button>
        {step === "opening" && <div className="vo-stage"><div className="vo-big opening" /><p>{err || "The orb is opening…"}</p></div>}
        {step !== "opening" && v && <div className="vo-ticket"><small>CIPX token voucher</small><b>${v.amount}</b><span>worth of CIPX tokens</span></div>}
        {step === "reveal" && <>
          <p className="vo-p">You found a hidden reward. Register to claim it — it takes under a minute.</p>
          <button type="button" className="vo-btn" onClick={claim}>Claim my tokens</button>
          <p className="vo-fine">Voucher valid for 7 days. Tokens are sent manually after review; this is a promotional reward, not an investment.</p>
        </>}
        {step === "auth" && (sent
          ? <p className="vo-p">Check your inbox to confirm <b>{email}</b>, then come back and open the orb — your voucher is saved on this device.</p>
          : <form className="vo-form" onSubmit={auth}>
              <p className="vo-p">{mode === "up" ? "Create your account" : "Sign in"} — we only use your email to contact you about this reward.</p>
              <Input type="email" required maxLength={255} placeholder="Email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              <Input type="password" required minLength={8} placeholder="Password (8+ characters)" autoComplete={mode === "up" ? "new-password" : "current-password"} value={pw} onChange={(e) => setPw(e.target.value)} />
              <button className="vo-btn" disabled={busy}>{busy ? "…" : mode === "up" ? "Create account" : "Sign in"}</button>
              <button type="button" className="vo-link" onClick={() => setMode(mode === "up" ? "in" : "up")}>{mode === "up" ? "Already registered? Sign in" : "New here? Create an account"}</button>
            </form>)}
        {step === "onboard" && <form className="vo-form" onSubmit={submit}>
          <p className="vo-p">Two quick details and you're done.</p>
          <Input maxLength={60} placeholder="Display name (optional)" value={name} onChange={(e) => setName(e.target.value)} />
          <Input required maxLength={200} placeholder="Wallet address or Canton party ID" value={wallet} onChange={(e) => setWallet(e.target.value)} />
          <label className="vo-check"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} /> <span>I agree to the <a href="/disclaimer" target="_blank" rel="noopener">terms and disclosures</a>. My email, name and wallet are used only to deliver this reward and are never sold or shared.</span></label>
          <button className="vo-btn" disabled={busy || !consent}>{busy ? "Saving…" : "Submit claim"}</button>
        </form>}
        {step === "done" && <p className="vo-p">Claim received. Your CIPX tokens will be sent to your wallet after review.</p>}
        {err && step !== "opening" && <p className="vo-err">{err}</p>}
      </div>
    </div>
  );
}
