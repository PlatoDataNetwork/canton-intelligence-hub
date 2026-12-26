import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

/* Fast first step of a research run: search the web and return the source cards.
   The answer is written by /api/public/research, which reuses this list so the
   citation numbers in the answer match the cards on screen.
   Public by prefix, so the caller is verified here: same-origin only. */

const bodySchema = z.object({
  question: z.string().min(1).max(500),
  // The rail queues a deep set and pages through it on the client; You.com allows 1-100 per call.
  count: z.number().int().min(1).max(100).optional(),
  offset: z.number().int().min(0).max(9).optional(),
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

export const Route = createFileRoute("/api/public/research-search")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!sameOrigin(request)) return Response.json({ error: "This endpoint only serves requests from the site itself." }, { status: 403 });

        const parsed = bodySchema.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return Response.json({ error: "The search request was incomplete." }, { status: 400 });

        const { searchYou, SearchUnavailableError } = await import("@/research/youcom.server");
        try {
          const sources = await searchYou(parsed.data.question, { count: parsed.data.count ?? 50, offset: parsed.data.offset ?? 0, freshness: "month", maxPerSite: 2 });
          return Response.json({ sources });
        } catch (error) {
          if (error instanceof SearchUnavailableError) return Response.json({ error: error.message }, { status: 503 });
          console.error(`Research search failed: ${error instanceof Error ? error.message : error}`);
          return Response.json({ error: "Web search could not be reached. Try again in a moment." }, { status: 502 });
        }
      },
    },
  },
});
