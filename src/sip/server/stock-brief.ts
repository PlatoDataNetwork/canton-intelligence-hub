/* Serves the two stock research tools. A run costs a paid web search, so only the stocks the app shows are accepted,
   one result is reused for a day, and simultaneous visitors share a single run. */
import type { WebResearch } from "@/lib/server/ai-gateway";
import { analystSymbolFor } from "./allowed-symbols";

export type StockSymbol = NonNullable<ReturnType<typeof analystSymbolFor>>;
export type StockBrief = { quote: unknown; sources: string[]; fetchedAt: string } & Record<string, unknown>;

const FRESH_MS = 24 * 60 * 60_000;
const EDGE_CACHE = "public, max-age=300, s-maxage=43200, stale-while-revalidate=86400";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (body: unknown, status = 200, cache = "no-store") =>
  Response.json(body, { status, headers: { ...cors, "Cache-Control": cache } });
const isFresh = (b: StockBrief) => Date.now() - Date.parse(b.fetchedAt) < FRESH_MS;

export const citationList = (r: WebResearch) => r.citations.map((u, i) => `[${i + 1}] ${u}`).join("\n") || "(none)";

export function stockBriefHandler(table: string, field: string, generate: (s: StockSymbol, aiKey: string) => Promise<StockBrief>) {
  const kept = new Map<string, StockBrief>();
  const running = new Map<string, Promise<StockBrief>>();

  async function stored(ticker: string): Promise<StockBrief | null> {
    const url = process.env["SUPABASE_URL"];
    const key = process.env["SUPABASE_SERVICE_ROLE_KEY"];
    if (!url || !key) return null;
    try {
      const r = await fetch(`${url}/rest/v1/${table}?ticker=eq.${encodeURIComponent(ticker)}&select=${field},quote,sources,fetched_at`,
        { headers: { apikey: key, Authorization: `Bearer ${key}` } });
      const row = r.ok ? ((await r.json()) as Record<string, unknown>[])[0] : undefined;
      if (!row?.[field]) return null;
      return { [field]: row[field], quote: row["quote"] ?? null, sources: Array.isArray(row["sources"]) ? row["sources"] : [], fetchedAt: String(row["fetched_at"]) };
    } catch { return null; }
  }

  async function store(s: StockSymbol, b: StockBrief): Promise<void> {
    const url = process.env["SUPABASE_URL"];
    const key = process.env["SUPABASE_SERVICE_ROLE_KEY"];
    if (!url || !key) return;
    try {
      await fetch(`${url}/rest/v1/${table}?on_conflict=ticker`, {
        method: "POST",
        headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify({ ticker: s.ticker, name: s.name, exchange: s.exchange, [field]: b[field], quote: b.quote, sources: b.sources, fetched_at: b.fetchedAt, updated_at: new Date().toISOString() }),
      });
    } catch { /* the result is still returned and kept in memory */ }
  }

  return async (req: Request): Promise<Response> => {
    if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
    let ticker: unknown;
    if (req.method === "GET") {
      const query = [...new URL(req.url).searchParams];
      // Nothing but the ticker: an extra parameter would make the edge treat it as a new page and pay for a new run.
      if (query.length !== 1 || query[0]![0] !== "ticker") return json({ error: "ticker is the only accepted parameter" }, 400);
      ticker = query[0]![1];
    } else {
      ticker = ((await req.json().catch(() => null)) as { ticker?: unknown } | null)?.ticker;
    }
    // The server's own symbol details are used; caller-supplied names and quote symbols are never trusted.
    const symbol = typeof ticker === "string" ? analystSymbolFor(ticker.trim()) : undefined;
    if (!symbol) return json({ error: "unsupported ticker" }, 400);

    const last = kept.get(symbol.ticker) ?? (await stored(symbol.ticker));
    if (last && isFresh(last)) {
      kept.set(symbol.ticker, last);
      return json({ ...last, cached: true }, 200, EDGE_CACHE);
    }
    const aiKey = (await import("@/lib/server/ai-gateway")).aiGateway()?.apiKey;
    if (!aiKey) return json({ error: "Research is not available right now." }, 503);

    let run = running.get(symbol.ticker);
    if (!run) {
      run = generate(symbol, aiKey).then(async (b) => { kept.set(symbol.ticker, b); await store(symbol, b); return b; })
        .finally(() => running.delete(symbol.ticker));
      running.set(symbol.ticker, run);
    }
    try {
      return json({ ...(await run), cached: false }, 200, EDGE_CACHE);
    } catch (e) {
      console.error(`stock research failed (${table}, ${symbol.ticker}):`, e instanceof Error ? e.message : e);
      if (last) return json({ ...last, cached: true, stale: true });
      return json({ error: "Research could not be prepared right now. Please try again shortly." }, 502);
    }
  };
}
