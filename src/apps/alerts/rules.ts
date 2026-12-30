import { ago, stampLabel } from "@/network/model";
import { matches, parseQuery } from "./query";

type Base = { id: string; name: string; active: boolean; created: string };
export type Rule = Base & ({ kind: "keyword"; query: string } | { kind: "price"; asset: "CC" | "CIPX"; side: "above" | "below"; value: number } | { kind: "network"; minutes: number });
export type Draft = Rule extends infer R ? (R extends Rule ? Omit<R, "id" | "active" | "created"> : never) : never;

export type Story = { id: string; title: string; description: string; host: string; published_at: string };
/** What the page last read. null = never read yet; `failed` = the newest read did not work, so `at` is the last good one. */
export type Readings = {
  stories: { items: Story[]; at: number; from: number; failed: boolean } | null;
  prices: { CC: number | null; CIPX: number | null; at: number; failed: boolean } | null;
  ledger: { update: number; at: number; failed: boolean } | null;
};
export type Outcome = { state: "triggered" | "clear" | "unknown"; reason: string; stories: Story[] };

export const MAX_RULES = 30, WINDOW_HOURS = 24;
/** A quote or chain reading older than this can't say what is true now. */
export const PRICE_LIMIT = 15 * 60_000, LEDGER_LIMIT = 5 * 60_000, FEED_LIMIT = 15 * 60_000;
export const MIN_MINUTES = 2, MAX_MINUTES = 1440;

export function checkDraft(d: Draft): string | null {
  if (!d.name.trim()) return "Give the alert a name.";
  if (d.name.length > 80) return "Keep the name under 80 characters.";
  if (d.kind === "keyword") { const p = parseQuery(d.query); return p.ok ? null : p.error; }
  if (d.kind === "price") return Number.isFinite(d.value) && d.value > 0 && d.value < 1e9 ? null : "Enter a price above zero.";
  return Number.isInteger(d.minutes) && d.minutes >= MIN_MINUTES && d.minutes <= MAX_MINUTES ? null : `Enter whole minutes from ${MIN_MINUTES} to ${MAX_MINUTES}.`;
}

/** Stored rules are read as untrusted input: anything that is not a valid rule is dropped. */
export function readRules(raw: string | null): Rule[] {
  let list: unknown;
  try { list = JSON.parse(raw ?? "[]"); } catch { return []; }
  if (!Array.isArray(list)) return [];
  const ids = new Set<string>();
  return list.filter((r): r is Rule => {
    if (!r || typeof r !== "object" || typeof r.id !== "string" || typeof r.name !== "string" || typeof r.active !== "boolean" || typeof r.created !== "string" || ids.has(r.id)) return false;
    if (r.kind === "keyword" ? typeof r.query !== "string" : r.kind === "price" ? !["CC", "CIPX"].includes(r.asset) || !["above", "below"].includes(r.side) : r.kind !== "network") return false;
    ids.add(r.id);
    return checkDraft(r) === null;
  }).slice(0, MAX_RULES);
}

const money = (n: number) => `$${n.toLocaleString("en-US", { maximumFractionDigits: 6 })}`;
export const amount = (asset: "CC" | "CIPX", n: number) => (asset === "CC" ? money(n) : n.toLocaleString("en-US", { maximumFractionDigits: 2 }));
export function describe(r: Rule): string {
  if (r.kind === "keyword") return `Signals matching ${r.query}`;
  if (r.kind === "price") return `${r.asset === "CC" ? "Canton Coin (CC)" : "CIPX index level"} ${r.side} ${amount(r.asset, r.value)}`;
  return `No new ledger update for ${r.minutes} minutes`;
}

const unknown = (reason: string): Outcome => ({ state: "unknown", reason, stories: [] });
const last = (at: number) => `The last good reading was ${stampLabel(new Date(at).toISOString())}.`;
export function evaluate(rule: Rule, now: number, r: Readings): Outcome {
  if (rule.kind === "keyword") {
    const p = parseQuery(rule.query), s = r.stories;
    if (!p.ok) return unknown(p.error);
    if (!s) return unknown("The Signal Feed has not answered yet.");
    if (now - s.at > FEED_LIMIT) return unknown(`The Signal Feed is not answering. ${last(s.at)}`);
    const since = now - WINDOW_HOURS * 3_600_000, found = s.items.filter((i) => Date.parse(i.published_at) >= since && matches(p.query, `${i.title}\n${i.description}`));
    const span = s.from <= since ? `the last ${WINDOW_HOURS} hours` : `the newest ${s.items.length} signals, back to ${stampLabel(new Date(s.from).toISOString())}`;
    return found.length ? { state: "triggered", reason: `${found.length} matching ${found.length === 1 ? "signal" : "signals"} in ${span}.`, stories: found } : { state: "clear", reason: `No matching signals in ${span}.`, stories: [] };
  }
  if (rule.kind === "price") {
    const p = r.prices, v = p?.[rule.asset];
    if (!p) return unknown("Prices have not loaded yet.");
    if (now - p.at > PRICE_LIMIT) return unknown(`Live prices are not available. ${last(p.at)}`);
    if (v == null || !(v > 0)) return unknown(`No live ${rule.asset} price in the latest reading.`);
    const hit = rule.side === "above" ? v > rule.value : v < rule.value;
    return { state: hit ? "triggered" : "clear", reason: `${rule.asset} is at ${amount(rule.asset, v)}, ${hit ? "" : "not "}${rule.side} ${amount(rule.asset, rule.value)}.`, stories: [] };
  }
  const l = r.ledger;
  if (!l) return unknown("The network has not answered yet.");
  if (now - l.at > LEDGER_LIMIT) return unknown(`The network data source is not answering, so the ledger's age is not known. ${last(l.at)}`);
  // Age is measured when the source was read: a slow source must not look like a stopped ledger.
  const hit = l.at - l.update > rule.minutes * 60_000;
  return { state: hit ? "triggered" : "clear", reason: `The latest ledger update was ${ago(new Date(l.update).toISOString(), l.at)} when checked.`, stories: [] };
}

export type Memory = Record<string, { state: "triggered" | "clear"; ids: string[] }>;
/** Whether an outcome is news: it just turned on, or it matched stories not seen before. A rule's first check never is. */
export function isNews(before: Memory[string] | undefined, o: Outcome): boolean {
  if (!before || o.state !== "triggered") return false;
  return before.state !== "triggered" || o.stories.some((s) => !before.ids.includes(s.id));
}
export function remember(memory: Memory, id: string, o: Outcome): Memory {
  if (o.state === "unknown") return memory;
  return { ...memory, [id]: { state: o.state, ids: o.stories.map((s) => s.id).slice(0, 100) } };
}
