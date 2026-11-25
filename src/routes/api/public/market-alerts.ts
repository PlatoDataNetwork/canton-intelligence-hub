import { createFileRoute } from "@tanstack/react-router";
import { describeAlert, type AlertStatus } from "@/research/market-monitor";

/**
 * Public, minimal alert-status reader for the in-app notification popup.
 * Returns only active alerts (rule, severity, display copy, timestamp) —
 * never metric buckets, request data, IPs or credentials.
 */
export const Route = createFileRoute("/api/public/market-alerts")({
  server: { handlers: { GET: async () => {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    try {
      const { data, error } = await db
        .from("market_monitor_alerts")
        .select("rule,severity,observed_count,observed_value,observed_at")
        .eq("active", true)
        .abortSignal(AbortSignal.timeout(2000));
      if (error) throw new Error("Alerts unavailable");
      const alerts: AlertStatus[] = (data ?? []).map((row) => ({
        rule: row.rule as AlertStatus["rule"],
        severity: row.severity as AlertStatus["severity"],
        ...describeAlert(row.rule as AlertStatus["rule"], row.observed_count ?? 0, row.observed_value ?? 0),
        observedAt: row.observed_at,
      }));
      return Response.json({ generated: new Date().toISOString(), alerts }, { headers: { "Cache-Control": "no-store" } });
    } catch {
      return Response.json({ error: "Alerts temporarily unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } });
    }
  } } },
});
