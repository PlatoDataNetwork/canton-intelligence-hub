import { useCallback, useEffect, useRef, useState } from "react";

import type { AgentEvent } from "./agent";

// Chat state for the Canton Agent: posts the conversation to /api/agent and folds the server-sent events into the
// last assistant turn as they arrive. The conversation survives page changes within the tab (sessionStorage).

export type Turn = {
  role: "user" | "assistant";
  content: string;
  sources?: { title: string; url: string }[];
  error?: string;
};

const KEY = "canton-agent-chat";

function load(): Turn[] {
  try {
    const raw = sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Turn[]) : [];
  } catch {
    return [];
  }
}

export type Focus = { id: string; name: string; website: string; category: string; summary: string; git: number; logo?: string; stage?: string; links?: { type: string; url: string }[] };

export function useAgent(focus?: Focus | null) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const abort = useRef<AbortController | null>(null);

  // nothing is saved until the stored chat has loaded, or the first render's empty list would overwrite it
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setTurns(load());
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
    async (question: string) => {
      const q = question.trim();
      if (!q || busy) return;
      const history = [...turns.filter((t) => !t.error), { role: "user" as const, content: q }];
      setTurns([
        ...turns,
        { role: "user", content: q },
        { role: "assistant", content: "", sources: [] },
      ]);
      setBusy(true);
      setStatus("Checking the Canton database");
      const ctrl = new AbortController();
      abort.current = ctrl;
      try {
        const res = await fetch("/api/agent", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: history.map(({ role, content }) => ({ role, content })),
            ...(focus ? { focus } : {}),
          }),
          signal: ctrl.signal,
        });
        if (!res.ok || !res.body) {
          const err = (await res.json().catch(() => null)) as { error?: string } | null;
          patchLast((t) => ({
            ...t,
            error: err?.error ?? "The assistant is unavailable right now.",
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
            let e: AgentEvent;
            try {
              e = JSON.parse(line) as AgentEvent;
            } catch {
              continue;
            }
            if (e.type === "status") setStatus(e.text);
            else if (e.type === "text") patchLast((t) => ({ ...t, content: t.content + e.delta }));
            else if (e.type === "source")
              patchLast((t) => ({
                ...t,
                sources: [...(t.sources ?? []), { title: e.title, url: e.url }],
              }));
            else if (e.type === "done")
              patchLast((t) => ({ ...t, content: e.text, sources: e.sources }));
            else patchLast((t) => ({ ...t, error: e.message }));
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
    [busy, turns, focus],
  );

  const stop = useCallback(() => abort.current?.abort(), []);
  const reset = useCallback(() => {
    abort.current?.abort();
    setTurns([]);
  }, []);

  return { turns, busy, status, ask, stop, reset };
}
