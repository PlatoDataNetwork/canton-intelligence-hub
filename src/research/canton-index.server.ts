import { createClient } from "@supabase/supabase-js";
import { fetchCoinGecko } from "./coingecko.server";
import { buildProtocol, eligibility, RULES, type Market, type Snapshot } from "./cip-math";
export { RULES } from "./cip-math";

import { CANDIDATES } from "./cip-basket";
import { fallbackEvents, refreshEvents, type Observation } from "./market-monitor";
import { recordMarketMetrics } from "./market-monitor.server";
import referenceHistory from '../../public/canton/data/canton-index-history.json';
export { CANDIDATES } from "./cip-basket";


export function publicClient() {
  const url = process.env["SUPABASE_URL"] || import.meta.env["VITE_SUPABASE_URL"], key = process.env["SUPABASE_PUBLISHABLE_KEY"] || import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("Market archive is unavailable");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: (input, init) => {
    const headers = new Headers(init?.headers);
    if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
    headers.set("apikey", key); return fetch(input, { ...init, headers });
  } } });
}
export async function fetchMarkets(timeoutMs = 15_000): Promise<Market[]> {
  const response = await fetchCoinGecko(`/coins/markets?vs_currency=usd&ids=${CANDIDATES.map(c => c.id).join(",")}&price_change_percentage=24h`, timeoutMs);
  if (!response.ok) throw new Error(`Public market provider unavailable (${response.status})`);
  const rows = await response.json() as Market[];
  if (!Array.isArray(rows) || !rows.some(m => m.id === "canton-network")) throw new Error("Incomplete market response");
  return rows;
}
async function fetchPerpsOI(): Promise<Record<string, number>> {
  try {
    const ids = new Set(CANDIDATES.map(c => c.id));
    const r = await fetchCoinGecko(`/derivatives?coin_ids=${[...ids].join(",")}&include_market_cap=true`);
    if (!r.ok) return {};
    const rows = await r.json() as { coin_id?: string | null; contract_type?: string; open_interest?: number | null }[];
    const out: Record<string, number> = {};
    for (const t of Array.isArray(rows) ? rows : []) if (t.coin_id && ids.has(t.coin_id) && t.contract_type === "perpetual" && typeof t.open_interest === "number") out[t.coin_id] = (out[t.coin_id] ?? 0) + t.open_interest;
    return out;
  } catch { return {}; }
}
/* Cache only settled values across requests. A refresh must finish in its
 * originating request; Worker isolates cannot share pending I/O promises. */
let memo: { at: number; value: Awaited<ReturnType<typeof buildIndex>>["value"]; observation: Observation } | null = null;
const FRESH_MS = 10_000, STALE_MS = 300_000;
export async function cantonIndex(origin: string, fresh = false) {
  const age = memo ? Date.now() - memo.at : Infinity;
  if (memo && age < FRESH_MS) {
    await recordMarketMetrics(fallbackEvents(memo.observation.source, memo.value.generated));
    return memo.value;
  }
  const fallback = memo;
  const started = Date.now();
  try {
    const { value, observation } = await buildIndex(origin);
    memo = { at: Date.now(), value, observation };
    await recordMarketMetrics(refreshEvents(observation, Date.now() - started));
    return value;
  } catch (error) {
    // Do not relabel an older observation as fresh or extend its expiry.
    const retained = !fresh && fallback && Date.now() - fallback.at < STALE_MS;
    await recordMarketMetrics([...refreshEvents(null, Date.now() - started), ...(retained ? fallbackEvents("settled_cache", fallback.value.generated) : [])]);
    if (retained) return fallback.value;
    throw error;
  }
}
/* Last successful live quotes in this isolate: a provider miss reuses these
 * (up to 6h old) instead of falling back to the previous daily close. */
