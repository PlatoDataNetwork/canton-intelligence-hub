import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";

import { DISCLAIMER, STARTERS } from "./copy";
import { Markdown } from "./markdown";
import { useAgent } from "./useAgent";


// The filings assistant's chat panel, shared by the /ask page and the floating launcher.

export function AgentChat({ compact = false }: { compact?: boolean }) {
  const { turns, busy, status, ask, stop, reset } = useAgent();
  const [draft, setDraft] = useState("");
  const log = useRef<HTMLDivElement>(null);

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
        {!turns.length && (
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
            <div key={i} className="owa-a">
              {t.content ? (
                <Markdown text={t.content} />
              ) : busy && i === turns.length - 1 ? null : t.error ? null : (
                <p className="owa-dim">No answer.</p>
              )}
              {busy && i === turns.length - 1 && (
                <p className="owa-status">
                  <i />
                  {status || "Writing"}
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
      </div>
      <form className="owa-form" onSubmit={send}>
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value.slice(0, 2000))}
          onKeyDown={onKey}
          placeholder="Ask about Canton"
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
