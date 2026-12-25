import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { ArrowUp, Copy, Check, Database, FileText, Globe, Square, Volume2, VolumeX } from "lucide-react";

import { DISCLAIMER } from "@/agent/copy";
import { Markdown } from "@/agent/markdown";
import { MODES, type AnalystMode } from "@/agent/modes";
import { useAgent, type Source, type Turn } from "@/agent/useAgent";
import { feedSlug } from "@/lib/feed-slug";
import { ago, hostOf, sortEvidence, spoken } from "./evidence";
import { KnowCanton } from "./KnowCanton";
import type { Card } from "./know-canton";
import "./analyst-desk.css";

// The Analyst page: one question box, an answer written by OpenAI, and a side panel that shows what it read as it reads it
// (this site's data and You.com's live web search). The same panel holds the live signal wire and a short knowledge game.

type Signal = { id: string; title: string; host: string; source_type: string; published_at: string | null };
type Tab = "evidence" | "wire" | "play";
const ENGINE = { site: { label: "Canton Signals", Icon: Database }, web: { label: "Live web, You.com", Icon: Globe }, page: { label: "Page read", Icon: FileText } } as const;

const WIRE_MS = 60_000;

function useWire() {
  const [state, setState] = useState<{ items: Signal[]; at: number; failed: boolean }>({ items: [], at: 0, failed: false });
  useEffect(() => {
    let live = true;
    const load = () => {
      if (document.hidden) return;
      fetch("/api/public/feed-items?updates=1")
        .then((r) => (r.ok ? (r.json() as Promise<{ items: Signal[] }>) : Promise.reject(new Error("feed"))))
        .then((j) => {
          const items = j.items.filter((i) => i.source_type !== "github" && i.title)
            .sort((a, b) => String(b.published_at).localeCompare(String(a.published_at))).slice(0, 30);
          if (live) setState({ items, at: Date.now(), failed: false });
        })
        .catch(() => live && setState((s) => ({ ...s, failed: true })));
    };
    load();
    const t = setInterval(load, WIRE_MS);
    document.addEventListener("visibilitychange", load);
    return () => { live = false; clearInterval(t); document.removeEventListener("visibilitychange", load); };
  }, []);
  return state;
}

function useCards() {
  const [state, setState] = useState<{ cards: Card[]; failed: boolean }>({ cards: [], failed: false });
  useEffect(() => {
    let live = true;
    fetch("/canton/data/analyst-cards.json")
      .then((r) => (r.ok ? (r.json() as Promise<{ cards: Card[] }>) : Promise.reject(new Error("cards"))))
      .then((j) => live && setState({ cards: j.cards, failed: false }))
      .catch(() => live && setState({ cards: [], failed: true }));
    return () => { live = false; };
  }, []);
  return state;
}

function Company({ label, value, onChange, listId }: { label: string; value: string; onChange: (v: string) => void; listId: string }) {
  return <input aria-label={label} placeholder={label} value={value} list={listId} onChange={(e) => onChange(e.target.value.slice(0, 80))} />;
}

