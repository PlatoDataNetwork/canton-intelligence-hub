import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";

import { DISCLAIMER, STARTERS } from "./copy";
import { Markdown } from "./markdown";
import { ProjectCard } from "./ProjectCard";
import { useAgent, type Focus } from "./useAgent";
import { useNetworkBridge } from "@/network/agent-bridge";


// The filings assistant's chat panel, shared by the /ask page and the floating launcher.

export function AgentChat({ compact = false, focus = null, onClearFocus, persist = false, prompt = null }: { prompt?: { id: number; text: string } | null; compact?: boolean; focus?: Focus | null; onClearFocus?: () => void; persist?: boolean }) {
  const { ready, turns, busy, status, ask, stop, reset } = useAgent(focus, persist);
  const page = useNetworkBridge();
  const [draft, setDraft] = useState("");
  const [panel, setPanel] = useState<{ title: string; url: string } | null>(null);
  const log = useRef<HTMLDivElement>(null);
  const [ideas, setIdeas] = useState<string[]>([]);
  const [ideasBusy, setIdeasBusy] = useState(false);
  const shown = useRef<string[]>([]);
  const started = useRef<string | null>(null);



  const asked = useRef<number | null>(null);
  useEffect(() => {
    // Wait for the saved chat: asking first would drop it, or have it overwrite this question.
    if (!ready || !prompt || asked.current === prompt.id || busy) return;
    asked.current = prompt.id;
    void ask(prompt.text);
  }, [ready, prompt, busy, ask]);

  // A new project focus starts a fresh chat; the greeting is a static welcome, not a generated reply.
  useEffect(() => {
    if (!focus || started.current === focus.id) return;
    started.current = focus.id;
    shown.current = [];
    reset();
    setIdeas([]);
  }, [focus, reset]);

  // Fresh, never-repeated questions: on focus, and again after every finished answer.
  const lastAnswer = turns.at(-1)?.role === "assistant" ? (turns.at(-1)?.content ?? "") : "";
  useEffect(() => {
    if (!focus || busy) return;
    if (turns.length && !lastAnswer) return;
    const ctrl = new AbortController();
    setIdeasBusy(true);
    const avoid = [...shown.current, ...turns.filter((t) => t.role === "user").map((t) => t.content)];
    fetch("/api/agent", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "suggest", focus, avoid, lastAnswer }),
      signal: ctrl.signal,
    })
      .then((r) => r.json() as Promise<{ questions?: string[] }>)
      .then((j) => {
        const q = j.questions ?? [];
        shown.current = [...shown.current, ...q].slice(-40);
        setIdeas(q);
      })
      .catch(() => {})
      .finally(() => !ctrl.signal.aborted && setIdeasBusy(false));
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus?.id, busy, turns.length]);

  useEffect(() => {
    // scroll the log only: scrollIntoView would also scroll the page and the panel around it
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [turns, status]);

  const send = (e?: FormEvent) => {
    e?.preventDefault();
    if (!draft.trim() || busy) return;
    void ask(draft);
    setDraft("");
  };
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) send(e);
  };

  return (
    <div className={`owa-chat${compact ? " compact" : ""}`}>
      <div className="owa-log" aria-live="polite" ref={log}>
        {focus && <ProjectCard focus={focus} onClose={() => { started.current = null; onClearFocus?.(); reset(); setIdeas([]); }} />}
        {focus && !turns.length && (
          <div className="owa-a owa-bubble owa-welcome">
            <p className="owa-hello">Hello — I'm the Canton Signals agent.</p>
            <p>
              I've pulled up <strong>{focus.name}</strong> for you. Ask me anything about what they do,
              how they use the Canton Network, their GitHub activity, or recent news — I'll answer from
              our project database first and cite the sources I use.
            </p>
            <p className="owa-dim">Pick a question below, or type your own.</p>
          </div>
        )}
        {!turns.length && !focus && (
          <div className="owa-intro">
            <p>
              {page
                ? "Ask about what is on the Network page. I read the same data, keep your filters in mind, and can change the view for you."
                : "Ask about the Canton Network: companies, validators, apps, GitHub activity, white papers, news and the CIPX index."}
            </p>
            <div className="owa-starters">
              {(page?.starters ?? STARTERS).map((s) => (
                <button key={s} type="button" onClick={() => void ask(s)} disabled={busy}>
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
        {turns.map((t, i) =>
          t.role === "user" ? (
            <div key={i} className="owa-q">
              {t.content}
            </div>
          ) : (
            <div key={i} className={`owa-a${focus ? " owa-bubble" : ""}${busy && i === turns.length - 1 && t.content ? " owa-live" : ""}`}>
              {t.content ? (
                <Markdown text={t.content} />
              ) : busy && i === turns.length - 1 ? null : t.error ? null : (
                <p className="owa-dim">No answer.</p>
              )}
              {busy && i === turns.length - 1 && !t.content && (
                <p className="owa-status">
                  <i />
                  {t.content ? "Writing" : status || "Thinking"}
                </p>
              )}
              {t.error && <p className="owa-err">{t.error}</p>}
              {!(busy && i === turns.length - 1) && citedOnly(t.content, t.sources).length > 0 && (
                <div className="owa-src">
                  <span>Sources</span>
                  {citedOnly(t.content, t.sources).map((s, n) => (
                    <a key={s.url} className="owa-chip" href={s.url} target="_blank" rel="nofollow noopener noreferrer">
                      <i>{n + 1}</i>
                      <em>{s.title}</em>
                    </a>
                  ))}
                </div>
              )}
            </div>
          ),
        )}
        {focus && !busy && (ideasBusy || ideas.length > 0) && (
          <div className="owa-intro owa-follow">
            <p>{turns.length ? "Follow up" : `What people are asking about ${focus.name} right now`}</p>
            {ideasBusy ? (
              <p className="owa-status"><i />Reading the latest news</p>
            ) : (
              <div className="owa-starters">
                {ideas.map((q) => (
                  <button key={q} type="button" onClick={() => void ask(q)}>{q}</button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
      {page && !focus && <p className="owa-context" title="Sent with each question">Looking at: {page.label}</p>}
      <form className="owa-form" onSubmit={send}>
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value.slice(0, 2000))}
          onKeyDown={onKey}
          placeholder={focus ? `Ask about ${focus.name}` : page ? "Ask about this view" : "Ask about Canton"}
          rows={compact ? 2 : 3}
          aria-label="Your question"
        />
        <div className="owa-actions">
          {!!turns.length && (
            <button type="button" className="owa-ghost" onClick={reset} disabled={busy}>
              New chat
            </button>
          )}
          {busy ? (
            <button type="button" className="owa-send" onClick={stop}>
              Stop
            </button>
          ) : (
            <button type="submit" className="owa-send" disabled={!draft.trim()}>
              Ask
            </button>
          )}
        </div>
      </form>
      <div className="owa-note">
        <details>
          <summary>Cited sources · Not investment advice · Details</summary>
          <p>{DISCLAIMER}</p>
        </details>
      </div>
      {panel && (
        <div className="owa-srcpanel" role="dialog" aria-label="Source preview">
          <header>
            <div>
              <b>{panel.title}</b>
              <span>{(() => { try { return new URL(panel.url).hostname; } catch { return panel.url; } })()}</span>
            </div>
            <a href={panel.url} target="_blank" rel="nofollow noopener noreferrer">
              Open ↗
            </a>
            <button type="button" onClick={() => setPanel(null)} aria-label="Close source preview" title="Close">
              ×
            </button>
          </header>
          <iframe src={panel.url} title={panel.title} sandbox="allow-scripts allow-same-origin" />
          <p className="owa-srcpanel-note">If the preview stays blank, the site blocks embedding — use Open ↗ instead.</p>
        </div>
      )}
    </div>
  );
}

const normUrl = (u: string) => u.replace(/^https?:\/\/(www\.)?/, "").replace(/[/#?]+$/, "").toLowerCase();
/** Only sources whose link actually appears in the answer text. */
function citedOnly(text: string, sources?: { title: string; url: string }[]) {
  if (!text || !sources?.length) return [];
  const body = text.toLowerCase();
  const seen = new Set<string>();
  return sources.filter((s) => {
    const k = normUrl(s.url);
    if (!k || seen.has(k) || !body.includes(k)) return false;
    seen.add(k);
    return true;
  });
}
