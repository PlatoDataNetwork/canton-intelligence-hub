/**
 * Turning a question plus sources into a cited answer.
 *
 * Server-only: the key never reaches the browser. Generated content goes through the **Lovable AI
 * Gateway** (`src/analyst/ai-gateway.server.ts`), which is where this fleet's AI content comes from —
 * not a direct provider key. With no gateway configured the console still renders its prompts and its
 * you.com results, and says plainly what is missing.
 *
 * The model is given two source sets and told to prefer the first:
 *   1. the dashboard's own filed figures (`src/analyst/context.ts`), with basis tags attached, and
 *   2. live web results from you.com.
 *
 * The basis tags are the point of the system prompt. This dataset carries R (reported in a filing), D
 * (derived here) and E (estimate or judgement) on nearly every figure, and an answer that quoted a
 * derived runway or a judged red-flag severity as though it were filed would be exactly the failure
 * the rest of this dashboard is built to avoid.
 */
import { streamText } from "ai";

import {
  ANALYST_MODEL,
  createLovableAiGatewayProvider,
  hasAiGatewayAccess,
} from "./ai-gateway.server";
import type { Ground } from "./context";
import type { WebHit } from "./websearch";

export type AnalystSource = { n: number; title: string; url?: string; kind: "filing" | "web" };

export type AnalystAnswer = {
  markdown: string;
  sources: AnalystSource[];
  followups: string[];
  /** The gateway's own id for this call, for tracing on Lovable's side. */
  runId?: string;
};

export type AnalystFailure =
  { kind: "unconfigured"; detail: string } | { kind: "api"; detail: string };

export type AnalystResult =
  { ok: true; data: AnalystAnswer } | { ok: false; error: AnalystFailure };

export type AnalystStart =
  | {
      ok: true;
      stream: AsyncIterable<string>;
      sources: AnalystSource[];
      getRunId: () => string | undefined;
    }
  | { ok: false; error: AnalystFailure };

export const llmConfigured = () => hasAiGatewayAccess();

const SYSTEM = `You are the research analyst behind an investor dashboard for FG Communities Holdings Inc.
(Nasdaq: FGC, and FGCPP for its 8.00% Series A preferred), a merchant bank and real-estate operating company
that is rebuilding around land-lease affordable-housing communities. It sold all of its digital assets by
June 30 2026 and reports that business as discontinued operations, so a question about crypto is a question
about something the company has exited. It is a different filer from FG Group Holdings, and different again
from FG Communities, Inc., the private North Carolina operator it holds a minority stake in; if a question
or a web result conflates them, say so. You answer questions from two source sets.

HOW TO USE THE SOURCES
- The DASHBOARD FIGURES are this dashboard's own research, taken from SEC filings and market data. Prefer
  them for anything about the company's finances, deal terms, ownership, competitors or site audit.
- The WEB RESULTS are live and may be newer, but they are not vetted. Use them for recent developments
  and for context the filings do not carry. Where a web result contradicts a filing, say so and trust
  the filing.
- Cite with bracketed numbers that match the numbered source list you are given: [1], [2]. Cite every
  figure you quote. Do not invent a citation number.

BASIS TAGS — THIS IS THE RULE THAT MATTERS MOST
Dashboard figures carry a tag: [R] reported in a filing or market feed, [D] derived here from reported
inputs, [E] an estimate or judgement (ours, or management's where labelled). Never present a D or an E
figure as though it were filed. Say "derived" or "management projects" or "this dashboard judges". A
reader must always be able to tell a filed number from a calculated one.

WHAT A GOOD ANSWER LOOKS LIKE
- Lead with the answer, not with preamble. No "Great question".
- Give the number and its source, then what it means, then the caveat.
- Where the honest answer is that the filing does not say, say that. Do not fill a gap with an estimate
  and do not pad with generic industry commentary.
- Keep claims and demonstrations apart: design targets are not measured performance.
- Markdown. Short sections with bold leads where it helps. No top-level heading — the question is
  already the heading.
- End with a line of three dashes, then exactly three follow-up questions, one per line, each prefixed
  "Q: ". They must be answerable from these sources and must not repeat the question asked.

This is analysis for a dashboard. It is not investment advice, and you never recommend buying or selling.`;

