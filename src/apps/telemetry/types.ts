export const RANGES = { "24h": 24, "7d": 168, "30d": 720 } as const;
export type Range = keyof typeof RANGES;
export const parseRange = (v: unknown): Range => (v === "7d" || v === "30d" ? v : "24h");

export type Usage = {
  total: number; errors: number; avg_ms: number | null; p95_ms: number | null; first_logged_at: string | null; unit: "hour" | "day";
  buckets: { at: string; requests: number; errors: number }[];
  endpoints: { endpoint: string; requests: number; errors: number; avg_ms: number; last_at: string }[];
  error_codes: { status: number; code: string; count: number; last_at: string }[];
};
/** null = that figure could not be read just now. */
export type Dataset = { name: string; about: string; records: number | null; updated: string | null };
export type Telemetry = { range: Range; generated_at: string; usage: Usage; datasets: Dataset[] };

/** Every hour or day of the window, so a quiet one shows as zero requests instead of a gap. */
export function fillBuckets(usage: Usage, range: Range, now: number) {
  const step = usage.unit === "hour" ? 3_600_000 : 86_400_000, count = Math.round((RANGES[range] * 3_600_000) / step);
  const by = new Map(usage.buckets.map((b) => [Date.parse(b.at), b])), last = Math.floor(now / step) * step;
  return Array.from({ length: count + 1 }, (_, i) => {
    const at = last - (count - i) * step, b = by.get(at);
    return { at: new Date(at).toISOString(), requests: b?.requests ?? 0, errors: b?.errors ?? 0 };
  });
}
