/** Pure helpers for the Validators page: normalising, status, scoring, ranking. */
export type Validator = { id: string; name: string; sponsor: string; first: number; last: number; miss: number; version: string; created: string; lastSeen: string };
export type Status = "live" | "recent" | "idle" | "dormant";

export const shortName = (party: string) => party.split("::")[0] ?? party;

type Raw = { id?: unknown; sponsor?: unknown; first_round?: unknown; last_round?: unknown; miss_round?: unknown; version?: unknown; created_at?: unknown; last_active_at?: unknown };
export function fromRaw(x: Raw): Validator {
  const id = String(x.id ?? "");
  return { id, name: shortName(id), sponsor: shortName(String(x.sponsor ?? "")), first: Number(x.first_round) || 0, last: Number(x.last_round) || 0,
    miss: Number(x.miss_round) || 0, version: String(x.version || ""), created: String(x.created_at || "").slice(0, 10), lastSeen: String(x.last_active_at || "") };
}
export function fromSlim(r: unknown[]): Validator {
  const [id, sponsor, first, last, miss, version, created, lastSeen] = r as [string, string, number, number, number, string, string, string];
  return { id, name: shortName(id), sponsor, first, last, miss, version, created, lastSeen };
}

/** live ≤1h, recent ≤24h, idle ≤30d, dormant otherwise (or never seen). */
export function status(v: Validator, now: number): Status {
  if (!v.lastSeen) return "dormant";
  const h = (now - Date.parse(v.lastSeen)) / 3_600_000;
  return h <= 1 ? "live" : h <= 24 ? "recent" : h <= 720 ? "idle" : "dormant";
}

/** Share of license rounds not missed, 0..1. */
export function reliability(v: Validator) {
  const span = Math.max(1, v.last - v.first + 1);
  return Math.max(0, Math.min(1, 1 - v.miss / span));
}

/** 0–100 composite: 50% reliability, 30% recency, 20% tenure (rounds held, capped at 100k). */
export function score(v: Validator, now: number) {
  const rec = { live: 1, recent: 0.7, idle: 0.3, dormant: 0 }[status(v, now)];
  const tenure = Math.min(1, Math.max(0, v.last - v.first) / 100_000);
  return Math.round((reliability(v) * 0.5 + rec * 0.3 + tenure * 0.2) * 100);
}

export function compareVersion(a: string, b: string) {
  const pa = a.split(".").map(Number), pb = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) { const d = (pa[i] || 0) - (pb[i] || 0); if (d) return d; }
  return 0;
}

/** Sponsors (super validators) ranked by sponsored validator count. */
export function sponsorRanking(list: Validator[], now: number) {
  const m = new Map<string, { name: string; total: number; live: number }>();
  for (const v of list) {
    const e = m.get(v.sponsor) ?? { name: v.sponsor, total: 0, live: 0 };
    e.total++; if (status(v, now) === "live") e.live++;
    m.set(v.sponsor, e);
  }
  return [...m.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
}