/** Ready-made jobs: a briefing, one company, or two side by side. */
function Jobs({ cards, busy, run }: { cards: Card[]; busy: boolean; run: (q: string, m: AnalystMode) => void }) {
  const [one, setOne] = useState(""), [a, setA] = useState(""), [b, setB] = useState("");
  const list = useId();
  const go = (e: FormEvent, q: string, m: AnalystMode) => { e.preventDefault(); if (!busy) run(q, m); };
  return (
    <div className="dsk-jobs">
      <datalist id={list}>{cards.map((c) => <option key={c.id} value={c.name} />)}</datalist>
      <div className="dsk-job">
        <h2>Brief me</h2>
        <p>What changed on Canton, newest first.</p>
        <div className="dsk-row">
          <button type="button" className="dsk-btn" disabled={busy} onClick={() => run("Brief me on Canton: the last 24 hours (days: 1).", "brief")}>Last 24 hours</button>
          <button type="button" className="dsk-btn" disabled={busy} onClick={() => run("Brief me on Canton: the last 7 days (days: 7).", "brief")}>Last 7 days</button>
        </div>
      </div>
      <form className="dsk-job" onSubmit={(e) => go(e, `Give me a full profile of ${one.trim()}: what it does, its role on Canton, its GitHub activity, its latest news and its open questions.`, "deep")}>
        <h2>Profile a company</h2>
        <p>Role, code, news and open questions.</p>
        <div className="dsk-row">
          <Company label="Company" value={one} onChange={setOne} listId={list} />
          <button type="submit" className="dsk-btn" disabled={busy || !one.trim()}>Profile</button>
        </div>
      </form>
      <form className="dsk-job" onSubmit={(e) => go(e, `Compare ${a.trim()} and ${b.trim()} on Canton in a table: role, product, code activity, partners and latest news. Then say how they differ in one sentence.`, "answer")}>
        <h2>Compare two</h2>
        <p>Side by side in one table.</p>
        <div className="dsk-row">
          <Company label="First" value={a} onChange={setA} listId={list} />
          <Company label="Second" value={b} onChange={setB} listId={list} />
          <button type="submit" className="dsk-btn" disabled={busy || !a.trim() || !b.trim()}>Compare</button>
        </div>
      </form>
    </div>
  );
}

function Steps({ turn, live, status }: { turn: Turn; live: boolean; status: string }) {
  const steps = turn.steps ?? [];
  if (live && !turn.content)
    return (
      <ol className="dsk-steps" aria-label="What the analyst is doing">
        {steps.slice(0, -1).map((s, i) => <li key={i}>{s.text}</li>)}
        <li className="on">{status || "Starting"}</li>
      </ol>
    );
  if (!steps.length || live) return null;
  const sources = turn.sources ?? [];
  const web = sources.filter((s) => s.via === "web" || s.via === "page").length;
  return (
    <details className="dsk-trail">
      <summary>
        {turn.ms ? `Answered in ${Math.max(1, Math.round(turn.ms / 1000))}s. ` : ""}
        {sources.length} {sources.length === 1 ? "source" : "sources"} opened, {web} from the live web
      </summary>
      <ol className="dsk-steps">{steps.map((s, i) => <li key={i}>{s.text}</li>)}</ol>
    </details>
  );
}

function AnswerTools({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const [talking, setTalking] = useState(false);
  const canTalk = typeof window !== "undefined" && "speechSynthesis" in window;
  useEffect(() => () => { if (canTalk) window.speechSynthesis.cancel(); }, [canTalk]);
  const talk = () => {
    window.speechSynthesis.cancel();
    if (talking) return setTalking(false);
    const u = new SpeechSynthesisUtterance(spoken(text));
    u.onend = u.onerror = () => setTalking(false);
    window.speechSynthesis.speak(u);
    setTalking(true);
  };
  return (
    <span className="dsk-tools">
      {canTalk && <button type="button" onClick={talk} aria-label={talking ? "Stop reading" : "Read aloud"} title={talking ? "Stop reading" : "Read aloud"}>{talking ? <VolumeX /> : <Volume2 />}</button>}
      <button type="button" aria-label={copied ? "Copied" : "Copy answer"} title={copied ? "Copied" : "Copy answer"}
        onClick={() => void navigator.clipboard.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1600); }).catch(() => {})}>
        {copied ? <Check /> : <Copy />}
      </button>
    </span>
  );
}

const NEXT: { label: string; q: string; mode: AnalystMode }[] = [
  { label: "Go deeper", q: "Go deeper on that.", mode: "deep" },
  { label: "Explain it simply", q: "Explain that simply.", mode: "simple" },
  { label: "Argue both sides", q: "Argue both sides of that.", mode: "debate" },
  { label: "What is newest on this?", q: "What is the newest development on that, from the last few days?", mode: "answer" },
];

