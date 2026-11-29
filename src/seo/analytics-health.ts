export const ANALYTICS_FIX_ID = "daily-analytics-snapshot-2026-11-29";
export const LIVE_ANALYTICS_HEALTH_URL = "https://canton.w3ai.io/api/public/analytics-health";

export type AnalyticsHealthPayload = {
  service: "canton-analytics";
  fix: typeof ANALYTICS_FIX_ID;
  active: boolean;
  dataFetchedAt: string | null;
};

export type LiveAnalyticsHealth = {
  active: boolean;
  checkedAt: string;
  dataFetchedAt: string | null;
  detail: string;
};

export function isCurrentAnalyticsHealth(value: unknown): value is AnalyticsHealthPayload {
  if (!value || typeof value !== "object") return false;
  const health = value as Record<string, unknown>;
  return health["service"] === "canton-analytics"
    && health["fix"] === ANALYTICS_FIX_ID
    && health["active"] === true
    && typeof health["dataFetchedAt"] === "string"
    && Number.isFinite(Date.parse(health["dataFetchedAt"]));
}
