import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

/* Suggests three research prompts tailored to one project.
   Returns plain JSON so the drawer can hide the group quietly when it fails.
   Public by prefix, so the caller is verified here: same-origin only. */

const bodySchema = z.object({
  projectId: z.string().min(1).max(120),
  project: z.object({
    name: z.string().min(1).max(200),
    ticker: z.string().max(40).default(""),
    website: z.string().max(300).default(""),
    sector: z.string().max(200).default(""),
    summary: z.string().max(1200).default(""),
  }),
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

const TAB_KEYS = ["overview", "news", "financials", "competitors", "risks"];

function extractPrompts(text: string) {
  const cleaned = text.replace(/```(?:json)?/gi, "").trim();
  const start = cleaned.indexOf("[");
  const end = cleaned.lastIndexOf("]");
  if (start === -1 || end <= start) return [];
  try {
    const parsed: unknown = JSON.parse(cleaned.slice(start, end + 1));
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((p): p is Record<string, unknown> => !!p && typeof p === "object")
      .map((p) => ({
        category: typeof p["category"] === "string" ? p["category"].slice(0, 40) : "Suggested",
        tag: typeof p["tag"] === "string" ? p["tag"].slice(0, 24) : "Suggested",
        text: typeof p["text"] === "string" ? p["text"].slice(0, 300) : "",
        tab: TAB_KEYS.includes(String(p["tab"])) ? String(p["tab"]) : "overview",
      }))
      .filter((p) => p.text.length > 8)
      .slice(0, 3);
  } catch {
    return [];
  }
}

export const Route = createFileRoute("/api/public/research-suggest")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!sameOrigin(request)) {
          return Response.json({ prompts: [], error: "This endpoint only serves requests from the site itself." }, { status: 403 });
        }

        const parsed = bodySchema.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return Response.json({ prompts: [], error: "The request was incomplete." }, { status: 400 });

        const apiKey = (await import("@/lib/server/ai-gateway")).aiGateway()?.apiKey;
        if (!apiKey) return Response.json({ prompts: [], error: "The research model is not configured." });

        const { project } = parsed.data;
        try {
          const { createResponsesCall, LOVABLE_AI_GATEWAY, RESEARCH_MODEL } = await import("@/research/responses");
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
                  (project.summary ? `\nWhat is known: ${project.summary}` : "") +
                  `\n\nWrite three research prompts a analyst would ask next about this organisation, each one a single ` +
                  `question that web sources can answer. Return json only: an array of three objects with keys ` +
                  `"category" (one of Market, Risk, Growth, Technology), "tag" (one short word), "text" (the question) ` +
                  `and "tab" (one of ${TAB_KEYS.join(", ")}).`,
              },
            ],
            "You write sharp, specific research questions for an analyst workspace. No preamble, no markdown, json only.",
          );

          const text = await result.text;
          const prompts = extractPrompts(text);
          return Response.json({ prompts, error: prompts.length ? undefined : "The model returned no usable prompts." });
        } catch (error) {
          const status = (error as { statusCode?: number })?.statusCode;
          console.error(`Suggest prompts failed [${status ?? "?"}]: ${error instanceof Error ? error.message : error}`);
          return Response.json({ prompts: [], error: "Suggested prompts are unavailable right now." });
        }
      },
    },
  },
});
