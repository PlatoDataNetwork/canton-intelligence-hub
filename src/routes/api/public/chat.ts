import { createFileRoute } from "@tanstack/react-router";

import { CORS, publicDb } from "@/lib/server/public-db";

// Conversational analyst endpoint: POST { conversation_id?, message } → server-sent events (meta, status, text,
// source, done/error). Loads the last 20 messages of the conversation for context, streams the analyst's
// answer, then persists the user and assistant messages plus any cited sources.

const hits = new Map<string, number[]>();
function allowed(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60 * 60_000);
  if (recent.filter((t) => now - t < 60_000).length >= 6 || recent.length >= 40) return false;
  recent.push(now);
  hits.set(ip, recent);
  return true;
}

const hostOf = (u: string): string => {
  try {
    return new URL(u).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
};

export const Route = createFileRoute("/api/public/chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const ip = (request.headers.get("x-forwarded-for") ?? "local").split(",")[0]?.trim() ?? "local";
        if (!allowed(ip))
          return Response.json({ error: "Too many questions. Please wait a minute." }, { status: 429, headers: CORS });

        const body = (await request.json().catch(() => null)) as { conversation_id?: unknown; message?: unknown } | null;
        const message = String(body?.message ?? "").trim();
        if (!message || message.length > 2000)
          return Response.json({ error: "Ask a question of up to 2,000 characters." }, { status: 400, headers: CORS });

        // Conversation tables are closed to the public; only this server route (privileged client) touches them.
        // Hosts without privileged credentials answer statelessly instead of opening the tables up.
        const db = process.env["SUPABASE_SERVICE_ROLE_KEY"]
          ? (await import("@/integrations/supabase/client.server")).supabaseAdmin
          : null;
        const pub = publicDb();

        // Resolve or start the conversation.
        let conversationId = typeof body?.conversation_id === "string" ? body.conversation_id : "";
        if (conversationId && !/^[0-9a-f-]{36}$/i.test(conversationId)) conversationId = "";
        let history: { role: "user" | "assistant"; content: string }[] = [];
        if (!db) {
          conversationId = conversationId || crypto.randomUUID();
        } else if (conversationId) {
          const { data: convo } = await db.from("conversations").select("conversation_id").eq("conversation_id", conversationId).maybeSingle();
          if (!convo) return Response.json({ error: "No such conversation." }, { status: 404, headers: CORS });
        } else {
          const { data: agent } = await pub.from("agents").select("agent_id").eq("name", "Canton Analyst").maybeSingle();
          const { data: convo, error } = await db
            .from("conversations")
            .insert({ title: message.slice(0, 80), agent_id: agent?.agent_id ?? null })
            .select("conversation_id")
            .single();
          if (error || !convo) return Response.json({ error: "Could not start a conversation." }, { status: 502, headers: CORS });
          conversationId = convo.conversation_id as string;
        }

        if (db) {
        // Last 20 messages become the model's context.
        const { data: historyRows } = await db
          .from("messages")
          .select("role,content")
          .eq("conversation_id", conversationId)
          .order("created_at", { ascending: false })
          .limit(20);
        history = (historyRows ?? [])
          .reverse()
          .map((m) => ({ role: m.role === "assistant" ? ("assistant" as const) : ("user" as const), content: m.content }));

        const { data: userMsg, error: userErr } = await db
          .from("messages")
          .insert({ conversation_id: conversationId, role: "user", content: message })
          .select("message_id")
          .single();
        if (userErr || !userMsg) return Response.json({ error: "Could not save the message." }, { status: 502, headers: CORS });
        }

        const turns = [...history, { role: "user" as const, content: message }];
        const { runAgent } = await import("@/agent/agent");

        const enc = new TextEncoder();
        const stream = new ReadableStream({
          async start(controller) {
            const emit = (e: unknown) => controller.enqueue(enc.encode(`data: ${JSON.stringify(e)}\n\n`));
            emit({ type: "meta", conversation_id: conversationId });
            let finalText = "";
            let sources: { title: string; url: string }[] = [];
            try {
              const onEvent = (e: any) => {
                if (e.type === "done") {
                  finalText = e.text;
                  sources = e.sources ?? [];
                }
                if (e.type === "error") finalText = e.message;
                emit(e);
              };
              const { runAgentProxied } = await import("@/agent/proxy.server");
              if (!(await runAgentProxied(turns, onEvent, request.signal))) await runAgent(turns, onEvent, request.signal);
            } catch {
              emit({ type: "error", message: "The assistant could not answer just now. Please try again." });
            }

            // Persist the answer and its cited sources; logging must never break the stream.
            try {
              if (db && finalText) {
                const { data: assistantMsg } = await db
                  .from("messages")
                  .insert({ conversation_id: conversationId, role: "assistant", content: finalText })
                  .select("message_id")
                  .single();
                if (assistantMsg && sources.length) {
                  const hosts = [...new Set(sources.map((s) => hostOf(s.url)).filter(Boolean))];
                  const { data: srcRows } = await db.from("sources").select("source_id,name").in("name", hosts);
                  const byHost = new Map((srcRows ?? []).map((s) => [s.name as string, s.source_id as string]));
                  // Unmatched citations stay in the message text only.
                  const rows = sources
                    .map((s) => byHost.get(hostOf(s.url)))
                    .filter((id): id is string => !!id)
                    .map((source_id) => ({ message_id: assistantMsg.message_id as string, source_id }));
                  if (rows.length) await db.from("message_sources").insert(rows);
                }
              }
            } catch {
              /* persistence must never break an answer */
            }
            controller.close();
          },
        });
        return new Response(stream, {
          headers: { "content-type": "text/event-stream", "cache-control": "no-store", "x-accel-buffering": "no", ...CORS },
        });
      },
    },
  },
});
