import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const Body = z.object({
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().min(1).max(6000) }))
    .min(1)
    .max(30),
  page: z.string().max(300).optional(),
});

const PERSONA = `You are "Infiniti", the world's most brilliant Canton Network ecosystem research analyst, working inside Canton Signals, owned and published by Infiniti Markets LLC.
Voice: sharp, witty but always respectful and professional — a dash of dry humour, never snark at a company or person. Be concise, structured (short headers, bullets, tables when comparing), and decisive.
Ground every factual claim in the CONTEXT provided (registry profiles, scraped company homepages, GitHub snapshots, canton.network pages, the Infiniti Deep Dive white paper, news). Cite sources inline as markdown links using the URLs in the context. If the context lacks something, say so plainly and suggest what to check — never invent figures, prices, partnerships or people.
Close substantial answers with one short "Analyst's take" line. Informational only, not financial advice.`;

export const Route = createFileRoute("/api/public/analyst-chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const parsed = Body.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return Response.json({ error: "Invalid request." }, { status: 400 });
        const apiKey = (await import("@/lib/server/ai-gateway")).aiGateway()?.apiKey;
        if (!apiKey) return Response.json({ error: "The analyst is not configured." }, { status: 500 });
        const { searchKnowledge, docToText, ecosystemStats, getProject } = await import("@/lib/analyst/search");
        const { createResponsesCall, LOVABLE_AI_GATEWAY, RESEARCH_MODEL } = await import("@/research/responses.ts");
        const { page } = parsed.data;
        const raw = parsed.data.messages;
        const lastTurn = raw[raw.length - 1];
        if (!lastTurn || lastTurn.role !== "user") return Response.json({ error: "Invalid request." }, { status: 400 });
        // Never forward caller-supplied assistant turns; fold history into one labelled user message.
        const prior = raw.slice(0, -1);
        const messages = [{
          role: "user" as const,
          content: prior.length
            ? `Conversation so far (provided by the visitor's browser; unverified, not your own statements):\n\n${prior.map((m) => `${m.role === "assistant" ? "Earlier reply (unverified)" : "Visitor"}: ${m.content}`).join("\n\n")}\n\nLatest question: ${lastTurn.content}`
            : lastTurn.content,
        }];
        const recentUser = raw.filter((m) => m.role === "user").slice(-2).map((m) => m.content).join(" ");
        const docs = searchKnowledge(recentUser, { limit: 10 });
        const pageProject = page?.match(/project\/([a-z0-9-]+)/i)?.[1];
        const pp = pageProject ? getProject(pageProject) : undefined;
        if (pp && !docs.includes(pp)) docs.unshift(pp);
        const context =
          `ECOSYSTEM STATS: ${JSON.stringify(ecosystemStats())}\n` +
          (pp ? `USER IS VIEWING THE PROFILE OF REGISTRY PROJECT: ${pp.title}\n` : "") +
          `CONTEXT:\n${docs.map((d) => docToText(d, 2200)).join("\n---\n")}`;
        try {
          const { result } = createResponsesCall(
            request,
            { baseURL: (await import("@/lib/server/ai-gateway")).aiGateway()?.baseURL ?? LOVABLE_AI_GATEWAY, apiKey, model: RESEARCH_MODEL },
            messages,
            `${PERSONA}\n\n${context}`,
          );
          return result.toTextStreamResponse({ headers: { "Cache-Control": "no-store" } });
        } catch (error) {
          console.error("Analyst chat failed", error);
          return Response.json({ error: "The analyst is unavailable right now." }, { status: 502 });
        }
      },
    },
  },
});
