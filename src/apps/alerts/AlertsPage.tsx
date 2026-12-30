import { useEffect, useRef, useState, type FormEvent } from "react";
import { Bell, BellOff, Pause, Play, Plus, RefreshCw, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/site/PageHeader";
import { Input } from "@/components/ui/input";
import { KitSelect } from "@/components/ui/kit-select";
import { feedSlug } from "@/lib/feed-slug";
import { feedStamp } from "@/lib/feed-stamp";
import { useNow } from "../ui";
import { MAX_MINUTES, MAX_RULES, MIN_MINUTES, checkDraft, describe, evaluate, isNews, readRules, remember, type Draft, type Memory, type Outcome, type Rule } from "./rules";
import { useReadings, useStored } from "./useReadings";
import "./alerts.css";

const RULES = "canton-alert-rules-v1", MEMORY = "canton-alert-memory-v1", NOTIFY = "canton-alert-notify-v1";
const LABEL = { triggered: "Triggered", clear: "Not triggered", unknown: "Can't check" } as const, TONE = { triggered: "good", clear: "", unknown: "warn" } as const;
const readMemory = (raw: string | null): Memory => {
  try { const m: unknown = JSON.parse(raw ?? "{}"); return m && typeof m === "object" && !Array.isArray(m) ? Object.fromEntries(Object.entries(m as Memory).filter(([, v]) => v && ["triggered", "clear"].includes(v.state) && Array.isArray(v.ids))) : {}; } catch { return {}; }
};
type Form = { name: string; kind: Rule["kind"]; query: string; asset: "CC" | "CIPX"; side: "above" | "below"; value: string; minutes: string };
const EMPTY: Form = { name: "", kind: "keyword", query: "", asset: "CC", side: "above", value: "", minutes: "10" };
const EXAMPLES: { label: string; form: Partial<Form> }[] = [
  { label: "Super validator news", form: { kind: "keyword", name: "Super validator news", query: '"super validator" OR (canton AND governance)' } },
  { label: "Tokenized treasuries", form: { kind: "keyword", name: "Tokenized treasuries", query: '"tokenized treasury" OR "tokenized fund"' } },
  { label: "Quiet ledger", form: { kind: "network", name: "Quiet ledger", minutes: "10" } },
];
const toDraft = (f: Form): Draft => f.kind === "keyword" ? { kind: "keyword", name: f.name.trim(), query: f.query.trim() } : f.kind === "price" ? { kind: "price", name: f.name.trim(), asset: f.asset, side: f.side, value: f.value.trim() ? Number(f.value) : NaN } : { kind: "network", name: f.name.trim(), minutes: f.minutes.trim() ? Number(f.minutes) : NaN };

export function AlertsPage() {
  const [rules, save] = useStored(RULES, readRules);
  const [memory, saveMemory] = useStored(MEMORY, readMemory);
  const [wanted, saveWanted] = useStored(NOTIFY, (raw) => raw === "true");
  const [form, setForm] = useState<Form>(EMPTY), [error, setError] = useState(""), [note, setNote] = useState("");
  const [permission, setPermission] = useState<NotificationPermission | "none" | null>(null);
  const live = rules?.filter((r) => r.active) ?? [];
  const { readings, checking, check } = useReadings({ stories: live.some((r) => r.kind === "keyword"), prices: live.some((r) => r.kind === "price"), ledger: live.some((r) => r.kind === "network") });
  const now = useNow(15_000), outcomes = new Map<string, Outcome>(live.map((r) => [r.id, evaluate(r, now, readings)]));
  const on = wanted === true && permission === "granted";
  useEffect(() => setPermission("Notification" in window ? Notification.permission : "none"), []);

  // One notification when an alert turns on or matches a new story; what was already seen is kept between visits.
  const latest = useRef({ outcomes, rules, memory, on });
  latest.current = { outcomes, rules, memory, on };
  const stamp = JSON.stringify([...outcomes].map(([id, o]) => [id, o.state, o.stories.map((s) => s.id)]));
  const ready = memory !== null && rules !== null;
  useEffect(() => {
    if (!ready) return;
    const c = latest.current;
    let next = c.memory ?? {};
    for (const r of c.rules ?? []) {
      const o = c.outcomes.get(r.id);
      if (!o) continue;
      if (c.on && isNews(next[r.id], o)) try { new Notification(r.name, { body: o.stories[0] ? o.stories[0].title : o.reason, tag: `canton-alert-${r.id}`, icon: "/favicon.svg" }); } catch { setNote("This browser can't show notifications from a page. Alerts still update here."); }
      next = remember(next, r.id, o);
    }
    if (JSON.stringify(next) !== JSON.stringify(c.memory)) saveMemory(next);
  }, [stamp, ready]); // eslint-disable-line react-hooks/exhaustive-deps -- runs when an outcome changes, with the newest values from the ref

  const store = (next: Rule[]) => { if (!save(next)) setNote("Your browser blocked storage, so these alerts will be gone when you close the page."); };
  const set = (p: Partial<Form>) => { setForm((f) => ({ ...f, ...p })); setError(""); };
  const add = (e: FormEvent) => {
    e.preventDefault();
    const draft = toDraft(form), bad = checkDraft(draft);
    if (bad) return setError(bad);
    if ((rules?.length ?? 0) >= MAX_RULES) return setError(`You can keep up to ${MAX_RULES} alerts. Delete one first.`);
    store([{ ...draft, id: crypto.randomUUID(), active: true, created: new Date().toISOString() } as Rule, ...(rules ?? [])]);
    setForm({ ...EMPTY, kind: form.kind });
    setError("");
  };
  const drop = (id: string) => { store((rules ?? []).filter((r) => r.id !== id)); const { [id]: _gone, ...rest } = memory ?? {}; saveMemory(rest); };
  const toggleNotify = async () => {
    if (on) { saveWanted(false); return; }
    const p = await Notification.requestPermission().catch((): NotificationPermission => "denied");
    setPermission(p);
    if (p === "granted") saveWanted(true); else setNote("Notifications are blocked. Allow them for this site in your browser's settings.");
  };
  const checkedAt = (r: Rule) => { const at = r.kind === "keyword" ? readings.stories?.at : r.kind === "price" ? readings.prices?.at : readings.ledger?.at; return at ? feedStamp(new Date(at).toISOString()) : null; };

  return <main className="ap">
    <PageHeader as="header" className="page-head-inset" eyebrow="Signals & Events" primary="Alerts." secondary="Your own triggers." lede="Watch for words in the Signal Feed, a Canton Coin or CIPX price, or a quiet ledger." />
    <div className="ap-stack">
      <div className="ap-banner"><b>Alerts run only while this page is open</b><span>They are checked when it loads and every minute after that. Your rules stay in this browser. Nothing is emailed, and no account is used.</span></div>
      <section className="ap-panel"><h2>New alert</h2>
        <form onSubmit={add} noValidate className="ap-form">
          <label className="ap-field wide">Name<Input value={form.name} maxLength={80} onChange={(e) => set({ name: e.target.value })} placeholder="Canton Coin above ten cents" /></label>
          <div className="ap-field wide"><span id="al-kind">Watch for</span><KitSelect aria-label="Watch for" value={form.kind} onChange={(e) => set({ kind: e.target.value as Form["kind"] })}><option value="keyword">Words in the Signal Feed</option><option value="price">A price</option><option value="network">A quiet ledger</option></KitSelect></div>
          {form.kind === "keyword" && <label className="ap-field full">Words<Input value={form.query} maxLength={200} onChange={(e) => set({ query: e.target.value })} placeholder={'"super validator" OR (canton AND governance)'} autoComplete="off" spellCheck={false} aria-describedby="al-help" /><span id="al-help" className="ap-fine">Use OR, AND and "exact phrases". Words side by side must all appear. Checks headlines and summaries from the last 24 hours.</span></label>}
          {form.kind === "price" && <>
            <div className="ap-field"><span>Price of</span><KitSelect aria-label="Price of" value={form.asset} onChange={(e) => set({ asset: e.target.value as "CC" })}><option value="CC">Canton Coin (US dollars)</option><option value="CIPX">CIPX (index level)</option></KitSelect></div>
            <div className="ap-field"><span>Is</span><KitSelect aria-label="Is" value={form.side} onChange={(e) => set({ side: e.target.value as "above" })}><option value="above">Above</option><option value="below">Below</option></KitSelect></div>
            <label className="ap-field wide">{form.asset === "CC" ? "Dollars" : "Index points"}<Input type="number" inputMode="decimal" min="0" step="any" value={form.value} onChange={(e) => set({ value: e.target.value })} placeholder={form.asset === "CC" ? "0.10" : "1050"} /></label></>}
          {form.kind === "network" && <label className="ap-field wide">Minutes without a new ledger update<Input type="number" inputMode="numeric" min={MIN_MINUTES} max={MAX_MINUTES} value={form.minutes} onChange={(e) => set({ minutes: e.target.value })} /></label>}
          <div className="full ap-row"><button type="submit" className="ap-btn main" disabled={rules === null}><Plus aria-hidden="true" />Add alert</button>{error && <span role="alert" className="ap-err">{error}</span>}</div>
        </form>
        <div className="ap-row"><span className="ap-fine">Fill in an example:</span>{EXAMPLES.map((x) => <button key={x.label} type="button" className="ap-btn" onClick={() => { setForm({ ...EMPTY, ...x.form }); setError(""); }}>{x.label}</button>)}</div>
      </section>
      <section className="ap-panel"><div className="ap-head"><h2>Your alerts{rules?.length ? ` (${rules.length})` : ""}</h2><div className="ap-row">
        {live.length > 0 && <button type="button" className="ap-btn" onClick={check} disabled={checking}><RefreshCw aria-hidden="true" />{checking ? "Checking" : "Check now"}</button>}
        {permission !== null && (permission === "none" ? <span className="ap-fine">This browser has no notifications.</span> : <button type="button" className="ap-btn" aria-pressed={on} onClick={() => void toggleNotify()}>{on ? <BellOff aria-hidden="true" /> : <Bell aria-hidden="true" />}{on ? "Turn off notifications" : "Turn on notifications"}</button>)}</div></div>
        {note && <p className="ap-note" role="status">{note}</p>}
        {rules === null ? <div className="ap-skel" aria-busy="true" /> : !rules.length ? <p className="ap-note">No alerts yet. Add one above, or start from an example.</p> :
          <ul className="ap-list al-list">{rules.map((r) => { const o = outcomes.get(r.id), at = checkedAt(r); return <li key={r.id}>
            <div className="al-top"><div><b>{r.name}</b><p>{describe(r)}</p></div><div className="ap-row"><button type="button" className="ap-btn" onClick={() => store(rules.map((x) => (x.id === r.id ? { ...x, active: !x.active } : x)))} aria-label={`${r.active ? "Pause" : "Resume"} ${r.name}`}>{r.active ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}{r.active ? "Pause" : "Resume"}</button><button type="button" className="ap-btn" onClick={() => drop(r.id)} aria-label={`Delete ${r.name}`}><Trash2 aria-hidden="true" />Delete</button></div></div>
            {!o ? <span className="ap-state">Paused</span> : <><div className="ap-row"><span className={`ap-state ${TONE[o.state]}`}>{LABEL[o.state]}</span><span className="ap-note">{o.reason}</span></div>{at && <p className="ap-fine">{r.kind === "price" ? "Price from" : "Checked"} {at}</p>}
              {o.stories.length > 0 && <ul className="al-stories">{o.stories.slice(0, 5).map((s) => <li key={s.id}><a className="ap-link" href={`/signals/${feedSlug(s.title)}`}>{s.title}</a><span className="ap-fine">{feedStamp(s.published_at)}</span></li>)}{o.stories.length > 5 && <li className="ap-fine">and {o.stories.length - 5} more</li>}</ul>}</>}
          </li>; })}</ul>}
      </section>
      <p className="ap-fine">Stories come from the Signal Feed, prices from the CIPX index feed and ledger times from the public Canton chain data behind the Network page. Alerts are for information only and can be late or miss an event.</p>
    </div>
  </main>;
}
