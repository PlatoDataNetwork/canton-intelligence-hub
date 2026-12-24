import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";
import { MARKET_ALERT_RULES } from "@/research/market-monitor";

/** Private operational reader. The public prefix is not authorization. */
export const Route = createFileRoute("/api/public/market-monitor")({
  server: { handlers: { GET: async ({ request }) => {
    // A host without the job credential can't authorize anyone, so it refuses instead of failing.
    if (!process.env["LOVABLE_CRON_SECRET"]) return new Response("Unauthorized", { status: 401 });
    const authFailure = await authenticateCronRequest(request);
    if (authFailure) return authFailure;
    const hours = new URL(request.url).searchParams.get("hours") ?? "1";
    if (!["1", "6", "24"].includes(hours)) return Response.json({ error: "hours must be 1, 6 or 24" }, { status: 400 });
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    try {
      const since = new Date(Date.now() - Number(hours) * 3600_000).toISOString();
      const [metrics, alerts] = await Promise.all([
        db.from("market_metric_buckets").select("bucket,metric,reason,count,value_sum,value_max,last_at").gte("bucket", since).order("bucket", { ascending: false }).limit(6000).abortSignal(AbortSignal.timeout(2000)),
        db.from("market_monitor_alerts").select("rule,severity,active,observed_count,observed_value,first_opened_at,observed_at,last_notified_at,notification_count,resolved_at").order("rule").abortSignal(AbortSignal.timeout(2000)),
      ]);
      if (metrics.error || alerts.error) throw new Error("Monitoring unavailable");
      return Response.json({ generated: new Date().toISOString(), hours: Number(hours), rules: MARKET_ALERT_RULES, metrics: metrics.data, alerts: alerts.data, truncated: metrics.data.length === 6000 }, { headers: { "Cache-Control": "private, no-store" } });
    } catch { return Response.json({ error: "Monitoring temporarily unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } }); }
  } } },
});