// @ts-nocheck
// Stock and Bitcoin quotes. Twelve Data is optional: with no TWELVEDATA_API_KEY (or while it is rate
// limited) Bitcoin comes from CoinGecko and everything else from Yahoo Finance, which needs no key.
import { isAllowedYSymbol } from "./allowed-symbols";
import { fetchCoinGecko } from "@/research/coingecko.server";
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const TD = "https://api.twelvedata.com/quote";
const YAHOO = "https://query1.finance.yahoo.com/v8/finance/chart";
const CACHE_TTL_MS = 60_000;
const TD_BACKOFF_MS = 15 * 60_000;

const YAHOO_SYMBOL_MAP: Record<string, string | null> = {
  "BTC/USD": "BTC-USD",
  "1MSTR:MIL": "1MSTR.MI",
  "MSTR:XETRA": null,
  "MSTR:BCBA": "MSTR.BA",
  "M2ST34:BVMF": "M2ST34.SA",
  "3SMI:LSE": "3SMI.L",
};

interface TDQuote {
  symbol?: string;
  name?: string;
  exchange?: string;
  currency?: string;
  close?: string;
  previous_close?: string;
  open?: string;
  high?: string;
  low?: string;
  volume?: string;
  change?: string;
  percent_change?: string;
  fifty_two_week?: { high?: string; low?: string };
  average_volume?: string;
  timestamp?: number;
  is_market_open?: boolean;
  code?: number;
  message?: string;
  status?: string;
}

interface YahooChartMeta {
  currency?: string;
  symbol?: string;
  exchangeName?: string;
  fullExchangeName?: string;
  instrumentType?: string;
  regularMarketTime?: number;
  regularMarketPrice?: number;
  chartPreviousClose?: number;
  previousClose?: number;
  regularMarketDayHigh?: number;
  regularMarketDayLow?: number;
  regularMarketVolume?: number;
  shortName?: string;
  longName?: string;
  fiftyTwoWeekHigh?: number;
  fiftyTwoWeekLow?: number;
}

const num = (s: string | number | undefined | null): number | undefined => {
  if (s == null) return undefined;
  const n = Number(s);
  return Number.isFinite(n) ? n : undefined;
};

const mapTdQuote = (requestedSymbol: string, q: TDQuote) => {
  const close = num(q.close);
  const prev = num(q.previous_close);
  const change = num(q.change) ?? (close != null && prev != null ? close - prev : undefined);
  const pct = num(q.percent_change) ?? (close != null && prev ? ((close - prev) / prev) * 100 : undefined);

  return {
    symbol: requestedSymbol,
    shortName: q.name,
    longName: q.name,
    regularMarketPrice: close,
    regularMarketChange: change,
    regularMarketChangePercent: pct,
    regularMarketPreviousClose: prev,
    regularMarketOpen: num(q.open),
    regularMarketDayHigh: num(q.high),
    regularMarketDayLow: num(q.low),
    regularMarketVolume: num(q.volume),
    averageDailyVolume3Month: num(q.average_volume),
    fiftyTwoWeekHigh: num(q.fifty_two_week?.high),
    fiftyTwoWeekLow: num(q.fifty_two_week?.low),
    currency: q.currency,
    fullExchangeName: q.exchange,
    marketState: q.is_market_open ? "REGULAR" : "CLOSED",
    regularMarketTime: q.timestamp,
  };
};

const mapYahooQuote = (requestedSymbol: string, meta: YahooChartMeta) => {
  const price = num(meta.regularMarketPrice);
  // Prefer `previousClose` (previous trading session close) — `chartPreviousClose`
  // is the close BEFORE the chart's range window (e.g. ~6 sessions ago for
  // range=5d) and would wildly overstate the trailing-24H % change.
  const prev = num(meta.previousClose ?? meta.chartPreviousClose);
  const change = price != null && prev != null ? price - prev : undefined;
  const changePct = price != null && prev ? ((price - prev) / prev) * 100 : undefined;

  return {
    symbol: requestedSymbol,
    shortName: meta.shortName,
    longName: meta.longName ?? meta.shortName,
    regularMarketPrice: price,
    regularMarketChange: change,
    regularMarketChangePercent: changePct,
    regularMarketPreviousClose: prev,
    regularMarketDayHigh: num(meta.regularMarketDayHigh),
    regularMarketDayLow: num(meta.regularMarketDayLow),
    regularMarketVolume: num(meta.regularMarketVolume),
    fiftyTwoWeekHigh: num(meta.fiftyTwoWeekHigh),
    fiftyTwoWeekLow: num(meta.fiftyTwoWeekLow),
    currency: meta.currency,
    fullExchangeName: meta.fullExchangeName ?? meta.exchangeName,
    marketState: "REGULAR",
    regularMarketTime: meta.regularMarketTime,
  };
};

/** Requested symbols CoinGecko can price, mapped to its coin id. */
const COINGECKO_IDS: Record<string, string> = { "BTC-USD": "bitcoin", "BTC/USD": "bitcoin" };

