import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

/* Streaming research endpoint for the Canton Open Intelligence analyst workspace.
   Runs a You.com web search, then streams a cited answer from the Lovable AI
   Gateway as NDJSON: one `sources` event, then `delta` events, then `done`.
   Public by prefix, so the caller is verified here: same-origin only. */

const sourceSchema = z.object({
  url: z.string().max(600),
  title: z.string().max(300).default(""),
  description: z.string().max(1500).default(""),
  host: z.string().max(200).default(""),
  age: z.string().max(60).default(""),
  favicon: z.string().max(600).default(""),
  kind: z.enum(["web", "news"]).default("web"),
});

const bodySchema = z.object({
  projectId: z.string().min(1).max(120),
  tab: z.string().min(1).max(40),
  question: z.string().min(1).max(500),
  project: z.object({
    name: z.string().min(1).max(200),
    ticker: z.string().max(40).default(""),
    website: z.string().max(300).default(""),
    sector: z.string().max(200).default(""),
  }),
  sources: z.array(sourceSchema).max(20).default([]),
});

function sameOrigin(request: Request) {
  const host = new URL(request.url).host;
  const from = request.headers.get("origin") || request.headers.get("referer") || "";
  if (!from) return false;
  try {
    return new URL(from).host === host;
  } catch {
    return false;
  }
}

function jsonError(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

function friendlyModelError(error: unknown) {
  const status = (error as { statusCode?: number })?.statusCode;
  const raw = error instanceof Error ? error.message : String(error);
  if (status === 429) return "The research service is rate-limiting requests. Wait a moment and try again.";
  if (status === 402) return "AI credits are unavailable for this workspace, so the answer could not be written.";
  if (status === 403) return "This workspace is not allowed to run the research model.";
  if (status === 401) return "The research model is not configured for this workspace.";
  console.error(`Research model failed [${status ?? "?"}]: ${raw.slice(0, 400)}`);
  return "The research model could not finish this answer. Try again in a moment.";
}

function sourceBlock(
  sources: { title: string; host: string; age: string; url: string; description: string }[],
) {
  return sources
    .map((s, i) => `[${i + 1}] ${s.title} — ${s.host}${s.age ? ` (${s.age})` : ""}\n${s.url}\n${s.description}`)
    .join("\n\n");
}

export const Route = createFileRoute("/api/public/research")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!sameOrigin(request)) return jsonError("This endpoint only serves requests from the site itself.", 403);

        const parsed = bodySchema.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return jsonError("The research request was incomplete.", 400);

        const { tab: tabKey, question, project } = parsed.data;
        const { RESEARCH_TABS } = await import("@/research/tabs");
        const tab = RESEARCH_TABS[tabKey];
        if (!tab) return jsonError("Unknown research tab.", 400);

        // The source cards arrive from the search step, so the bracketed numbers
        // the answer cites are the same cards the reader is looking at.
        const sources = parsed.data.sources.filter((s) => s.url.startsWith("https://"));

        const encoder = new TextEncoder();
        const line = (value: unknown) => encoder.encode(`${JSON.stringify(value)}\n`);

        const apiKey = (await import("@/lib/server/ai-gateway")).aiGateway()?.apiKey;
        const { createLovableAiGatewayRunIdFetch, getLovableAiGatewayRunId } = await import("@/research/run-id");
        const runIdFetch = createLovableAiGatewayRunIdFetch(getLovableAiGatewayRunId(request));

        const stream = new ReadableStream<Uint8Array>({
          start(controller) {
            // Open the response with the sources before starting the model. Starting
            // streamText in the handler can otherwise delay the first browser byte.
            controller.enqueue(line({ type: "sources", sources }));
            if (!tab.needsAnswer) {
              controller.enqueue(line({ type: "done" }));
              controller.close();
              return;
            }
            if (!sources.length) {
              controller.enqueue(
                line({ type: "error", message: "No web results came back for this question. Try rewording it." }),
              );
              controller.close();
              return;
            }
            if (!apiKey) {
              controller.enqueue(
                line({ type: "error", message: "The research model is not configured for this workspace." }),
              );
              controller.close();
              return;
            }

            setTimeout(() => {
              void (async () => {
                try {
                  const { createResponsesCall, LOVABLE_AI_GATEWAY, RESEARCH_MODEL } = await import(
                    "@/research/responses"
                  );
                  const { result } = createResponsesCall(
                    request,
                    { baseURL: (await import("@/lib/server/ai-gateway")).aiGateway()?.baseURL ?? LOVABLE_AI_GATEWAY, apiKey, model: RESEARCH_MODEL },
                    [
                      {
                        role: "user",
                        content:
                          `Organisation: ${project.name}` +
                          (project.ticker ? ` (${project.ticker})` : "") +
                          (project.website ? ` — ${project.website}` : "") +
                          (project.sector ? ` — ${project.sector}` : "") +
                          `\n\nQuestion: ${question}\n\nSources:\n${sourceBlock(sources)}\n\n` +
                          `Answer using only these sources. Cite every claim with its bracketed number, for example [1] or [2][3]. ` +
                          `If the sources do not answer the question, say "not found in sources" and name what is missing.`,
                      },
                    ],
                    tab.systemPrompt,
                    runIdFetch,
                  );
                  controller.enqueue(line({ type: "status", status: "writing" }));
                  for await (const text of result.textStream) {
                    if (text) controller.enqueue(line({ type: "delta", text }));
                  }
                  controller.enqueue(line({ type: "done" }));
                } catch (error) {
                  const name = (error as { name?: string })?.name;
                  const message = error instanceof Error ? error.message : String(error);
                  // Navigating away cancels the downstream reader. The response is
                  // already open, so there is no useful error event left to send.
                  if (request.signal.aborted || name === "AbortError" || message.includes("stream controller cannot")) return;
                  controller.enqueue(line({ type: "error", message: friendlyModelError(error) }));
                }
                if (!request.signal.aborted) controller.close();
              })().catch((error) => {
                if (!request.signal.aborted) controller.error(error);
              });
            }, 0);
          },
        });

        const response = new Response(stream, {
          headers: {
            "Content-Type": "application/x-ndjson; charset=utf-8",
            "Cache-Control": "no-cache, no-transform",
            "X-Accel-Buffering": "no",
            "X-Content-Type-Options": "nosniff",
          },
        });
        const existingRunId = runIdFetch.getRunId();
        if (existingRunId) response.headers.set("X-Lovable-AIG-Run-ID", existingRunId);
        return response;
      },
    },
  },
});
