/**
 * The analyst console.
 *
 * Two states in one component, because they share the sources panel, the composer and the thread:
 *   - **Landing** (no chat open): the headline, the research-area pills and a nine-card prompt grid.
 *   - **Thread** (a chat id in the URL): the question, the answer, its sources and the follow-ups.
 *
 * Every question opens a chat at `/analyst/<uuid>`, so a thread is a link — it can be sent to someone,
 * reopened from History, or kept in a tab. Threads live in localStorage: the dashboard has no user
 * accounts and no server-side session, and a research thread is the reader's own working note rather
 * than something to collect centrally.
 *
 * The two halves of a question are deliberately independent. `/api/web` answers first and fills the
 * sources panel while the analysis is still being written, which is what the design shows — the reader
 * has something to read during the wait. If the analyst is unkeyed the sources still arrive, and the
 * page says what is missing rather than looking broken.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Globe,
  Mic,
  Pin,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  Square,
  ThumbsDown,
  ThumbsUp,
  X,
} from "lucide-react";
import Markdown from "react-markdown";

import config from "@/dashboard.config";
import { store } from "@/dash/lib";
import { AREAS, pickPrompts, type Prompt } from "./prompts";
import type { WebHit } from "./websearch";

const K = `${config.key}-analyst`;

export type Turn = {
  id: string;
  question: string;
  /** null while the answer is still being written. */
  markdown: string | null;
  followups: string[];
  sources: { n: number; title: string; url?: string; kind: "filing" | "web" }[];
  error?: string;
  at: string;
};

export type Chat = { id: string; title: string; at: string; turns: Turn[]; hits: WebHit[] };

