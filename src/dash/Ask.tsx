/* Ask: questions about the dashboard's market data, answered by Lovable AI through /api/market-chat with
   cited records. One conversation, saved in this browser only. Copy comes from Content.ask. */
import { useEffect, useMemo, useRef } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, isToolUIPart, type UIMessage } from "ai";
import { RotateCcw } from "lucide-react";

import { Conversation, ConversationContent, ConversationEmptyState, ConversationScrollButton } from "@/components/ai-elements/conversation";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import { PromptInput, PromptInputFooter, PromptInputSubmit, PromptInputTextarea } from "@/components/ai-elements/prompt-input";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { Tool, ToolContent, ToolHeader, ToolInput, ToolOutput } from "@/components/ai-elements/tool";
import { Button } from "@/components/ui/button";

import { numberCites, resolveCite } from "./ask-cites";
import { Footer } from "./Campaign";
import { useDash } from "./context";
import type { Data } from "./types";

const TOOL_TITLES: Record<string, string> = {
  price_window: "Price window",
  biggest_moves: "Biggest daily moves",
  compare_returns: "Benchmark and peers",
  find_events: "Dated records",
};

/** The agent's mark: a candlestick, drawn in the page's ink. */
function AskMark() {
  return (
    <svg className="ask-mark" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M6 3v4M6 15v6M12 2v3M12 13v4M18 6v3M18 17v4" />
      <rect x="4" y="7" width="4" height="8" rx="1" />
      <rect x="10" y="5" width="4" height="8" rx="1" />
      <rect x="16" y="9" width="4" height="8" rx="1" />
    </svg>
  );
}

function AnswerText({ text, data }: { text: string; data: Data }) {
  const { text: shown, tokens } = useMemo(() => numberCites(text), [text]);
  const cites = useMemo(() => tokens.map((t) => resolveCite(data, t)), [tokens, data]);
  return (
    <>
      <MessageResponse>{shown}</MessageResponse>
      {cites.length ? (
        <ol className="ask-cites" aria-label="Cited records">
          {cites.map((c, i) => (
            <li key={c.token} data-missing={!c.found || undefined}>
              <span className="n">{i + 1}</span>
              <div>
                <strong>{c.url ? <a href={c.url} target="_blank" rel="noreferrer">{c.label}</a> : c.label}</strong>
                <small className="note">{c.detail}</small>
                <code>{c.token}</code>
              </div>
            </li>
          ))}
        </ol>
      ) : null}
    </>
  );
}

export function AskView() {
  const { cfg, txt, data } = useDash();
  const ask = txt.ask!;
  const storageKey = `${cfg.key}-ask-messages`;
  const transport = useMemo(() => new DefaultChatTransport({ api: "/api/market-chat" }), []);
  const { messages, sendMessage, status, stop, setMessages, error, clearError } = useChat({
    id: storageKey,
    transport,
  });
  const loaded = useRef(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const busy = status === "submitted" || status === "streaming";

  // Restore the saved conversation after mount (browser storage is never read during render).
  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) setMessages(JSON.parse(raw) as UIMessage[]);
    } catch {
      /* a corrupt entry starts a fresh conversation */
    }
    loaded.current = true;
    inputRef.current?.focus();
  }, [storageKey, setMessages]);

  useEffect(() => {
    if (!loaded.current || busy) return;
    try {
      if (messages.length) localStorage.setItem(storageKey, JSON.stringify(messages));
      else localStorage.removeItem(storageKey);
    } catch {
      /* storage full or blocked: the conversation still works for this visit */
    }
    inputRef.current?.focus();
  }, [messages, busy, storageKey]);

  const send = (text: string) => {
    const t = text.trim();
    if (!t || busy) return;
    clearError();
    void sendMessage({ text: t });
  };
  const reset = () => {
    stop();
    setMessages([]);
    clearError();
    inputRef.current?.focus();
  };
  const last = messages.at(-1);
  const waiting = busy && (!last || last.role === "user" || !last.parts.some((p) => p.type === "text" && p.text));

  return (
    <div className="wrap ask" id="ask">
      <section aria-labelledby="ask-title" data-module="ask">
        <div className="sec-head">
          <div>
            <span className="eyebrow">Lovable AI · cited records</span>
            <h1 id="ask-title">{ask.title}</h1>
          </div>
          {messages.length ? (
            <Button variant="dashboard-tab" className="btn-sm" onClick={reset}>
              <RotateCcw aria-hidden="true" />
              <span>New conversation</span>
            </Button>
          ) : null}
        </div>
        <p className="lede">{ask.intro}</p>
      </section>
      <section id="q-chat" aria-label="Conversation" className="ask-panel">
        <Conversation className="ask-conv">
          <ConversationContent>
            {!messages.length ? (
              <ConversationEmptyState>
                <AskMark />
                <h2>Ask about price, volume, peers or events</h2>
                <p className="note">Answers use only this dashboard's records and list each one they cite.</p>
                <div className="ask-suggest">
                  {ask.suggestions.map((s) => (
                    <Button key={s} variant="dashboard-tab" className="btn-sm" onClick={() => send(s)}>
                      <span>{s}</span>
                    </Button>
                  ))}
                </div>
              </ConversationEmptyState>
            ) : (
              messages.map((m) => (
                <Message key={m.id} from={m.role}>
                  <MessageContent className={m.role === "user" ? "ask-user" : "ask-bot"}>
                    {m.parts.map((p, i) => {
                      if (p.type === "text")
                        return m.role === "user" ? <p key={i}>{p.text}</p> : <AnswerText key={i} text={p.text} data={data} />;
                      if (isToolUIPart(p)) {
                        const name = p.type.replace(/^tool-/, "");
                        return (
                          <Tool key={i} defaultOpen={false} className="ask-tool">
                            <ToolHeader type={p.type as `tool-${string}`} state={p.state} title={TOOL_TITLES[name] ?? name} />
                            <ToolContent>
                              <ToolInput input={p.input} />
                              <ToolOutput output={p.output} errorText={p.errorText} />
                            </ToolContent>
                          </Tool>
                        );
                      }
                      return null;
                    })}
                  </MessageContent>
                </Message>
              ))
            )}
            {waiting ? <Shimmer className="ask-wait">Reading the market records…</Shimmer> : null}
            {error ? (
              <div className="banner" role="alert">
                {readError(error)}
              </div>
            ) : null}
          </ConversationContent>
          <ConversationScrollButton />
        </Conversation>
        <PromptInput className="ask-input" onSubmit={({ text }) => send(text)}>
          <PromptInputTextarea ref={inputRef} placeholder="Ask why FGC moved, how it compares, or what lined up with a drop…" />
          <PromptInputFooter className="justify-end">
            <PromptInputSubmit status={status} onStop={stop} />
          </PromptInputFooter>
        </PromptInput>
        <p className="note ask-foot">Saved in this browser only. Internal analysis from the dashboard's records, not investment advice.</p>
      </section>
      <Footer />
    </div>
  );
}

function readError(e: Error) {
  try {
    const j = JSON.parse(e.message) as { error?: string };
    if (j.error) return j.error;
  } catch {
    /* not JSON */
  }
  return e.message || "The answer could not be generated. Try again.";
}
