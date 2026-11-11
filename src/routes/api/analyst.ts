/**
 * POST /api/analyst → a cited answer to one research question.
 *
 * Body: { question, sources?: WebHit[], history?: [{role, content}] }
 *   `sources` are the you.com results the browser already has from /api/web, passed back so the answer
 *   cites the same list the panel is showing. Fetching them again here would risk the two disagreeing.
 *   `history` carries earlier turns so follow-up questions have the thread.
 *
 * Answers:
 *   200 { ok: true, markdown, sources, followups }
 *   501 { ok: false, error }   the Lovable AI Gateway is not configured — the console still shows
 *                               its prompts and its you.com results
 *   502 { ok: false, error }   the model errored or declined
 */
import { createFileRoute } from "@tanstack/react-router";

import config from "@/dashboard.config";
import snapshot from "@/dashboard.data.json";
import type { Data } from "@/dash/types";

const json = (body: unknown, status: number) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

/** One turn of history, clipped: the thread is context, not an unbounded input. */
type Turn = { role: "user" | "assistant"; content: string };
const turns = (v: unknown): Turn[] =>
  Array.isArray(v)
    ? v
        .filter(
          (t): t is Turn =>
            !!t &&
            typeof t === "object" &&
            ((t as Turn).role === "user" || (t as Turn).role === "assistant") &&
            typeof (t as Turn).content === "string",
        )
        .slice(-6)
        .map((t) => ({ role: t.role, content: t.content.slice(0, 6000) }))
    : [];

async function handle(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return json({ ok: false, error: { kind: "bad", detail: "Body must be JSON." } }, 400);
  }

  const question = String(body["question"] ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 2000);
  if (question.length < 3)
    return json(
      { ok: false, error: { kind: "bad", detail: "Ask a question of at least three characters." } },
      400,
    );

  const { buildGround } = await import("@/analyst/context");
  const { synthesize } = await import("@/analyst/synthesize.server");
  const ground = buildGround(
    snapshot as unknown as Data,
    config.company.name,
    config.company.ticker,
    "November 7, 2026",
  );

  // The browser's own panel results, trusted only for shape: they are rendered as links and quoted to
  // the model as sources, never executed or followed server-side.
  const hits = Array.isArray(body["sources"])
    ? (body["sources"] as Record<string, unknown>[])
        .slice(0, 15)
        .filter((h) => typeof h["url"] === "string" && /^https:\/\//i.test(String(h["url"])))
        .map((h) => ({
          kind: (h["kind"] === "news" ? "news" : "web") as "news" | "web",
          url: String(h["url"]),
          title: String(h["title"] ?? "").slice(0, 200),
          description: String(h["description"] ?? "").slice(0, 320),
          host: String(h["host"] ?? ""),
          favicon: null,
          thumbnail: null,
          age: typeof h["age"] === "string" ? (h["age"] as string) : null,
        }))
    : [];

  const { getLovableAiGatewayRunId } = await import("@/analyst/ai-gateway.server");
  const result = await synthesize(
    question,
    ground,
    hits,
    turns(body["history"]),
    getLovableAiGatewayRunId(request),
    request.signal,
  );
  if (!result.ok)
    return json({ ok: false, error: result.error }, result.error.kind === "unconfigured" ? 501 : 502);

  // NDJSON: one "sources" line, then "delta" lines as the model writes, then "done" or "error".
  const { splitFollowups } = await import("@/analyst/synthesize.server");
  const enc = new TextEncoder();
  const line = (o: unknown) => enc.encode(JSON.stringify(o) + "\n");
  const body2 = new ReadableStream<Uint8Array>({
    async start(ctl) {
      ctl.enqueue(line({ type: "sources", sources: result.sources }));
      let text = "";
      try {
        for await (const d of result.stream) {
          text += d;
          ctl.enqueue(line({ type: "delta", text: d }));
        }
        const full = text.trim();
        if (!full) ctl.enqueue(line({ type: "error", detail: "The model returned no text." }));
        else {
          const { markdown, followups } = splitFollowups(full);
          const runId = result.getRunId();
          ctl.enqueue(line({ type: "done", markdown, followups, ...(runId ? { runId } : {}) }));
        }
      } catch (err) {
        const detail = err instanceof Error ? err.message : String(err);
        ctl.enqueue(line({ type: "error", detail }));
      }
      ctl.close();
    },
  });
  return new Response(body2, {
    status: 200,
    headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" },
  });
}

export const Route = createFileRoute("/api/analyst")({
  server: { handlers: { POST: ({ request }) => handle(request) } },
});