async function fetchCoinGeckoQuote(symbol: string): Promise<QuoteShape | null> {
  const id = COINGECKO_IDS[symbol];
  if (!id) return null;
  try {
    const res = await fetchCoinGecko(`/coins/markets?vs_currency=usd&ids=${id}&price_change_percentage=24h`, 8_000);
    if (!res.ok) return null;
    const c = ((await res.json()) as Array<Record<string, unknown>>)?.[0];
    const price = num(c?.current_price as number);
    if (!c || price == null) return null;
    const change = num(c.price_change_24h as number);
    return {
      symbol,
      shortName: c.name as string,
      longName: c.name as string,
      regularMarketPrice: price,
      regularMarketChange: change,
      regularMarketChangePercent: num(c.price_change_percentage_24h as number),
      regularMarketPreviousClose: change != null ? price - change : undefined,
      regularMarketOpen: undefined,
      regularMarketDayHigh: num(c.high_24h as number),
      regularMarketDayLow: num(c.low_24h as number),
      regularMarketVolume: num(c.total_volume as number),
      averageDailyVolume3Month: undefined,
      fiftyTwoWeekHigh: undefined,
      fiftyTwoWeekLow: undefined,
      currency: "USD",
      fullExchangeName: "CoinGecko",
      marketState: "REGULAR",
      regularMarketTime: c.last_updated ? Math.floor(Date.parse(c.last_updated as string) / 1000) : undefined,
    };
  } catch {
    return null;
  }
}

/** The keyless path: CoinGecko for crypto, then Yahoo Finance. */
async function fetchFallbackQuote(symbol: string): Promise<QuoteShape | null> {
  return (await fetchCoinGeckoQuote(symbol)) ?? (await fetchYahooQuote(symbol));
}

type QuoteShape = ReturnType<typeof mapTdQuote>;
type CachedQuote = { ts: number; quote: QuoteShape | null };
const cache = new Map<string, CachedQuote>();
let tdBackoffUntil = 0;

const toYahooSymbol = (symbol: string) => YAHOO_SYMBOL_MAP[symbol] ?? symbol;

async function fetchYahooQuote(symbol: string): Promise<QuoteShape | null> {
  const yahooSymbol = toYahooSymbol(symbol);
  if (!yahooSymbol) return null;

  const url = `${YAHOO}/${encodeURIComponent(yahooSymbol)}?range=1d&interval=1d&includePrePost=false`;
  const res = await fetch(url, {
    headers: {
      "User-Agent": "Mozilla/5.0",
      Accept: "application/json",
    },
  });
  if (!res.ok) return null;

  const data = await res.json();
  const result = data?.chart?.result?.[0];
  const meta = result?.meta as YahooChartMeta | undefined;
  if (!meta || meta.regularMarketPrice == null) return null;
  return mapYahooQuote(symbol, meta);
}

async function fetchOne(symbol: string, apiKey: string | undefined): Promise<QuoteShape | null> {
  const cached = cache.get(symbol);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) return cached.quote;

  if (!apiKey || Date.now() < tdBackoffUntil) {
    const quote = (await fetchFallbackQuote(symbol)) ?? cached?.quote ?? null;
    cache.set(symbol, { ts: Date.now(), quote });
    return quote;
  }

  try {
    const tdUrl = `${TD}?symbol=${encodeURIComponent(symbol)}&apikey=${apiKey}`;
    const res = await fetch(tdUrl);
    if (res.ok) {
      const data = (await res.json()) as TDQuote;
      if (!(data?.code && data.code !== 200) && data?.status !== "error") {
        const quote = mapTdQuote(symbol, data);
        cache.set(symbol, { ts: Date.now(), quote });
        return quote;
      }

      const msg = `${data?.message ?? ""}`.toLowerCase();
      if (data?.code === 429 || msg.includes("run out of api credits") || msg.includes("too many requests")) {
        tdBackoffUntil = Date.now() + TD_BACKOFF_MS;
      }
    } else if (res.status === 429 || res.status >= 500) {
      tdBackoffUntil = Date.now() + TD_BACKOFF_MS;
    }
  } catch {
    tdBackoffUntil = Date.now() + TD_BACKOFF_MS;
  }

  const fallbackQuote = await fetchFallbackQuote(symbol);
  const nextQuote = fallbackQuote ?? cached?.quote ?? null;
  cache.set(symbol, { ts: Date.now(), quote: nextQuote });
  return nextQuote;
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const apiKey = process.env["TWELVEDATA_API_KEY"] || undefined;

    const url = new URL(req.url);
    const raw = (url.searchParams.get("symbols") || "").trim();
    if (!raw) {
      return new Response(JSON.stringify({ error: "symbols query param required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const requestedSymbols = raw.split(",").map((s) => s.trim()).filter(Boolean);
    if (requestedSymbols.length === 0 || requestedSymbols.length > 50 || !requestedSymbols.every(isAllowedYSymbol)) {
      return new Response(JSON.stringify({ error: "between 1 and 50 supported symbols required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const settled = await Promise.allSettled(requestedSymbols.map((s) => fetchOne(s, apiKey)));
    const quotes = settled
      .map((r) => (r.status === "fulfilled" ? r.value : null))
      .filter((q): q is NonNullable<typeof q> => q != null);

    const unavailable = requestedSymbols.filter((symbol) => !quotes.some((q) => q.symbol === symbol));

    return new Response(JSON.stringify({ quotes, unavailable, ts: Date.now() }), {
      status: 200,
      headers: {
        ...corsHeaders,
        "Content-Type": "application/json",
        "Cache-Control": "public, max-age=30",
      },
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "unknown";
    return new Response(JSON.stringify({ error: msg }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
};
export default handler;