function SourceList({ title, list }: { title: string; list: Source[] }) {
  if (!list.length) return null;
  return (
    <section>
      <h3>{title} <span>{list.length}</span></h3>
      <ul>
        {list.map((s) => {
          const { Icon, label } = ENGINE[s.via ?? "site"];
          return (
            <li key={s.url}>
              <a href={s.url} target="_blank" rel="nofollow noopener noreferrer">
                <Icon aria-label={label} />
                <span><b>{s.title}</b><small>{hostOf(s.url)}{s.date && ago(s.date) ? `, ${ago(s.date)} old` : ""}</small></span>
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function AnalystDesk() {
  const { turns, busy, status, ask, stop, reset } = useAgent(null, true);
  const wire = useWire();
  const { cards, failed } = useCards();
  const [draft, setDraft] = useState("");
  const [mode, setMode] = useState<AnalystMode>("answer");
  const [tab, setTab] = useState<Tab>("wire");
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const latest = useRef<HTMLElement>(null);

  const run = (q: string, m: AnalystMode = mode) => {
    if (!q.trim() || busy) return;
    setPicked(null);
    // Someone mid-game keeps the game while the analyst works.
    if (tab !== "play") setTab("evidence");
    void ask(q, m);
  };
  const send = (e?: FormEvent) => {
    e?.preventDefault();
    if (!draft.trim() || busy) return;
    run(draft);
    setDraft("");
  };
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) send(e);
  };

  // A new question goes to the top of the view; the reader keeps their place while the answer arrives.
  const asked = turns.filter((t) => t.role === "user").length;
  useEffect(() => {
    if (busy) latest.current?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [asked, busy]);

  const started = turns.length > 0;
  const shownAt = picked ?? turns.length - 1;
  const shown = turns[shownAt]?.role === "assistant" ? turns[shownAt] : undefined;
  const evidence = useMemo(() => sortEvidence(shown?.content ?? "", shown?.sources), [shown?.content, shown?.sources]);
  const found = evidence.cited.length + evidence.read.length;
  const showTab = (t: Tab) => { setTab(t); setOpen(true); };

  const composer = (
    <form className="dsk-ask" onSubmit={send}>
      <textarea ref={box} rows={started ? 1 : 2} value={draft} onChange={(e) => setDraft(e.target.value.slice(0, 2000))} onKeyDown={onKey}
        placeholder={started ? "Ask a follow-up" : "Ask about a company, a validator, a white paper or today's news"} aria-label="Your question" />
      <div className="dsk-askbar">
        <div className="dsk-modes" role="radiogroup" aria-label="Kind of answer">
          {MODES.map((m) => (
            <label key={m.key} title={m.hint}><input type="radio" name="analyst-mode" checked={mode === m.key} onChange={() => setMode(m.key)} /><span>{m.label}</span></label>
          ))}
        </div>
        {busy
          ? <button type="button" className="dsk-send" onClick={stop} aria-label="Stop" title="Stop"><Square /></button>
          : <button type="submit" className="dsk-send" disabled={!draft.trim()} aria-label="Ask" title="Ask"><ArrowUp /></button>}
      </div>
    </form>
  );

  return (
    <main className={`ana-page dsk${started ? " started" : ""}`}>
      <div className="dsk-main">
        <div className="dsk-scroll">
          {!started ? (
            <div key="start" className="dsk-start">
              <h1><span className="page-heading-primary">Ask anything about Canton.</span> <span className="page-heading-secondary">Watch it get checked.</span></h1>
              <p className="dsk-lede">The Analyst reads our Canton data and searches the live web at the same time, then links every claim to where it came from.</p>
              {composer}
              <Jobs cards={cards} busy={busy} run={run} />
            </div>
          ) : (
            <div key="thread" className="dsk-thread" aria-live="polite" aria-busy={busy}>
              {turns.map((t, i) => {
                const last = i === turns.length - 1;
                if (t.role === "user")
                  return <h2 key={i} ref={i >= turns.length - 2 ? (latest as never) : undefined} className="dsk-q">{t.content.replace(/ \(days: \d+\)/, "")}</h2>;
                const live = busy && last;
                return (
                  <article key={i} className={`dsk-a${live ? " live" : ""}`}>
                    <Steps turn={t} live={live} status={status} />
                    {t.content ? <Markdown text={t.content} /> : !live && !t.error ? <p className="dsk-quiet">Stopped before an answer.</p> : null}
                    {t.error && <p className="dsk-err" role="alert">{t.error}</p>}
                    {!live && t.content && (
                      <div className="dsk-after">
                        {last && NEXT.filter((n) => n.mode === "answer" || n.mode !== t.mode).map((n) => <button key={n.label} type="button" className="dsk-btn" onClick={() => run(n.q, n.mode)}>{n.label}</button>)}
                        {!!t.sources?.length && <button type="button" className="dsk-btn quiet" aria-pressed={shownAt === i && tab === "evidence"} onClick={() => { setPicked(i); showTab("evidence"); }}>Sources</button>}
                        <AnswerTools text={t.content} />
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
        {started && <div className="dsk-dock">{composer}</div>}
        <div className="dsk-foot">
          <details><summary>Not investment advice. Answers can be wrong: check the source.</summary><p>{DISCLAIMER}</p></details>
          {started && <button type="button" onClick={() => { reset(); setPicked(null); setTab("wire"); box.current?.focus(); }}>New conversation</button>}
        </div>
      </div>

      <div className="dsk-openers">
        {started && <button type="button" onClick={() => showTab("evidence")}>Evidence {found || ""}</button>}
        <button type="button" onClick={() => showTab("wire")}>Live wire</button>
        <button type="button" onClick={() => showTab("play")}>Play</button>
      </div>
      <aside className={`dsk-side${open ? " open" : ""}`} aria-label="Evidence, live wire and game">
        <div className="dsk-tabs" role="tablist">
          {([["evidence", "Evidence"], ["wire", "Live wire"], ["play", "Know Canton"]] as [Tab, string][]).map(([k, l]) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{l}{k === "evidence" && found > 0 ? <i>{found}</i> : null}</button>
          ))}
          <button type="button" className="dsk-close" onClick={() => setOpen(false)}>Close</button>
        </div>
        <div className="dsk-pane" role="tabpanel">
          {tab === "evidence" && (found ? (
            <div className="dsk-ev">
              <SourceList title="Linked in the answer" list={evidence.cited} />
              <SourceList title={busy && shownAt === turns.length - 1 ? "Reading now" : "Also read"} list={evidence.read} />
            </div>
          ) : <p className="dsk-quiet">{busy ? "Sources appear here as the Analyst opens them." : "Ask a question and every source the Analyst opens is listed here."}</p>)}
          {tab === "wire" && (
            <div className="dsk-wire">
              {!wire.items.length && <p className="dsk-quiet">{wire.failed ? "The live wire is not answering. It tries again every minute." : "Loading the newest signals."}</p>}
              {wire.items.map((s) => (
                <div key={s.id}>
                  <time dateTime={s.published_at ?? undefined}>{ago(s.published_at)}</time>
                  <a href={`/signals/${feedSlug(s.title)}`}>{s.title}</a>
                  <button type="button" className="dsk-btn quiet" disabled={busy} onClick={() => { setOpen(false); run(`What does this mean for Canton: "${s.title}"?`, "answer"); }}>Ask</button>
                </div>
              ))}
            </div>
          )}
          {/* Kept mounted so a streak survives a look at the evidence. */}
          <div hidden={tab !== "play"}><KnowCanton cards={cards} failed={failed} busy={busy} onAsk={(q) => { setOpen(false); run(q, "answer"); }} /></div>
        </div>
      </aside>
    </main>
  );
}
