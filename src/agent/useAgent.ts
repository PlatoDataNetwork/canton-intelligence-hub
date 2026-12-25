import { useCallback, useEffect, useRef, useState } from "react";

import { errorMessage } from "@/lib/error-message";

import type { AgentEvent, Via } from "./agent";
import type { AnalystMode } from "./modes";
import { networkBridge } from "@/network/agent-bridge";

// Chat state for the Canton Agent: posts the conversation to /api/agent and folds the server-sent events into the
// last assistant turn as they arrive. The conversation survives page changes within the tab (sessionStorage).

export type Turn = {
  role: "user" | "assistant";
  content: string;
  sources?: Source[];
  error?: string;
  /** What the analyst did to get here, in order, and how long it took. */
  steps?: { text: string; via?: Via | undefined }[];
  ms?: number;
  mode?: AnalystMode;
};
export type Source = { title: string; url: string; via?: Via | undefined; date?: string | undefined };

const KEY = "canton-agent-chat";
const CONVO_KEY = "canton-agent-convo";

function load(): Turn[] {
  try {
    const raw = sessionStorage.getItem(KEY);
    const saved = raw ? (JSON.parse(raw) as Turn[]) : [];
    // A chat saved by an older build may hold an error object; showing it would crash the page.
    return Array.isArray(saved)
      ? saved.map((t) => (t.error === undefined ? t : { ...t, error: errorMessage(t.error, "The assistant could not answer.") }))
      : [];
  } catch {
    return [];
  }
}

function loadConvo(): string {
  try {
    return sessionStorage.getItem(CONVO_KEY) ?? "";
  } catch {
    return "";
  }
}

export type Focus = { id: string; name: string; website: string; category: string; summary: string; git: number; logo?: string; stage?: string; links?: { type: string; url: string }[] };

export function useAgent(focus?: Focus | null, persist = false) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const abort = useRef<AbortController | null>(null);
  const convo = useRef<string>("");

  // nothing is saved until the stored chat has loaded, or the first render's empty list would overwrite it
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setTurns(load());
    convo.current = loadConvo();
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready || busy) return;
    try {
      sessionStorage.setItem(KEY, JSON.stringify(turns.slice(-24)));
    } catch {
      /* private mode: the chat just won't persist */
    }
  }, [turns, busy, ready]);

  const patchLast = (f: (t: Turn) => Turn) =>
    setTurns((ts) => (ts.length ? [...ts.slice(0, -1), f(ts[ts.length - 1]!)] : ts));

  const ask = useCallback(
    async (question: string, mode?: AnalystMode) => {
      const q = question.trim();
      if (!q || busy) return;
      const history = [...turns.filter((t) => !t.error), { role: "user" as const, content: q }];
      setTurns([
        ...turns,
        { role: "user", content: q },
        { role: "assistant", content: "", sources: [], steps: [], ...(mode ? { mode } : {}) },
      ]);
      setBusy(true);
      setStatus("Checking the Canton database");
      const started = Date.now();
      const ctrl = new AbortController();
      abort.current = ctrl;
      try {
        const res = await fetch(persist ? "/api/public/chat" : "/api/agent", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            persist
              ? { ...(convo.current ? { conversation_id: convo.current } : {}), message: q, history: history.slice(0, -1).slice(-11).map(({ role, content }) => ({ role, content })), ...(mode ? { answer_mode: mode } : {}) }
              : {
                  messages: history.map(({ role, content }) => ({ role, content })),
                  ...(focus ? { focus } : {}),
                  ...(networkBridge() ? { network: { search: networkBridge()!.search() } } : {}),
                  ...(mode ? { answer_mode: mode } : {}),
                },
          ),
          signal: ctrl.signal,
        });
        if (!res.ok || !res.body) {
          const err: unknown = await res.json().catch(() => null);
          patchLast((t) => ({
            ...t,
            error: errorMessage(err, "The assistant is unavailable right now."),
          }));
          return;
        }
        const reader = res.body.getReader();
        const dec = new TextDecoder();
        let buf = "";
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          let cut: number;
          while ((cut = buf.indexOf("\n\n")) >= 0) {
            const line = buf.slice(0, cut).replace(/^data: /, "");
            buf = buf.slice(cut + 2);
            let e: AgentEvent | { type: "meta"; conversation_id?: string };
            try {
              e = JSON.parse(line) as AgentEvent | { type: "meta"; conversation_id?: string };
            } catch {
              continue;
            }
            if (e.type === "meta" && e.conversation_id) {
              convo.current = e.conversation_id;
              try {
                sessionStorage.setItem(CONVO_KEY, e.conversation_id);
              } catch {
                /* private mode */
              }
            } else if (e.type === "status") {
              setStatus(e.text);
              patchLast((t) => ({ ...t, steps: [...(t.steps ?? []), { text: e.text, via: e.via }] }));
            }
            else if (e.type === "text") patchLast((t) => ({ ...t, content: t.content + e.delta }));
            else if (e.type === "view") networkBridge()?.apply(e.search);
            else if (e.type === "source")
              patchLast((t) => ({
                ...t,
                sources: [...(t.sources ?? []), { title: e.title, url: e.url, via: e.via, date: e.date }],
              }));
            else if (e.type === "done")
              patchLast((t) => ({ ...t, content: e.text, sources: t.sources?.length ? t.sources : e.sources, ms: Date.now() - started }));
            else if (e.type === "error") patchLast((t) => ({ ...t, error: errorMessage(e.message, "The assistant could not answer.") }));
          }
        }
      } catch (e) {
        if (!(e instanceof DOMException && e.name === "AbortError"))
          patchLast((t) => ({ ...t, error: "The connection dropped. Please try again." }));
      } finally {
        setBusy(false);
        setStatus("");
        abort.current = null;
      }
    },
    [busy, turns, focus, persist],
  );

  const stop = useCallback(() => abort.current?.abort(), []);
  const reset = useCallback(() => {
    abort.current?.abort();
    setTurns([]);
    convo.current = "";
    try {
      sessionStorage.removeItem(CONVO_KEY);
    } catch {
      /* private mode */
    }
  }, []);

  return { ready, turns, busy, status, ask, stop, reset };
}
