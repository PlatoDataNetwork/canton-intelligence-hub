import { createWorkflow } from "@lovable.dev/workflows-sdk";

export const companyAnalyticsRetention = createWorkflow({
  id: "company-analytics-retention",
  version: "v1",
  description: "Deletes expired company-attribution events and cached network-organization observations.",
}).handler(async (ctx) => {
  const cutoff = await ctx.now({ id: "retention-cutoff", meta: { title: "Set retention cutoff", description: "Reads the current time for this retention run." } });
  return ctx.step("purge-expired-company-analytics", async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const now = new Date(cutoff).toISOString();
    const events = await supabaseAdmin.from("company_analytics_events").delete().lt("expires_at", now).select("id");
    const observations = await supabaseAdmin.from("company_network_observations").delete().lt("expires_at", now).select("network_prefix");
    if (events.error) throw new Error("Expired company analytics could not be deleted");
    if (observations.error) throw new Error("Expired network observations could not be deleted");
    return { deletedEvents: events.data.length, deletedObservations: observations.data.length };
  }, {
    retry: { maxAttempts: 3, backoff: "exponential", baseMs: 5000 },
    meta: {
      title: "Delete expired analytics",
      description: `Deletes company-attribution events after 30 days and cached network-organization observations when their cache expires.
- Permanently removes only expired records.
- Keeps the verified company CIDR registry until an administrator changes it.
- Sends no visitor or company data to another service.`,
    },
  });
});
