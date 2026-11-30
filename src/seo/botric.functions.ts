import { createServerFn } from "@tanstack/react-start";
import type { BotricBundle } from "./botric.server";
import { isCurrentAnalyticsHealth, LIVE_ANALYTICS_HEALTH_URL, type LiveAnalyticsHealth } from "./analytics-health";

export type { BotricBundle } from "./botric.server";

export const getBotric = createServerFn({ method: "GET" }).handler(async (): Promise<BotricBundle> => {
  const { readAnalytics } = await import("./botric-snapshot.server");
  return readAnalytics();
});

export const getLiveAnalyticsHealth = createServerFn({ method: "GET" }).handler(async (): Promise<LiveAnalyticsHealth> => {
  const checkedAt = new Date().toISOString();
  try {
    const response = await fetch(LIVE_ANALYTICS_HEALTH_URL, {
      headers: { Accept: "application/json" },
      cache: "no-store",
      redirect: "manual",
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) {
      return { active: false, checkedAt, dataFetchedAt: null, detail: `Live deployment returned HTTP ${response.status}; the latest Vercel deployment is still needed.` };
    }
    const payload: unknown = await response.json();
    if (!isCurrentAnalyticsHealth(payload)) {
      return { active: false, checkedAt, dataFetchedAt: null, detail: "The live deployment does not report the latest Analytics fix; redeploy this version on Vercel." };
    }
    return { active: true, checkedAt, dataFetchedAt: payload.dataFetchedAt, detail: "The latest Analytics fix is active on canton.w3ai.io and live data is reachable." };
  } catch {
    return { active: false, checkedAt, dataFetchedAt: null, detail: "The live health check could not be reached. Check the Vercel deployment and try again." };
  }
});

export const refreshBotricNow = createServerFn({ method: "POST" }).handler(async () => {
  const { manualRefreshAnalytics } = await import("./botric-snapshot.server");
  try { return await manualRefreshAnalytics(); }
  catch { return { ok: false, message: "Refresh failed; the previous data is still shown." }; }
});
