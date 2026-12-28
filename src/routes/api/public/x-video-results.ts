import { X_VIDEO_ID, isXVideoId } from "@/seo/x-video-data";
import { createFileRoute } from "@tanstack/react-router";

/* Administrators only: used by the Video tab of /admin/x-data. */
export const Route = createFileRoute("/api/public/x-video-results")({
  server: { handlers: { GET: async ({ request }) => {
    const { adminRoute } = await import("@/admin/admin.server");
    return adminRoute(request, async () => {
      const id = new URL(request.url).searchParams.get("id") ?? X_VIDEO_ID;
      if (!isXVideoId(id)) return Response.json({ error: "Unknown video post." }, { status: 400 });
      try {
        const { readXVideo } = await import("@/seo/x-video.server");
        return Response.json(await readXVideo(id));
      } catch {
        return Response.json({ error: "X results are unavailable on this host.", metrics: {}, fetchedAt: null }, { status: 503 });
      }
    });
  } } },
});
