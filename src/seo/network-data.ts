/**
 * Network tab logic, kept out of the component so it can be tested.
 * Same sources as before: the Signal Feed, overview stats, site stats and the validator snapshot.
 */
export type FeedItem = { id?: string | undefined; source_type: string; host?: string | undefined; url?: string | undefined; title?: string | undefined; published_at?: string | undefined; project_ids?: string[] | undefined };

/** Windows the tab offers. 0 means every loaded item, which costs nothing — the feed is already client-side. */
export const WINDOWS = [[24, "24h"], [72, "72h"], [168, "7d"], [720, "30d"], [0, "All"]] as const;
export type WindowHours = (typeof WINDOWS)[number][0];

/** The newest dated item in the feed, whatever the window — this is what makes "quiet" legible. */
export function newestAt(items: FeedItem[]): number | null {
  let newest: number | null = null;
  for (const i of items) {
    const t = i.published_at ? Date.parse(i.published_at) : NaN;
    if (Number.isFinite(t) && (newest === null || t > newest)) newest = t;
  }
  return newest;
}

export type Freshness = "live" | "quiet" | "paused" | "unknown";
/**
 * How the network is actually doing. The old tab said "Loading latest signal" forever when
 * ingestion stopped, which reads as a bug rather than as the fact it is.
 */
export function freshnessOf(newest: number | null, now = Date.now()): Freshness {
  if (newest === null) return "unknown";
  const hours = (now - newest) / 3600_000;
  if (hours <= 6) return "live";
  return hours <= 48 ? "quiet" : "paused";
}

export const FRESHNESS_LABEL: Record<Freshness, string> = {
  live: "Live", quiet: "Quiet", paused: "Ingestion paused", unknown: "No dated signals",
};

export function inWindow(items: FeedItem[], hours: WindowHours, off: ReadonlySet<string>, now = Date.now()): FeedItem[] {
  const cut = hours === 0 ? -Infinity : now - hours * 3600_000;
  return items.filter((i) => {
    if (off.has(i.source_type)) return false;
    const t = i.published_at ? Date.parse(i.published_at) : NaN;
    return Number.isFinite(t) && t >= cut;
  });
}

/**
 * The narrowest window that still contains a signal — what the "no signals here" message offers,
 * so a reader is never left at an empty view with no way forward.
 */
export function firstWindowWithData(items: FeedItem[], off: ReadonlySet<string>, now = Date.now()): WindowHours | null {
  for (const [hours] of WINDOWS) if (inWindow(items, hours, off, now).length) return hours;
  return null;
}

export const windowLabel = (hours: WindowHours) => WINDOWS.find(([h]) => h === hours)?.[1] ?? `${hours}h`;

/** Source host for an item; GitHub items are grouped by owner, as before. */
export function hostOf(i: FeedItem): string {
  if (i.source_type === "github") return `gh/${String(i.url ?? "").split("/")[3] ?? "github"}`;
  return (i.host || "unknown").replace(/^www\./, "");
}

export function topHosts(items: FeedItem[], limit = 24): Array<{ host: string; n: number; type: string }> {
  const m = new Map<string, { n: number; type: string }>();
  for (const i of items) {
    const h = hostOf(i);
    const e = m.get(h) ?? { n: 0, type: i.source_type };
    e.n++;
    m.set(h, e);
  }
  return [...m].map(([host, v]) => ({ host, ...v })).sort((a, b) => b.n - a.n || a.host.localeCompare(b.host)).slice(0, limit);
}

export type Validator = [string, string, number, number, number, string, string, string];
export type Operator = { name: string; nodes: number; activity: number };

/**
 * Validators grouped by operator name, largest fleet first. The raw list repeats an operator once
 * per node, so the old list showed the same name three times with the same figure and drew three
 * identical full bars. Nodes run is also the figure that actually separates operators: most report
 * the same activity number, so ranking on that sorts almost nothing.
 */
export function operators(validators: Validator[], limit = 8): Operator[] {
  const m = new Map<string, Operator>();
  for (const v of validators) {
    const name = v?.[1] || String(v?.[0] ?? "").split("::")[0] || "unknown";
    const activity = typeof v?.[3] === "number" ? v[3] : 0;
    const e = m.get(name);
    if (e) { e.nodes++; e.activity = Math.max(e.activity, activity); }
    else m.set(name, { name, nodes: 1, activity });
  }
  return [...m.values()].sort((a, b) => b.nodes - a.nodes || b.activity - a.activity || a.name.localeCompare(b.name)).slice(0, limit);
}

/**
 * Most validators report the same activity figure, so a bar chart of the top few is all full bars
 * and ranks nothing. Say so instead of drawing it.
 */
export function activityIsFlat(list: Operator[]): boolean {
  return list.length > 1 && new Set(list.map((o) => o.activity)).size === 1;
}

/** How the whole validator set is distributed across activity figures — the real shape of it. */
export function activityTiers(validators: Validator[], limit = 5): Array<{ activity: number; validators: number; share: number }> {
  const m = new Map<number, number>();
  for (const v of validators) {
    const a = typeof v?.[3] === "number" ? v[3] : 0;
    m.set(a, (m.get(a) ?? 0) + 1);
  }
  const total = validators.length || 1;
  return [...m].map(([activity, count]) => ({ activity, validators: count, share: count / total }))
    .sort((a, b) => b.validators - a.validators || b.activity - a.activity).slice(0, limit);
}
