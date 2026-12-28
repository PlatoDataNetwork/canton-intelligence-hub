import { createFileRoute } from "@tanstack/react-router";

// Administrators only: recorded AI and search crawler page reads for the GEO tab, per crawler, day and address.
export const Route = createFileRoute("/api/public/crawler-visits")({
  server: { handlers: { GET: async ({ request }) => {
    const { adminRoute } = await import("@/admin/admin.server");
    return adminRoute(request, async () => {
      const days = Math.min(365, Math.max(1, Number(new URL(request.url).searchParams.get("days")) || 30));
      try {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data, error } = await supabaseAdmin.rpc("crawler_visit_stats", { p_days: days });
        if (error) throw error;
        return Response.json({ window: days, ...(data as object) });
      } catch {
        return Response.json({ error: "Crawler visits are unavailable right now." }, { status: 503 });
      }
    });
  } } },
});
