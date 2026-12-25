import { runAgent, type AgentEvent, type ChatTurn } from "./agent";
import { foldHistory } from "./history";
import { modeNote, parseMode } from "./modes";

// The filings agent's endpoint: POST { messages: [{role, content}] }, answered as a server-sent event stream of
// status lines, text, sources and a final "done". Limits: 2,000 characters a question, the last 12 turns, and a
// per-visitor pace. Each exchange is kept in Lovable Cloud (public.agent_exchanges) for compliance review.

const SB_URL = (import.meta.env["VITE_SUPABASE_URL"] as string | undefined)?.replace(/\/+$/, "");
const SB_KEY = import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] as string | undefined;

const hits = new Map<string, number[]>();
function allowed(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60 * 60_000);
  if (recent.filter((t) => now - t < 60_000).length >= 6 || recent.length >= 40) return false;
  recent.push(now);
  hits.set(ip, recent);
  return true;
}

function parse(body: unknown): ChatTurn[] | null {
  const list = (body as { messages?: unknown })?.messages;
  if (!Array.isArray(list) || !list.length) return null;
  const turns = list.slice(-12).map((m) => ({
    role:
      (m as { role?: unknown }).role === "assistant" ? ("assistant" as const) : ("user" as const),
    content: String((m as { content?: unknown }).content ?? "").slice(0, 12000),
  }));
  const last = turns[turns.length - 1];
  if (!last || last.role !== "user" || !last.content.trim() || last.content.length > 2000)
    return null;
  while (turns.length && turns[0]?.role !== "user") turns.shift();
  return foldHistory(turns);
}

async function log(question: string, answer: string, sources: unknown[], outcome: string) {
  if (!SB_URL || !SB_KEY) return;
  try {
    await fetch(`${SB_URL}/rest/v1/rpc/log_agent_exchange`, {
      method: "POST",
      headers: { apikey: SB_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({
        p_question: question,
        p_answer: answer,
        p_sources: sources,
        p_outcome: outcome,
      }),
    });
  } catch {
    /* logging must never break an answer */
  }
}

export async function handleAgent(request: Request): Promise<Response> {
        const ip = (request.headers.get("x-forwarded-for") ?? "local").split(",")[0]?.trim() ?? "local";
        const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
        const { parseFocus, focusNote, suggestQuestions } = await import("./suggest.server");
        const focus = parseFocus(body?.["focus"]);
        if (body?.["mode"] === "suggest") {
          if (!focus) return Response.json({ questions: [], error: "No project selected." }, { status: 400 });
          if (!allowed("s:" + ip)) return Response.json({ questions: [], error: "Too many requests." }, { status: 429 });
          const avoid = Array.isArray(body["avoid"]) ? body["avoid"].slice(-40).map((q) => String(q).slice(0, 200)) : [];
          try {
            return Response.json(await suggestQuestions(request, focus, avoid, String(body["lastAnswer"] ?? "")));
          } catch (e) {
            console.error("Agent suggestions failed:", e instanceof Error ? e.message : e);
            return Response.json({ questions: [], error: "Suggestions are unavailable right now." });
          }
        }
        if (!allowed(ip))
          return Response.json(
            { error: "Too many questions. Please wait a minute." },
            { status: 429 },
          );
        const turns = parse(body);
        if (!turns)
          return Response.json(
            { error: "Ask a question of up to 2,000 characters." },
            { status: 400 },
          );
        const mode = parseMode(body?.["answer_mode"]);
        const question = turns.at(-1)?.content ?? "";
        const net = body?.["network"] ? await import("@/network/agent-tools.server") : null;
        const page = net?.parseNetworkContext(body?.["network"]) ?? null;
        // Filter values come from the address bar, so they join the visitor's message as data, never the instructions.
        const asked = net && page ? turns.map((t, i) => (i === turns.length - 1 ? { ...t, content: `${t.content}\n\n${net.pageStateText(page)}` } : t)) : turns;
        const enc = new TextEncoder();
        const stream = new ReadableStream({
          async start(controller) {
            let outcome = "answered";
            let finalText = "";
            let sources: unknown[] = [];
            const emit = (e: AgentEvent) => {
              if (e.type === "done") {
                finalText = e.text;
                sources = e.sources;
              }
              if (e.type === "error") {
                outcome = "error";
                finalText = e.message;
              }
              controller.enqueue(enc.encode(`data: ${JSON.stringify(e)}\n\n`));
            };
            try {
              await runAgent(asked, emit, request.signal, [mode ? modeNote(mode) : "", focus ? focusNote(focus) : "", net && page ? net.NETWORK_NOTE : ""].filter(Boolean).join("\n\n") || undefined,
                net && page ? { tools: net.networkTools(page, emit), without: ["you_search", "read_page"], ...net.NETWORK_LIMITS } : undefined);
            } catch {
              emit({
                type: "error",
                message: "The assistant could not answer just now. Please try again.",
              });
            }
            await log(question, finalText, sources, outcome);
            controller.close();
          },
        });
        return new Response(stream, {
          headers: {
            "content-type": "text/event-stream",
            "cache-control": "no-store",
            "x-accel-buffering": "no",
          },
        });
}
