/** Low-cardinality, server-observed metrics: never include URLs, asset input, IPs or credentials. */
export const MARKET_ALERT_RULES = {
  windowMinutes: 5, repeatMinutes: 15, retentionDays: 30,
  refreshFailure: { warning: 3, critical: 10 },
  staleFallbackMs: { warning: 300_000, critical: 3_600_000 },
  assetRejected: { warning: 20, critical: 100 },
} as const;
export type MetricName = "index_refresh_attempt" | "index_refresh_success" | "index_refresh_failure" | "index_fallback_served" | "index_stale_fallback" | "index_response_failure" | "market_asset_rejected";
export type MetricReason = "none" | "provider_error" | "build_error" | "last_live" | "daily_archive" | "settled_cache" | "unknown_age" | "invalid_identifier" | "not_allowed" | "unsupported_kind";
export type MetricEvent = { metric: MetricName; reason: MetricReason; value: number };
export type QuoteSource = "live" | "last_live" | "daily_archive" | "settled_cache";
export type Observation = { providerFailed: boolean; source: QuoteSource; generated: string };

export function quoteAgeMs(generated: string, now = Date.now()): number | null {
  const at = Date.parse(generated);
  return Number.isFinite(at) && at <= now ? Math.min(now - at, 30 * 86400_000) : null;
}
export function fallbackEvents(source: QuoteSource, generated: string, now = Date.now()): MetricEvent[] {
  if (source === "live") return [];
  const age = quoteAgeMs(generated, now);
  const events: MetricEvent[] = [{ metric: "index_fallback_served", reason: source, value: age ?? 0 }];
  if (age === null || age >= MARKET_ALERT_RULES.staleFallbackMs.warning) events.push({ metric: "index_stale_fallback", reason: age === null ? "unknown_age" : source, value: age ?? 0 });
  return events;
}
export function refreshEvents(observed: Observation | null, durationMs: number, now = Date.now()): MetricEvent[] {
  const duration = Math.max(0, Math.min(durationMs, 30 * 86400_000));
  return [
    { metric: "index_refresh_attempt", reason: "none", value: duration },
    { metric: observed && !observed.providerFailed ? "index_refresh_success" : "index_refresh_failure", reason: !observed ? "build_error" : observed.providerFailed ? "provider_error" : "none", value: duration },
    ...(observed ? fallbackEvents(observed.source, observed.generated, now) : []),
  ];
}
export function rejectionEvent(id: string, kind: string | null): MetricEvent {
  const knownKind = kind !== null && ["markets", "chart", "intraday", "coin", "ohlc"].includes(kind);
  return { metric: "market_asset_rejected", reason: !/^[a-z0-9_-]{1,160}$/.test(id) ? "invalid_identifier" : knownKind ? "not_allowed" : "unsupported_kind", value: 0 };
}

export type AlertRule = "index_refresh_failure" | "index_stale_fallback" | "market_asset_rejected";
export type AlertStatus = { rule: AlertRule; severity: "warning" | "critical"; title: string; detail: string; observedAt: string };

const ALERT_COPY: Record<AlertRule, { title: string; detail: (count: number, value: number) => string }> = {
  index_refresh_failure: { title: "Canton Index refresh failing", detail: (count) => `${count} refresh failures in the last ${MARKET_ALERT_RULES.windowMinutes} minutes` },
  index_stale_fallback: { title: "Stale fallback prices served", detail: (_count, value) => `Newest fallback prices are ${Math.round(value / 60_000)} minutes old` },
  market_asset_rejected: { title: "Rejected market-data requests", detail: (count) => `${count} asset requests rejected in the last ${MARKET_ALERT_RULES.windowMinutes} minutes` },
};

/** Display copy for an active alert row; values are already low-cardinality server aggregates. */
export function describeAlert(rule: AlertRule, count: number, value: number): { title: string; detail: string } {
  const copy = ALERT_COPY[rule];
  return { title: copy.title, detail: copy.detail(count, value) };
}

export function alertSeverity(rule: "index_refresh_failure" | "index_stale_fallback" | "market_asset_rejected", value: number, unknownAge = false): "warning" | "critical" | null {
  const limits = rule === "index_refresh_failure" ? MARKET_ALERT_RULES.refreshFailure : rule === "market_asset_rejected" ? MARKET_ALERT_RULES.assetRejected : MARKET_ALERT_RULES.staleFallbackMs;
  return value >= limits.critical ? "critical" : value >= limits.warning || unknownAge ? "warning" : null;
}