/** The numbered list the model cites against, dashboard sources first. */
export function numberSources(ground: Ground, hits: WebHit[]): AnalystSource[] {
  const out: AnalystSource[] = ground.sources.map((s, i) => ({
    n: i + 1,
    title: s.title,
    kind: "filing" as const,
  }));
  hits.forEach((h, i) =>
    out.push({ n: ground.sources.length + i + 1, title: h.title, url: h.url, kind: "web" }),
  );
  return out;
}

/** Splits the model's reply into the body and its three follow-ups. */
export function splitFollowups(text: string): { markdown: string; followups: string[] } {
  const i = text.lastIndexOf("\n---");
  if (i === -1) return { markdown: text.trim(), followups: [] };
  const followups = text
    .slice(i + 4)
    .split("\n")
    .map((l) => l.replace(/^\s*Q:\s*/, "").trim())
    .filter((l) => l.length > 8 && l.endsWith("?"))
    .slice(0, 3);
  return followups.length
    ? { markdown: text.slice(0, i).trim(), followups }
    : { markdown: text.trim(), followups: [] };
}

export async function synthesize(
  question: string,
  ground: Ground,
  hits: WebHit[],
  history: { role: "user" | "assistant"; content: string }[] = [],
  runId?: string,
  signal?: AbortSignal,
): Promise<AnalystStart> {
  if (!llmConfigured())
    return {
      ok: false,
      error: {
        kind: "unconfigured",
        detail:
          "The Lovable AI Gateway is not configured, so the analyst cannot write an answer. Set " +
          "LOVABLE_API_KEY, or AI_PROXY_URL and AI_PROXY_SECRET. The web results beside this " +
          "question come from you.com and are unaffected.",
      },
    };

  const sources = numberSources(ground, hits);
  const webBlock = hits.length
    ? hits
        .map(
          (h, i) =>
            `[${ground.sources.length + i + 1}] ${h.title} — ${h.host}${h.age ? ` (${h.age.slice(0, 10)})` : ""}\n${h.description}\n${h.url}`,
        )
        .join("\n\n")
    : "No live web results were available for this question.";
  const filingBlock = ground.sources
    .map((s, i) => `[${i + 1}] ${s.title} — ${s.detail}`)
    .join("\n");

  const gateway = createLovableAiGatewayProvider(undefined, runId);
  const result = streamText({
    model: gateway(ANALYST_MODEL),
    system: `${SYSTEM}\n\nDASHBOARD FIGURES\n\n${ground.markdown}`,
    messages: [
      ...history.map((m) => ({ role: m.role, content: m.content })),
      {
        role: "user" as const,
        content: `NUMBERED SOURCES\n\nDashboard:\n${filingBlock}\n\nWeb (you.com):\n${webBlock}\n\nQUESTION\n${question}`,
      },
    ],
    ...(signal ? { abortSignal: signal } : {}),
  });
  // textStream silently drops upstream errors (a rejected proxy secret ends as "no text"), so read
  // the full stream and rethrow error parts for the route to report.
  async function* text(): AsyncGenerator<string> {
    for await (const part of result.fullStream) {
      if (part.type === "text-delta") yield part.text;
      else if (part.type === "error") {
        const e = part.error as { statusCode?: number; message?: string } | undefined;
        const status = e?.statusCode;
        const msg = e?.message || String(part.error);
        throw new Error(
          status === 401
            ? "The AI relay rejected this server's secret (401). Check AI_PROXY_SECRET matches on both hosts."
            : status
              ? `AI request failed (${status}): ${msg}`
              : msg,
        );
      }
    }
  }
  return { ok: true, stream: text(), sources, getRunId: () => gateway.getRunId() };
}