const uuid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(16)}-${Math.random().toString(16).slice(2, 10)}`;

/* ---------------------------------------------------------------- storage */

const INDEX = `${K}-index`;
const chatKey = (id: string) => `${K}-chat-${id}`;

function readIndex(): { id: string; title: string; at: string }[] {
  try {
    const raw = store.get(INDEX);
    return raw ? (JSON.parse(raw) as { id: string; title: string; at: string }[]) : [];
  } catch {
    return [];
  }
}

export function readChat(id: string): Chat | null {
  try {
    const raw = store.get(chatKey(id));
    return raw ? (JSON.parse(raw) as Chat) : null;
  } catch {
    return null;
  }
}

function writeChat(c: Chat) {
  store.set(chatKey(c.id), JSON.stringify(c));
  const idx = readIndex().filter((x) => x.id !== c.id);
  // Newest first, and capped: this is a working note, not an archive, and localStorage is small.
  idx.unshift({ id: c.id, title: c.title, at: c.at });
  store.set(INDEX, JSON.stringify(idx.slice(0, 50)));
}

/* ---------------------------------------------------------------- the console */

export function Console({
  chatId,
  onOpen,
  onClose,
}: {
  /** The chat in the URL, or null on the landing page. */
  chatId: string | null;
  /** Navigate to a chat (pushes /analyst/<id>). */
  onOpen: (id: string) => void;
  /** Navigate back to the landing page. */
  onClose: () => void;
}) {
  const [area, setArea] = useState(() => store.get(`${K}-area`) ?? AREAS[0]!.key);
  const [seed, setSeed] = useState(0);
  const [chat, setChat] = useState<Chat | null>(null);
  const [hits, setHits] = useState<WebHit[]>([]);
  const [webState, setWebState] = useState<"idle" | "loading" | "off" | "error" | "done">("idle");
  const [webNote, setWebNote] = useState<string | null>(null);
  const [panel, setPanel] = useState(true);
  const [history, setHistory] = useState(false);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState("");
  const abort = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  /**
   * Which chat this component has already loaded. Asking the first question navigates to
   * /analyst/<new id> while the search is still running, which re-fires the effect below — without
   * this guard it would reset `webState` to "idle" mid-flight and blank the panel that is already
   * searching. Only a genuine change of thread should reload from storage.
   */
  const loaded = useRef<string | null>(null);

  // Load the chat named in the URL. A bad or cleared id falls back to the landing page rather than
  // rendering an empty thread.
  useEffect(() => {
    if (!chatId) {
      loaded.current = null;
      setChat(null);
      setHits([]);
      setWebState("idle");
      setWebNote(null);
      return;
    }
    if (loaded.current === chatId) return;
    const c = readChat(chatId);
    if (!c) {
      onClose();
      return;
    }
    loaded.current = chatId;
    setChat(c);
    setHits(c.hits ?? []);
    setWebState(c.hits?.length ? "done" : "idle");
  }, [chatId, onClose]);

  useEffect(() => store.set(`${K}-area`, area), [area]);

  const prompts = useMemo(() => pickPrompts(area, seed), [area, seed]);
  const areaMeta = AREAS.find((a) => a.key === area) ?? AREAS[0]!;

  /** Ask a question: open or extend a chat, fetch sources, then the analysis. */
  const ask = useCallback(
    async (question: string, existing: Chat | null) => {
      const q = question.replace(/\s+/g, " ").trim();
      if (!q || busy) return;

      const turn: Turn = {
        id: uuid(),
        question: q,
        markdown: null,
        followups: [],
        sources: [],
        at: new Date().toISOString(),
      };
      const c: Chat = existing ?? {
        id: uuid(),
        title: q.slice(0, 90),
        at: new Date().toISOString(),
        turns: [],
        hits: [],
      };
      c.turns = [...c.turns, turn];
      c.at = turn.at;
      writeChat(c);
      loaded.current = c.id;
      setChat({ ...c });
      setDraft("");
      setBusy(true);
      if (!existing) onOpen(c.id);

      const ctrl = new AbortController();
      abort.current = ctrl;

      // 1. Sources first, so the panel fills while the analysis is still being written.
      setWebState("loading");
      let found: WebHit[] = [];
      try {
        const r = await fetch(`/api/web?q=${encodeURIComponent(q)}`, { signal: ctrl.signal });
        const j = (await r.json()) as {
          configured?: boolean;
          results?: WebHit[];
          detail?: string;
          error?: string;
        };
        if (j.configured === false) {
          setWebState("off");
          setWebNote(j.detail ?? null);
        } else if (j.error) {
          setWebState("error");
          setWebNote(j.error);
        } else {
          found = j.results ?? [];
          setWebState("done");
          setWebNote(null);
        }
      } catch (e) {
        if ((e as Error).name !== "AbortError") {
          setWebState("error");
          setWebNote("Could not reach the search provider.");
        }
      }
      setHits(found);
      c.hits = found;
      writeChat(c);

      // 2. The analysis, citing the same list the panel is showing.
      try {
        const r = await fetch("/api/analyst", {
          method: "POST",
          headers: { "content-type": "application/json" },
          signal: ctrl.signal,
          body: JSON.stringify({
            question: q,
            sources: found,
            history: c.turns.slice(0, -1).flatMap((t) =>
              t.markdown
                ? [
                    { role: "user" as const, content: t.question },
                    { role: "assistant" as const, content: t.markdown },
                  ]
                : [],
            ),
          }),
        });
        let done: Turn;
        if (!(r.headers.get("content-type") ?? "").includes("ndjson") || !r.body) {
          const j = (await r.json()) as { error?: { detail?: string } };
          done = { ...turn, error: j.error?.detail ?? "The analyst could not answer this question." };
        } else {
          const reader = r.body.pipeThrough(new TextDecoderStream()).getReader();
          let buf = "";
          let live = "";
          let sources: Turn["sources"] = [];
          let final: Turn | null = null;
          for (;;) {
            const { value, done: end } = await reader.read();
            if (end) break;
            buf += value;
            let nl: number;
            while ((nl = buf.indexOf("\n")) !== -1) {
              const raw = buf.slice(0, nl).trim();
              buf = buf.slice(nl + 1);
              if (!raw) continue;
              const ev = JSON.parse(raw) as {
                type: string;
                text?: string;
                detail?: string;
                markdown?: string;
                followups?: string[];
                sources?: Turn["sources"];
              };
              if (ev.type === "sources") sources = ev.sources ?? [];
              else if (ev.type === "delta") {
                live += ev.text ?? "";
                // Hide the follow-up block while it is still being written.
                const cut = live.lastIndexOf("\n---");
                const shown = { ...turn, sources, markdown: cut === -1 ? live : live.slice(0, cut) };
                c.turns = [...c.turns.slice(0, -1), shown];
                setChat({ ...c });
              } else if (ev.type === "done")
                final = {
                  ...turn,
                  markdown: ev.markdown ?? live,
                  followups: ev.followups ?? [],
                  sources,
                };
              else if (ev.type === "error")
                final = { ...turn, error: ev.detail ?? "The analyst could not answer this question." };
            }
          }
          done = final ?? (live ? { ...turn, markdown: live, sources } : { ...turn, error: "The analyst stopped before answering." });
        }
        c.turns = [...c.turns.slice(0, -1), done];
      } catch (e) {
        const detail =
          (e as Error).name === "AbortError" ? "Stopped." : "The analyst could not be reached.";
        c.turns = [...c.turns.slice(0, -1), { ...turn, error: detail }];
      }
      writeChat(c);
      setChat({ ...c });
      setBusy(false);
      abort.current = null;
    },
    [busy, onOpen],
  );

  const stop = () => {
    abort.current?.abort();
    abort.current = null;
    setBusy(false);
  };

  // Keep the newest turn in view as it arrives. Depends on the count, not the chat: the chat object
  // is replaced on every state write, and scrolling on each of those would fight the reader.
  const turnCount = chat?.turns.length ?? 0;
  useEffect(() => {
    if (turnCount) endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [turnCount, busy]);

  const idx = readIndex();

  return (
    <div className="an" data-panel={panel && chat ? "1" : undefined}>
      <div className="an-main">
        <header className="an-top">
          <button type="button" className="an-chip" onClick={() => setHistory((h) => !h)}>
            <Clock aria-hidden="true" />
            <span>History</span>
          </button>
          {chat ? (
            <div className="an-top-right">
              <button type="button" className="an-chip" onClick={() => setPanel((p) => !p)}>
                <Globe aria-hidden="true" />
                <span>
                  {panel ? "Hide" : "Show"} sources{hits.length ? ` (${hits.length})` : ""}
                </span>
              </button>
              <button type="button" className="an-chip an-chip-solid" onClick={onClose}>
                <Plus aria-hidden="true" />
                <span>New research</span>
              </button>
              <button type="button" className="an-chip an-chip-ghost" onClick={onClose}>
                Clear
              </button>
            </div>
          ) : null}
        </header>

        {history ? (
          <div className="an-history">
            <div className="an-history-head">
              <b>Recent research</b>
              <button type="button" aria-label="Close history" onClick={() => setHistory(false)}>
                <X aria-hidden="true" />
              </button>
            </div>
            {idx.length === 0 ? (
              <p className="an-note">Nothing yet. Every question you ask is kept here.</p>
            ) : (
              <ul>
                {idx.map((h) => (
                  <li key={h.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setHistory(false);
                        onOpen(h.id);
                      }}
                    >
                      <span>{h.title}</span>
                      <time dateTime={h.at}>{new Date(h.at).toLocaleDateString()}</time>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}

        {!chat ? (
          /* ---------------------------------------------------------------- landing */
          <div className="an-land">
            <div className="an-pin" aria-hidden="true">
              <Pin />
            </div>
            <h1>
              Institutional-Grade Research.
              <br />
              On Demand. Always On.
            </h1>
            <p className="an-sub">
              Source-cited intelligence on {config.company.legal}, its filings and its competitors.
              <br />
              Pick a research area, launch a prompt, or ask your own question below.
            </p>

            <div className="an-pills" role="tablist" aria-label="Research area">
              {AREAS.map((a) => (
                <button
                  key={a.key}
                  type="button"
                  role="tab"
                  aria-selected={a.key === area}
                  onClick={() => {
                    setArea(a.key);
                    setSeed(0);
                  }}
                >
                  {a.label}
                </button>
              ))}
            </div>
            <p className="an-blurb">{areaMeta.blurb}</p>

            <div className="an-grid">
              {prompts.map((p: Prompt) => (
                <article key={p.q} className="an-card">
                  <p className="an-eyebrow">
                    <b>{config.company.ticker}</b> <span>{p.tag}</span>
                  </p>
                  <p className="an-q">{p.q}</p>
                  <button type="button" className="an-go" onClick={() => void ask(p.q, null)}>
                    Generate analysis <ArrowRight aria-hidden="true" />
                  </button>
                </article>
              ))}
            </div>

            <button type="button" className="an-regen" onClick={() => setSeed((s) => s + 1)}>
              <RefreshCw aria-hidden="true" /> Regenerate prompts
            </button>
          </div>
        ) : (
          /* ---------------------------------------------------------------- thread */
          <div className="an-thread">
            {chat.turns.map((t, i) => (
              <Answer
                key={t.id}
                turn={t}
                busy={busy && i === chat.turns.length - 1}
                hits={hits}
                onAsk={(q) => void ask(q, chat)}
                onRetry={() => {
                  const c = { ...chat, turns: chat.turns.slice(0, i) };
                  setChat(c);
                  void ask(t.question, c);
                }}
              />
            ))}
            <div ref={endRef} />
          </div>
        )}

        <div className="an-composer">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void ask(draft, chat);
            }}
          >
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Ask Me Anything"
              aria-label="Ask a research question"
              autoComplete="off"
            />
            <Dictate onText={(t) => setDraft((d) => (d ? `${d} ${t}` : t))} />
            {busy ? (
              <button type="button" className="an-send an-stop" onClick={stop} aria-label="Stop">
                <Square aria-hidden="true" />
              </button>
            ) : (
              <button type="submit" className="an-send" aria-label="Ask" disabled={!draft.trim()}>
                <Send aria-hidden="true" />
              </button>
            )}
          </form>
          <p className="an-legal">
            AI-generated research is for informational purposes only · Not investment advice
          </p>
        </div>
      </div>

      {chat ? (
        <WebPanel
          open={panel}
          hits={hits}
          state={webState}
          note={webNote}
          onClose={() => setPanel(false)}
          onOpen={() => setPanel(true)}
        />
      ) : null}
    </div>
  );
}

/* ---------------------------------------------------------------- one answer */

function Answer({
  turn,
  busy,
  hits,
  onAsk,
  onRetry,
}: {
  turn: Turn;
  busy: boolean;
  hits: WebHit[];
  onAsk: (q: string) => void;
  onRetry: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [vote, setVote] = useState<"up" | "down" | null>(null);

  return (
    <section className="an-turn" aria-label={turn.question}>
      <p className="an-asked">{turn.question}</p>

      {busy && !turn.markdown ? (
        <div className="an-wait" role="status">
          <RefreshCw className="an-spin" aria-hidden="true" />
          <div>
            <b>Analyzing your question…</b>
            <span>Gathering live information and preparing in-depth research.</span>
          </div>
        </div>
      ) : null}

      {turn.error ? <p className="an-err">{turn.error}</p> : null}

      {turn.markdown ? (
        <>
          <div className="an-body">
            <Markdown>{turn.markdown}</Markdown>
          </div>
          <p className="an-by">
            — <b>infiniti</b> research. <i>Generated {new Date(turn.at).toLocaleString()}</i>
          </p>

          <div className="an-acts">
            <button
              type="button"
              aria-label="Helpful"
              aria-pressed={vote === "up"}
              onClick={() => setVote(vote === "up" ? null : "up")}
            >
              <ThumbsUp aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Not helpful"
              aria-pressed={vote === "down"}
              onClick={() => setVote(vote === "down" ? null : "down")}
            >
              <ThumbsDown aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Copy"
              onClick={() => {
                void navigator.clipboard?.writeText(turn.markdown ?? "");
                setCopied(true);
                setTimeout(() => setCopied(false), 1400);
              }}
            >
              {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
            </button>
            <button type="button" aria-label="Ask again" onClick={onRetry}>
              <RotateCcw aria-hidden="true" />
            </button>
            {turn.sources.length ? (
              <span className="an-count">
                <Globe aria-hidden="true" /> {turn.sources.length} sources
              </span>
            ) : null}
          </div>

          {turn.sources.length ? (
            <div className="an-srcs">
              <p className="an-eyebrow">Sources</p>
              <div className="an-srcrow">
                {turn.sources.map((s) =>
                  s.url ? (
                    <a key={s.n} href={s.url} target="_blank" rel="noreferrer">
                      <SrcIcon host={hostOf(s.url)} />
                      <span>{hostOf(s.url)}</span>
                    </a>
                  ) : (
                    <span key={s.n} className="an-srcdoc" title={s.title}>
                      <SrcIcon host={docHost(s.title)} />
                      <span>{s.title}</span>
                    </span>
                  ),
                )}
              </div>
            </div>
          ) : null}

          {turn.followups.length ? (
            <div className="an-next">
              <h3>You may also want to ask</h3>
              {turn.followups.map((f) => (
                <button key={f} type="button" onClick={() => onAsk(f)}>
                  <span>{f}</span>
                  <em>
                    Ask <ArrowRight aria-hidden="true" />
                  </em>
                </button>
              ))}
            </div>
          ) : null}
        </>
      ) : null}

      {/* The panel is hidden on phones, so the sources it holds are repeated here rather than lost. */}
      {hits.length && turn.markdown ? (
        <details className="an-mobsrc">
          <summary>Related web results ({hits.length})</summary>
          <WebList hits={hits} />
        </details>
      ) : null}
    </section>
  );
}

const hostOf = (u: string) => {
  try {
    return new URL(u).hostname.replace(/^www\./, "");
  } catch {
    return u;
  }
};

/* ---------------------------------------------------------------- sources panel */

function WebPanel({
  open,
  hits,
  state,
  note,
  onClose,
  onOpen,
}: {
  open: boolean;
  hits: WebHit[];
  state: string;
  note: string | null;
  onClose: () => void;
  onOpen: () => void;
}) {
  return (
    <>
      {!open ? (
        <button
          type="button"
          className="an-tab"
          onClick={onOpen}
          aria-label="Show related web results"
        >
          <Globe aria-hidden="true" />
        </button>
      ) : null}
      <aside
        className="an-panel"
        data-open={open ? "1" : undefined}
        aria-label="Related web results"
      >
        <header>
          <Globe aria-hidden="true" />
          <b>Related web results</b>
          <button type="button" onClick={onClose} aria-label="Close">
            <X aria-hidden="true" />
          </button>
        </header>
        {state === "loading" ? <p className="an-note">Searching…</p> : null}
        {state === "off" || state === "error" ? <p className="an-note">{note}</p> : null}
        {state === "done" && hits.length === 0 ? (
          <p className="an-note">No web results for this question.</p>
        ) : null}
        {state === "idle" && hits.length === 0 ? (
          <p className="an-note">
            No web results were saved with this thread. Ask a follow-up below to search again.
          </p>
        ) : null}
        <WebList hits={hits} />
      </aside>
    </>
  );
}

function WebList({ hits }: { hits: WebHit[] }) {
  return (
    <ul className="an-hits">
      {hits.map((h) => (
        <li key={h.url}>
          <a href={h.url} target="_blank" rel="noreferrer">
            {h.favicon ? (
              <img src={h.favicon} alt="" width={18} height={18} loading="lazy" />
            ) : (
              <i />
            )}
            <span className="an-hit-t">{h.title}</span>
            <ExternalLink className="an-hit-x" aria-hidden="true" />
          </a>
          <p className="an-hit-h">{h.host}</p>
          {h.description ? <p className="an-hit-d">{h.description}</p> : null}
        </li>
      ))}
    </ul>
  );
}

/* ---------------------------------------------------------------- dictation */

/**
 * The mic in the design. Web Speech API where the browser has it, and absent where it does not —
 * a dead button would be worse than no button.
 */
function Dictate({ onText }: { onText: (t: string) => void }) {
  const [on, setOn] = useState(false);
  const rec = useRef<{ start: () => void; stop: () => void } | null>(null);
  const [has, setHas] = useState(false);

  useEffect(() => {
    const w = window as unknown as {
      SpeechRecognition?: new () => unknown;
      webkitSpeechRecognition?: new () => unknown;
    };
    setHas(!!(w.SpeechRecognition || w.webkitSpeechRecognition));
  }, []);

  if (!has) return null;

  const toggle = () => {
    if (on) {
      rec.current?.stop();
      setOn(false);
      return;
    }
    const w = window as unknown as {
      SpeechRecognition?: new () => Record<string, unknown>;
      webkitSpeechRecognition?: new () => Record<string, unknown>;
    };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) return;
    const r = new Ctor() as Record<string, unknown> & { start: () => void; stop: () => void };
    r["lang"] = "en-US";
    r["interimResults"] = false;
    r["onresult"] = (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => {
      const t = Array.from(e.results)
        .map((x) => x[0]?.transcript ?? "")
        .join(" ")
        .trim();
      if (t) onText(t);
    };
    r["onend"] = () => setOn(false);
    rec.current = r;
    r.start();
    setOn(true);
  };

  return (
    <button
      type="button"
      className="an-mic"
      aria-pressed={on}
      aria-label={on ? "Stop dictation" : "Dictate"}
      onClick={toggle}
    >
      <Mic aria-hidden="true" />
    </button>
  );
}

/** The site a dashboard source comes from, so its chip can carry that site's icon. */
function docHost(title: string): string {
  const t = title.toLowerCase();
  if (t.includes("yahoo") || t.includes("market data")) return "finance.yahoo.com";
  if (t.includes("nasdaq")) return "nasdaq.com";
  if (t.includes("finra")) return "finra.org";
  if (t.includes("audit") || t.includes("botric")) return "botric.ai";
  if (t.includes("fgcommunities")) return "ir.fgcommunities.com";
  // 10-Q, 10-K, 8-K and DEF 14A all come from EDGAR, and they are most of the list.
  return "sec.gov";
}

/** The source's favicon, fetched from the site at view time (nothing is copied into this repo). */
function SrcIcon({ host }: { host: string }) {
  return (
    <img
      className="an-srcfav"
      src={`https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=32`}
      alt=""
      width={16}
      height={16}
      loading="lazy"
    />
  );
}
