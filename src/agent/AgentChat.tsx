import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";

// Browser speech recognition (Chrome/Edge/Safari expose it under one of these).
type SpeechRec = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  start: () => void;
  stop: () => void;
};
const speechCtor = (): (new () => SpeechRec) | null => {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};

import { DISCLAIMER, STARTERS } from "./copy";
import { Markdown } from "./markdown";
import { ProjectCard } from "./ProjectCard";
import { useAgent, type Focus } from "./useAgent";


// The filings assistant's chat panel, shared by the /ask page and the floating launcher.

export function AgentChat({ compact = false, focus = null, onClearFocus, persist = false }: { compact?: boolean; focus?: Focus | null; onClearFocus?: () => void; persist?: boolean }) {
  const { turns, busy, status, ask, stop, reset } = useAgent(focus, persist);
  const [draft, setDraft] = useState("");
  const [panel, setPanel] = useState<{ title: string; url: string } | null>(null);
  const log = useRef<HTMLDivElement>(null);
  const [ideas, setIdeas] = useState<string[]>([]);
  const [ideasBusy, setIdeasBusy] = useState(false);
  const shown = useRef<string[]>([]);
  const started = useRef<string | null>(null);

  // Voice input: dictation appends to the draft; nothing is sent until the user presses Ask.
  const [listening, setListening] = useState(false);
  const rec = useRef<SpeechRec | null>(null);
  const [micSupported, setMicSupported] = useState(false);
  const [micNote, setMicNote] = useState("");
  useEffect(() => setMicSupported(speechCtor() !== null), []);
  const toggleMic = async () => {
    setMicNote("");
    if (listening) {
      rec.current?.stop();
      return;
    }
    const Ctor = speechCtor();
    if (!Ctor) return;
    // Ask for the microphone first so the browser shows its permission prompt.
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
    } catch {
      setMicNote(window.self !== window.top
        ? "Microphone is blocked in this embedded view. Open the site in its own tab to use the Mic."
        : "Microphone access was blocked. Allow it in your browser's address bar, then try again.");
      return;
    }
    const r = new Ctor();
    r.lang = navigator.language || "en-US";
    r.interimResults = true;
    r.continuous = true;
    let base = draft.trim();
    r.onresult = (e) => {
      let said = "";
      for (let i = 0; i < e.results.length; i++) {
        const res = e.results[i];
        if (res) said += res[0]?.transcript ?? "";
      }
      const text = [base, said.trim()].filter(Boolean).join(" ");
      setDraft(text.slice(0, 2000));
    };
    r.onend = () => {
      setListening(false);
      rec.current = null;
    };
    r.onerror = (e) => {
      const err = e?.error ?? "";
      if (err === "not-allowed" || err === "service-not-allowed") setMicNote("Microphone access was blocked. Allow it in your browser, then try again.");
      else if (err === "network") setMicNote("Voice typing needs an internet connection to your browser's speech service. Try again in Chrome or Edge.");
      else if (err === "no-speech") setMicNote("No speech heard. Tap Mic and speak again.");
      else if (err && err !== "aborted") setMicNote("Voice typing stopped unexpectedly. Please try again.");
      setListening(false);
      rec.current = null;
    };
    rec.current = r;
    setListening(true);
    try {
      r.start();
    } catch {
      setListening(false);
      rec.current = null;
    }
  };
  useEffect(() => () => rec.current?.stop(), []);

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
            <p className="owa-hello">Hello — I'm the Canton Intelligence analyst.</p>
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
              Ask about the Canton Network: companies, validators, apps, GitHub activity,
              white papers, news and the CIPX index.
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
                  {t.sources.map((s, n) => (
                    <button key={s.url} type="button" className="owa-chip" onClick={() => setPanel(s)}>
                      <i>{n + 1}</i>
                      <em>{s.title}</em>
                    </button>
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
          {micSupported && (
            <button
              type="button"
              className={`owa-mic${listening ? " on" : ""}`}
              onClick={toggleMic}
              aria-label={listening ? "Stop dictation" : "Dictate your question"}
              title={listening ? "Stop dictation" : "Speak your question"}
            >
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="9" y="2.5" width="6" height="11" rx="3" />
                <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0" />
                <path d="M12 18v3.5" />
              </svg>
              {listening ? "Listening…" : "Mic"}
            </button>
          )}
          {micNote && <span className="owa-mic-note" role="status">{micNote}</span>}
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