let lastLive: { at: number; v: Market[] } | null = null;
async function buildIndex(origin: string) {
  const client = publicClient();
  // Archive read and live quotes are independent; fetch them together.
  const livePromise = fetchMarkets(2500).then(v => ({ v, e: false }), () => ({ v: [] as Market[], e: true }));
  const oiPromise = Promise.race([fetchPerpsOI(), new Promise<Record<string, number>>(resolve => setTimeout(() => resolve({}), 750))]);
  const { data: archived, error } = await client.from("cip_market_snapshots").select("day,captured_at,markets").order("day").limit(2000);
  if (error) throw new Error("Market archive could not be read");
  const { currentRun, RESET_DAY } = await import("./cip-math");
  const snapshots = currentRun((archived ?? []) as unknown as Snapshot[]);
  let live: Market[] = [], liveError = false;
  // Derivatives supplement the basket; never hold ready prices for this provider.
  let liveAt = Date.now();
  { const r = await livePromise; live = r.v; liveError = r.e || !r.v.length; }
  const providerFailed = liveError;
  let quoteSource: Observation["source"] = liveError ? "daily_archive" : "live";
  if (!liveError) lastLive = { at: liveAt, v: live };
  else if (lastLive && Date.now() - lastLive.at < 6 * 3600_000) { live = lastLive.v; liveAt = lastLive.at; liveError = false; quoteSource = "last_live"; }
  const oi = await oiPromise;
  if (!snapshots.length && !live.length) throw new Error("No market observations available");
  const today = new Date().toISOString().slice(0, 10);
  // Preview quotes are not durable closes and never masquerade as a daily rebalance.
  const basis = snapshots.length ? snapshots : [{ day: today, captured_at: new Date().toISOString(), markets: live }];
  const built = buildProtocol(basis, CANDIDATES);
  const last = built.series.at(-1);
  const quotes = live.length ? Object.fromEntries(live.map(m => [m.id, m])) : built.lastMarkets;
  const marked = Object.entries(built.units).every(([id]) => (quotes[id]?.current_price ?? 0) > 0);
  const currentLevel = marked && last ? Object.entries(built.units).reduce((sum, [id, q]) => sum + q * (quotes[id]?.current_price ?? 0), 0) : last?.v ?? null;
  const constituents = CANDIDATES.map(c => {
    const m = quotes[c.id];
    const target = built.weights[c.id] ?? 0;
    const inception = basis.find(s => s.day === built.series[0]?.d)?.markets.find(x => x.id === c.id)?.current_price;
    return { ...c, native: !!c.native, excluded: target ? null : eligibility(c, built.lastMarkets[c.id] ?? m) ?? "Not in latest daily basket", price: m?.current_price ?? null, change24h: m?.price_change_percentage_24h ?? null, changeSinceInception: inception && m ? (m.current_price / inception - 1) * 100 : null, marketCap: m?.market_cap ?? null, volume: m?.total_volume ?? null, fdv: (m as any)?.fully_diluted_valuation ?? null, circulating: (m as any)?.circulating_supply ?? null, totalSupply: (m as any)?.total_supply ?? null, openInterest: oi[c.id] ?? null, target, units: built.units[c.id] ?? 0, weight: marked && currentLevel ? (built.units[c.id] ?? 0) * (m?.current_price ?? 0) / currentLevel : target };
  });
  const history = referenceHistory;
  const cc = (history.prices['canton-network'] ?? []).flatMap(point => { const [t, p] = point; return typeof t === 'number' && typeof p === 'number' ? [{ d: new Date(t).toISOString().slice(0,10), p }] : []; });
  if (quotes["canton-network"]) cc.push({ d: today, p: quotes["canton-network"].current_price });
  const value = { generated: liveError ? basis.at(-1)?.captured_at ?? new Date().toISOString() : new Date(liveAt).toISOString(), rules: RULES, ...built, lastMarkets: undefined, cc, constituents, currentLevel, liveError, provisional: !snapshots.length, restartedAt: basis[0] && basis[0].day >= RESET_DAY ? basis[0].captured_at : null, lastRebalance: last?.d ?? null, nextRebalance: new Date(Date.parse(today + "T00:00:00Z") + 86400_000).toISOString(), archivedDays: snapshots.length, token: { issued: false, reserveVerified: false, nav: null } };
  return { value, observation: { providerFailed, source: quoteSource, generated: value.generated } };
}
