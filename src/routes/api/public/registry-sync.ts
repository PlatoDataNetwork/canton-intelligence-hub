import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";
export const Route = createFileRoute("/api/public/registry-sync")({
  server: { handlers: { POST: async ({ request }) => {
    const failure = await authenticateCronRequest(request);
    if (failure) return failure;
    try {
      const { runRegistrySync } = await import("@/registry-sync/registry-sync.server");
      const { runInBackground } = await import("@/lib/server/background");
      // The scheduler stops listening after about 4.5s; the outcome is stored in registry_sync_runs.
      const run = await runInBackground(runRegistrySync);
      return Response.json({ success: true, ...run });
    } catch (e) { console.error("registry-sync failed", e instanceof Error ? e.message : e); return Response.json({ error: "Directory check failed; Registry unchanged" }, { status: 502 }); }
  } } },
});
