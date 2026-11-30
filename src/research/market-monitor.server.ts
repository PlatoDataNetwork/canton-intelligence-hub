import type { MetricEvent } from "./market-monitor";
import { runInBackground } from "@/lib/server/background";

type Notification = { rule: string; severity: string; count: number; value: number; at: string };
type Store = (events: MetricEvent[]) => Promise<Notification[]>;
class MetricWriteFailure extends Error {
  constructor(readonly category: "deadlock" | "timeout" | "unavailable") { super("Metric write unavailable"); }
}

async function writeMetrics(events: MetricEvent[]): Promise<Notification[]> {
  // Trusted server-generated operational records only. No public metric-write handler exists.
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.rpc("record_market_metrics", { _events: events }).abortSignal(AbortSignal.timeout(2000));
  if (error) throw new MetricWriteFailure(error.code === "40P01" ? "deadlock" : error.code === "57014" ? "timeout" : "unavailable");
  return Array.isArray(data) ? data as unknown as Notification[] : [];
}

export function hasPrivilegedStore(): boolean {
  return Boolean(process.env["SUPABASE_URL"] && process.env["SUPABASE_SERVICE_ROLE_KEY"]);
}

/** Request-owned waitUntil work on Workers; bounded awaited writes elsewhere. */
export async function recordMarketMetrics(events: MetricEvent[], store: Store = writeMetrics): Promise<void> {
  if (!events.length) return;
  // External hosts (e.g. Vercel) intentionally lack privileged credentials; monitoring
  // storage is optional there, so skip the write instead of erroring on every request.
  if (store === writeMetrics && !hasPrivilegedStore()) return;
  console.info(JSON.stringify({ event: "canton_market_metrics", version: 1, metrics: events }));
  await runInBackground(async () => {
    try {
      const notifications = await store(events);
      for (const notification of notifications) {
        console.warn(JSON.stringify({ event: "canton_market_alert", ...notification }));
      }
    } catch (error) {
      console.warn(JSON.stringify({ event: "canton_market_monitor_write_failed", reason: error instanceof MetricWriteFailure ? error.category : "unavailable", metrics: events.map(e => e.metric) }));
    }
  });
}