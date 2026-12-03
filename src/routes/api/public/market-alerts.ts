import { createFileRoute } from "@tanstack/react-router";
import { publicDb } from "@/lib/server/public-db";
import { describeAlert, type AlertStatus } from "@/research/market-monitor";

/**
 * Public, minimal alert-status reader for the in-app notification popup.
 * Returns only active alerts (rule, severity, display copy, timestamp) —
 * never metric buckets, request data, IPs or credentials.
 */
export const Route = createFileRoute("/api/public/market-alerts")({
  server: { handlers: { GET: async () => {
    try {
      // The alerts table is private; active_market_alerts() exposes only the active rows' display fields,
      // so this works with the publishable key the live site has.
      const { data, error } = await publicDb().rpc("active_market_alerts").abortSignal(AbortSignal.timeout(2000));
      if (error) throw new Error("Alerts unavailable");
      const rows = (data ?? []) as { rule: string; severity: string; observed_count: number | null; observed_value: number | null; observed_at: string }[];
      const alerts: AlertStatus[] = rows.map((row) => ({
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
