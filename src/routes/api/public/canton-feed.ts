import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

/* Public by prefix, so the caller is verified here: same-origin only.
   The browser sends public registry descriptors; no private data is returned. */

const bodySchema = z.object({
  cursor: z.number().int().min(0).max(1_000_000).default(0),
  projects: z
    .array(
      z.object({
        id: z.string().min(1).max(120),
        name: z.string().min(1).max(200),
        website: z.string().max(500).default(""),
      }),
    )
    .min(1)
    .max(450),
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

export const Route = createFileRoute("/api/public/canton-feed")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!sameOrigin(request)) {
          return Response.json({ error: "This endpoint only serves requests from the site itself." }, { status: 403 });
        }
        const parsed = bodySchema.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return Response.json({ error: "The feed request was incomplete." }, { status: 400 });

        try {
          const { scanCantonFeed } = await import("@/research/feed.server");
          const result = await scanCantonFeed(parsed.data.projects, parsed.data.cursor);
          if (!result.items.length && result.meta.failed === result.meta.scannedProjects.length + 1) {
            return Response.json({ error: "Live news search is unavailable right now. Registry stories are still shown." }, { status: 502 });
          }
          return Response.json(result, { headers: { "Cache-Control": "no-store" } });
        } catch (error) {
          console.error(`Canton feed failed: ${error instanceof Error ? error.message : error}`);
          return Response.json({ error: "Live news search could not be reached. Registry stories are still shown." }, { status: 502 });
        }
      },
    },
  },
});
