import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";
export const Route = createFileRoute("/api/public/registry-sync")({
  server: { handlers: { POST: async ({ request }) => {
    const failure = await authenticateCronRequest(request);
    if (failure) return failure;
    try {
      const { runRegistrySync } = await import("@/registry-sync/registry-sync.server");
      return Response.json({ success: true, ...(await runRegistrySync()) });
    } catch (e) { console.error("registry-sync failed", e instanceof Error ? e.message : e); return Response.json({ error: "Directory check failed; Registry unchanged" }, { status: 502 }); }
  } } },
});
