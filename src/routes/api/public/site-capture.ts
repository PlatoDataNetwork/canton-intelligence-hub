import { createFileRoute } from "@tanstack/react-router";

// Saved homepage capture for one Registry company. Captures and stores it on first request
// (or when a month old); afterwards every visitor gets the stored copy.
export const Route = createFileRoute("/api/public/site-capture")({
  server: { handlers: { GET: async ({ request }) => {
    const id = new URL(request.url).searchParams.get("id") ?? "";
    if (!/^[a-z0-9][a-z0-9._-]{0,119}$/i.test(id)) return Response.json({ error: "Invalid id" }, { status: 400 });
    const m = await import("@/research/site-capture.server");
    if (!(await m.registryWebsite(id))) return Response.json({ error: "No website for this company" }, { status: 404 });
    try {
      let c = await m.readCapture(id);
      if (m.isDue(c)) c = (await m.captureSite(id)) ?? c;
      if (!c?.image_url) return Response.json({ error: "No saved capture yet" }, { status: 404, headers: { "cache-control": "no-store" } });
      return Response.json({ ...c.meta, capturedAt: c.captured_at, screenshot: { url: c.image_url } }, { headers: { "cache-control": "public, max-age=3600" } });
    } catch (e) {
      console.error("site capture failed", e);
      return Response.json({ error: "Capture unavailable" }, { status: 502 });
    }
  } } },
});
