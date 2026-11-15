import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";

import { DISCLAIMER, STARTERS } from "./copy";
import { Markdown } from "./markdown";
import { useAgent, type Focus } from "./useAgent";


const hostOf = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return ""; } };

function CopyButton({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return <button type="button" className="owa-ghost owa-copy" onClick={async () => { try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1500); } catch { /* clipboard unavailable */ } }}>{done ? "Copied" : "Copy answer"}</button>;
}

// The filings assistant's chat panel, shared by the /ask page and the floating launcher.

export function AgentChat({ compact = false, focus = null, onClearFocus }: { compact?: boolean; focus?: Focus | null; onClearFocus?: () => void }) {
  const { turns, busy, status, ask, stop, reset } = useAgent(focus);
  const [draft, setDraft] = useState("");
  const log = useRef<HTMLDivElement>(null);
  const [ideas, setIdeas] = useState<string[]>([]);
  const [ideasBusy, setIdeasBusy] = useState(false);
  const shown = useRef<string[]>([]);
  const started = useRef<string | null>(null);

  // A new project focus starts a fresh chat and asks for an opening question set.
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
      <div className="owa-log" role="log" aria-live="polite" ref={log} tabIndex={0} aria-label="Conversation">
        {focus && (
          <div className="owa-focus">
            <span>Analysing</span>
            <b>{focus.name}</b>
            <em>{focus.git ? "Git connected" : "No Git data"}</em>
            <button type="button" onClick={() => { started.current = null; onClearFocus?.(); reset(); setIdeas([]); }} aria-label="Stop focusing on this project">×</button>
          </div>
        )}
        {!turns.length && !focus && (
          <div className="owa-intro">
            <div className="owa-hero"><span className="owa-mark" aria-hidden>∞</span><div><b>Canton research assistant</b><small>Answers cite the Canton snapshot and live web sources.</small></div></div>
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
            <div key={i} className="owa-turn owa-turn-q">
              <span className="owa-who" aria-hidden>You</span>
              <div className="owa-q">{t.content}</div>
            </div>
          ) : (
            <article key={i} className="owa-turn owa-turn-a" aria-busy={busy && i === turns.length - 1}>
              <header className="owa-who"><span className="owa-mark" aria-hidden>∞</span><b>Canton Agent</b>{!!t.sources?.length && <em>{t.sources.length} sources</em>}</header>
              <div className="owa-a">
                {t.content ? (
                  <Markdown text={t.content} sources={t.sources} />
                ) : busy && i === turns.length - 1 ? (
                  <div className="owa-skel" aria-hidden><i /><i /><i /></div>
                ) : t.error ? null : (
                  <p className="owa-dim">No answer.</p>
                )}
                {busy && i === turns.length - 1 && (
                  <p className="owa-status" role="status">
                    <i />
                    {status || "Writing"}
                  </p>
                )}
                {t.error && (
                  <div className="owa-err" role="alert">
                    <p>{t.error}</p>
                    {!busy && turns[i - 1]?.role === "user" && <button type="button" className="owa-ghost" onClick={() => void ask(turns[i - 1]!.content)}>Retry</button>}
                  </div>
                )}
                {!!t.sources?.length && (
                  <section className="owa-src" aria-label="Sources">
                    <span>Sources</span>
                    <ol>
                      {t.sources.map((s, n) => (
                        <li key={s.url}>
                          <a href={s.url} target="_blank" rel="nofollow noopener noreferrer">
                            <i>{n + 1}</i><b>{s.title}</b><small>{hostOf(s.url)}</small>
                          </a>
                        </li>
                      ))}
                    </ol>
                  </section>
                )}
                {t.content && !(busy && i === turns.length - 1) && (
                  <div className="owa-tools"><CopyButton text={t.content} /></div>
                )}
              </div>
            </article>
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
