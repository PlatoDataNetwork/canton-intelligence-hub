import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/x-video-results")({
  server: { handlers: { GET: async () => {
    try {
      const { readXVideo } = await import("@/seo/x-video.server");
      return Response.json(await readXVideo(), { headers: { "Cache-Control": "public, max-age=30" } });
    } catch {
      return Response.json({ error: "X results are unavailable on this host.", metrics: {}, fetchedAt: null }, { status: 503 });
    }
  } } },
});