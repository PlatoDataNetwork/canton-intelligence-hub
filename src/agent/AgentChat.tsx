import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";

import { DISCLAIMER, STARTERS } from "./copy";
import { Markdown } from "./markdown";
import { ProjectCard } from "./ProjectCard";
import { useAgent, type Focus } from "./useAgent";


// The filings assistant's chat panel, shared by the /ask page and the floating launcher.

export function AgentChat({ compact = false, focus = null, onClearFocus }: { compact?: boolean; focus?: Focus | null; onClearFocus?: () => void }) {
  const { turns, busy, status, ask, stop, reset } = useAgent(focus);
  const [draft, setDraft] = useState("");
  const log = useRef<HTMLDivElement>(null);
  const [ideas, setIdeas] = useState<string[]>([]);
  const [ideasBusy, setIdeasBusy] = useState(false);
  const shown = useRef<string[]>([]);
  const started = useRef<string | null>(null);
  const intro = useRef<Focus | null>(null);

  // A new project focus starts a fresh chat and asks for an opening question set.
  useEffect(() => {
    if (!focus || started.current === focus.id) return;
    started.current = focus.id;
    shown.current = [];
    reset();
    setIdeas([]);
    intro.current = focus;
  }, [focus, reset]);

  // Open the conversation: once the chat is cleared, stream a short briefing so the visitor never faces a blank box.
  useEffect(() => {
    const f = intro.current;
    if (!f || turns.length || busy) return;
    // deferred a tick so the stored-chat restore in useAgent can't wipe the opening turn
    const t = setTimeout(() => {
      intro.current = null;
      void ask(`Brief me on ${f.name}: what they do, how they use Canton, and anything notable lately.`);
    }, 60);
    return () => clearTimeout(t);
  }, [turns.length, busy, ask]);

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
        {focus && <ProjectCard focus={focus} onClose={() => { started.current = null; intro.current = null; onClearFocus?.(); reset(); setIdeas([]); }} />}
        {!turns.length && !focus && (
          <div className="owa-intro">
            <p>
              Ask about the Canton Network: companies, validators, apps, GitHub activity,
              white papers, news and the CIP index.
            </p>
            <div className="owa-starters">
              {STARTERS.map((s) => (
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
              {!!t.sources?.length && (
                <div className="owa-src">
                  <span>Sources</span>
                  {t.sources.map((s) => (
                    <a key={s.url} href={s.url} target="_blank" rel="nofollow noopener noreferrer">
                      {s.title}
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
      <form className="owa-form" onSubmit={send}>
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value.slice(0, 2000))}
          onKeyDown={onKey}
          placeholder={focus ? `Ask about ${focus.name}` : "Ask about Canton"}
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
    </div>
  );
}
