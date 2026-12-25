import { createFileRoute } from "@tanstack/react-router";

import { CORS, publicDb } from "@/lib/server/public-db";

// Conversational analyst endpoint: POST { conversation_id?, message } → server-sent events (meta, status, text,
// source, done/error). Loads the last 20 messages of the conversation for context, streams the analyst's
// answer, then persists the user and assistant messages (cited sources stay in the answer text).

const hits = new Map<string, number[]>();
function allowed(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60 * 60_000);
  if (recent.filter((t) => now - t < 60_000).length >= 6 || recent.length >= 40) return false;
  recent.push(now);
  hits.set(ip, recent);
  return true;
}

// A conversation handle is "<uuid>.<signature>", signed with a server-only key, so only the browser that
// started a conversation (and received its handle) can continue it or read its history.
async function sign(id: string, key: string): Promise<string> {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(`chat:${id}`)));
  return btoa(String.fromCharCode(...mac)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export const Route = createFileRoute("/api/public/chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const ip = (request.headers.get("x-forwarded-for") ?? "local").split(",")[0]?.trim() ?? "local";
        if (!allowed(ip))
          return Response.json({ error: "Too many questions. Please wait a minute." }, { status: 429, headers: CORS });

        const body = (await request.json().catch(() => null)) as { conversation_id?: unknown; message?: unknown; history?: unknown; answer_mode?: unknown } | null;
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
        const signKey = process.env["SUPABASE_SERVICE_ROLE_KEY"] ?? "";
        const handle = typeof body?.conversation_id === "string" ? body.conversation_id : "";
        const m = handle.match(/^([0-9a-f-]{36})\.([A-Za-z0-9_-]{43})$/i);
        let conversationId = "";
        // An unsigned or forged handle simply starts a new conversation; history is never read for it.
        if (m && db && (await sign(m[1]!, signKey)) === m[2]) conversationId = m[1]!;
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

        const signature = db ? await sign(conversationId, signKey) : "";
        // Without saved conversations, the earlier turns come from the visitor's browser, as unverified context.
        const { cleanTurns, foldHistory } = await import("@/agent/history");
        const latest = { role: "user" as const, content: message };
        const turns = db ? [...history, latest] : foldHistory([...cleanTurns(body?.history), latest]);
        const { runAgent } = await import("@/agent/agent");
        const { modeNote, parseMode } = await import("@/agent/modes");
        const mode = parseMode(body?.answer_mode);

        const enc = new TextEncoder();
        const stream = new ReadableStream({
          async start(controller) {
            const emit = (e: unknown) => controller.enqueue(enc.encode(`data: ${JSON.stringify(e)}\n\n`));
            emit({ type: "meta", conversation_id: db ? `${conversationId}.${signature}` : conversationId });
            let finalText = "";
                        try {
              const onEvent = (e: any) => {
                if (e.type === "done") {
                  finalText = e.text;
                }
                if (e.type === "error") finalText = e.message;
                emit(e);
              };
              await runAgent(turns, onEvent, request.signal, mode ? modeNote(mode) : undefined);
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
                // Citations stay in the answer text: a saved source link needs a Registry project, which general
                // web/feed citations do not have.
                void assistantMsg;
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
