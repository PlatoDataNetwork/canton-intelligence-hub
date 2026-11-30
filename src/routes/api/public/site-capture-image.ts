import { createFileRoute } from "@tanstack/react-router";

// Streams a stored homepage capture image from the database.
export const Route = createFileRoute("/api/public/site-capture-image")({
  server: { handlers: { GET: async ({ request }) => {
    const id = new URL(request.url).searchParams.get("id") ?? "";
    if (!/^[a-z0-9][a-z0-9._-]{0,119}$/i.test(id)) return new Response("Invalid id", { status: 400 });
    const { readCaptureImage } = await import("@/research/site-capture.server");
    const img = await readCaptureImage(id);
    if (!img) return new Response("Not found", { status: 404 });
    return new Response(img.bytes, { headers: { "content-type": img.type, "cache-control": "public, max-age=86400, immutable" } });
  } } },
});
