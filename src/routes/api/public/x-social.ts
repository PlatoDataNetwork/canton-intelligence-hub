import { createFileRoute } from "@tanstack/react-router";

/* Public profile and newest posts of @CantonSignals for the Social pages; the full record is admin-only (x-data).
   Reads the stored record only, so a visitor can never start a paid X read. */
export const Route = createFileRoute("/api/public/x-social")({
  server: { handlers: { GET: async () => {
    try {
      const { readXView } = await import("@/xdata/x-history.server");
      const { publicXBundle } = await import("@/social/x-social");
      return Response.json(publicXBundle(await readXView()), { headers: { "Cache-Control": "public, max-age=60" } });
    } catch (e) {
      console.error("x-social read failed", e instanceof Error ? e.message : "unknown");
      return Response.json({ error: "X posts are unavailable right now." }, { status: 503, headers: { "Cache-Control": "no-store" } });
    }
  } } },
});
