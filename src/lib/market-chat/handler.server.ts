/* The Ask view's streaming endpoint. Loads the dashboard's own market and event records (Lovable Cloud,
   else the bundled snapshot), gives the model read-only tools over them and streams the answer. */
import { createOpenAI } from "@ai-sdk/openai";
import { createClient } from "@supabase/supabase-js";
import { convertToModelMessages, stepCountIs, streamText, tool, type UIMessage } from "ai";
import { z } from "zod";

import config from "@/dashboard.config";
import content from "@/dashboard.content";
import { complete } from "@/dash/context";
import type { Data } from "@/dash/types";

import { biggestMoves, compareReturns, dataOutline, findEvents, priceWindow } from "./market-tools";
import { createLovableAiGatewayRunIdFetch, getLovableAiGatewayRunId, withLovableAiGatewayRunIdHeader } from "./run-id";

const MODEL = "openai/gpt-6-astra";
const GATEWAY = "https://ai.gateway.lovable.dev/v1";
const COLLECTIONS = ["market", "intel_events", "events", "timeline"] as const;
// The endpoint is open to every visitor, so each request is bounded.
const MAX_MESSAGES = 40;
const MAX_CHARS = 24000;

async function loadData(): Promise<Data> {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (url && key) {
    const db = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: {
        fetch: (input, init) => {
          const h = new Headers(init?.headers);
          if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
          h.set("apikey", key);
          return fetch(input, { ...init, headers: h });
        },
      },
    });
    const { data, error } = await db
      .from("dashboard_docs")
      .select("collection, id, data")
      .in("collection", [...COLLECTIONS])
      .limit(2000);
    if (!error && data?.length) {
      const out: Record<string, unknown[]> = {};
      for (const r of data as { collection: string; id: string; data: Record<string, unknown> }[])
        (out[r.collection] ||= []).push({ ...r.data, id: r.id });
      return complete(out as Partial<Data>, config.company.ticker);
    }
    if (error) console.error("ask: Cloud read failed, using snapshot", error.message);
  }
  const snap = (await import("@/dashboard.data.json")).default as unknown as Partial<Data>;
  return complete(snap, config.company.ticker);
}

const json = (status: number, message: string) =>
  new Response(JSON.stringify({ error: message }), { status, headers: { "content-type": "application/json" } });

function safeError(error: unknown) {
  const e = error as { statusCode?: number; status?: number; message?: string };
  const code = e?.statusCode ?? e?.status;
  if (code === 402) return "Lovable AI credits have run out for this workspace. Add credits in Settings → Plans & credits, then ask again.";
  if (code === 429) return "Too many questions at once. Wait a moment and ask again.";
  if (code === 403) return "This AI request was not permitted for the workspace.";
  return "The answer could not be generated. Try again.";
}

export async function handleMarketChat(request: Request) {
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) return json(500, "AI is not configured for this dashboard.");
  const ask = content.ask;
  if (!ask) return json(404, "Ask is not enabled for this dashboard.");

  let messages: UIMessage[];
  try {
    const body = (await request.json()) as { messages?: unknown };
    if (!Array.isArray(body.messages) || !body.messages.length) return json(400, "No question was sent.");
    messages = body.messages as UIMessage[];
  } catch {
    return json(400, "The request could not be read.");
  }
  if (messages.length > MAX_MESSAGES)
    return json(400, "This conversation is too long. Start a new conversation to keep asking.");
  const chars = messages
    .flatMap((m) => m.parts ?? [])
    .reduce((n, p) => n + (p.type === "text" ? p.text.length : 0), 0);
  if (chars > MAX_CHARS) return json(400, "This conversation is too long. Start a new conversation to keep asking.");

  const data = await loadData();
  const instructions = [
    `You explain price movements for ${config.company.legal} (${config.company.exchange}: ${config.company.ticker}) to the company's own team, using only the dashboard's records.`,
    `Today is ${new Date().toISOString().slice(0, 10)}. Market series available:\n${dataOutline(data)}`,
    "Always call tools to get figures; never state a price, return, volume or date you did not get from a tool result.",
    "Cite every figure and event inline with its cite id in square brackets, exactly as the tool returned it, e.g. [market/fgc@2026-10-28] or [intel_events/merger-close]. Put the citation right after the claim.",
    "To explain a move: get the window, find the biggest moves, compare with the benchmark and peers, and look for dated records on or just before the move. Say plainly when no record coincides with a move; never invent a cause. Distinguish correlation in time from a documented cause.",
    "Keep answers short: a one-line answer first, then a few bullets. Plain language. This is internal analysis, not investment advice; never recommend buying or selling.",
    ...ask.guardrails.map((g) => `Fact: ${g}`),
  ].join("\n\n");

  const runIdFetch = createLovableAiGatewayRunIdFetch(getLovableAiGatewayRunId(request));
  const provider = createOpenAI({
    baseURL: GATEWAY,
    apiKey,
    headers: { "Lovable-API-Key": apiKey, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
    fetch: runIdFetch.fetch,
  });
  const range = { from: z.string().nullable().describe("YYYY-MM-DD or null"), to: z.string().nullable().describe("YYYY-MM-DD or null") };

  const result = streamText({
    model: provider.responses(MODEL),
    instructions,
    messages: await convertToModelMessages(messages),
    abortSignal: request.signal,
    maxRetries: 0,
    stopWhen: stepCountIs(10),
    tools: {
      price_window: tool({
        description: "Daily price summary for one series over a date range: change, high, low, average volume and a sampled close line.",
        inputSchema: z.object({ symbol: z.string(), ...range }),
        strict: true,
        execute: async ({ symbol, from, to }) => priceWindow(data, symbol, from, to),
      }),
      biggest_moves: tool({
        description: "The largest one-day percentage moves for one series in a range, with volume relative to the prior 20 sessions.",
        inputSchema: z.object({ symbol: z.string(), ...range, limit: z.number().nullable() }),
        strict: true,
        execute: async ({ symbol, from, to, limit }) => biggestMoves(data, symbol, from, to, limit),
      }),
      compare_returns: tool({
        description: "Return of every series (company, preferred, benchmark, peers) over the same date range.",
        inputSchema: z.object(range),
        strict: true,
        execute: async ({ from, to }) => compareReturns(data, from, to),
      }),
      find_events: tool({
        description: "Dated company, filing, corporate-history and campaign records in a range, optionally matching words.",
        inputSchema: z.object({ ...range, query: z.string().nullable() }),
        strict: true,
        execute: async ({ from, to, query }) => findEvents(data, from, to, query),
      }),
    },
    providerOptions: {
      openai: {
        store: false,
        forceReasoning: true,
        reasoningEffort: "low",
        reasoningSummary: "auto",
        include: ["reasoning.encrypted_content"],
      },
    },
  });

  return withLovableAiGatewayRunIdHeader(
    result.toUIMessageStreamResponse({ originalMessages: messages, sendReasoning: true, onError: safeError }),
    runIdFetch,
  );
}
