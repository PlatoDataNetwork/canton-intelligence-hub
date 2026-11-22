// @ts-nocheck
import { isAllowedYSymbol } from "./allowed-symbols";
// Proxy market-data candles with Twelve Data first and Yahoo fallback.
// GET /td-chart?symbol=MSTR&range=1mo&interval=1d
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const TD = "https://api.twelvedata.com/time_series";
const YAHOO = "https://query1.finance.yahoo.com/v8/finance/chart";
const TD_BACKOFF_MS = 15 * 60_000;

const VALID_RANGES: Record<string, { interval: string; outputsize: number }> = {
  // Rolling-window mode: pull ~30h of 5-min bars so we can trim to exactly now-24h.
  "24h": { interval: "5min", outputsize: 360 },
  "1d": { interval: "5min", outputsize: 78 },
  "5d": { interval: "30min", outputsize: 130 },
  "1mo": { interval: "1day", outputsize: 30 },
  "3mo": { interval: "1day", outputsize: 90 },
  "6mo": { interval: "1day", outputsize: 180 },
  "1y": { interval: "1day", outputsize: 260 },
  "2y": { interval: "1week", outputsize: 110 },
  "5y": { interval: "1week", outputsize: 260 },
};

// For 24h rolling mode, request a wider Yahoo window then trim — Yahoo's
// "1d" range only returns the current UTC day for crypto / current session
// for stocks, neither of which is a true 24-hour window.
const YAHOO_RANGE_OVERRIDE: Record<string, string> = {
  "24h": "5d",
};

const ROLLING_24H_MS = 24 * 60 * 60 * 1000;

const INTERVAL_OVERRIDE: Record<string, string> = {
  "1m": "1min",
  "5m": "5min",
  "15m": "15min",
  "30m": "30min",
  "60m": "1h",
  "1h": "1h",
  "1d": "1day",
  "1wk": "1week",
  "1mo": "1month",
};

const YAHOO_SYMBOL_MAP: Record<string, string | null> = {
  "BTC/USD": "BTC-USD",
  "ETH/USD": "ETH-USD",
  "SOL/USD": "SOL-USD",
  "BNB/USD": "BNB-USD",
  "XRP/USD": "XRP-USD",
  "DOGE/USD": "DOGE-USD",
  "1MSTR:MIL": "1MSTR.MI",
  "MSTR:XETRA": null,
  "MSTR:BCBA": "MSTR.BA",
  "M2ST34:BVMF": "M2ST34.SA",
  "3SMI:LSE": "3SMI.L",
};

const YAHOO_INTERVAL_MAP: Record<string, string> = {
  "1min": "1m",
  "5min": "5m",
  "15min": "15m",
  "30min": "30m",
  "1h": "1h",
  "1day": "1d",
  "1week": "1wk",
  "1month": "1mo",
};

interface TDBar {
  datetime: string;
  open: string;
  high: string;
  low: string;
  close: string;
  volume?: string;
}

interface YahooQuoteBlock {
  open?: Array<number | null>;
  high?: Array<number | null>;
  low?: Array<number | null>;
  close?: Array<number | null>;
  volume?: Array<number | null>;
}

let tdBackoffUntil = 0;

const toYahooSymbol = (symbol: string) => YAHOO_SYMBOL_MAP[symbol] ?? symbol;

const emptyFallback = (symbol: string, reason: string, status = 200) =>
  new Response(
    JSON.stringify({
      symbol,
      currency: null,
      exchangeName: null,
      regularMarketPrice: null,
      previousClose: null,
      candles: [],
      ts: Date.now(),
      fallback: true,
      reason,
    }),
    {
      status,
      headers: {
        ...corsHeaders,
        "Content-Type": "application/json",
        "Cache-Control": "public, max-age=60",
      },
    },
  );

type Candle = { t: number; o: number | null; h: number | null; l: number | null; c: number | null; v: number | null };

// Trim candles to a rolling [now - 24h, now] window and return the close that
// sits at-or-immediately-before the cutoff as previousClose (true 24h change).
function trimTo24h(candles: Candle[]): { candles: Candle[]; previousClose: number | null } {
  if (candles.length === 0) return { candles, previousClose: null };
  const cutoff = Date.now() - ROLLING_24H_MS;
  let baseline: number | null = null;
  for (const c of candles) {
    if (c.t <= cutoff && c.c != null) baseline = c.c;
    else if (c.t > cutoff) break;
  }
  const trimmed = candles.filter((c) => c.t >= cutoff);
  if (baseline == null && trimmed.length > 0) baseline = trimmed[0].c;
  return { candles: trimmed, previousClose: baseline };
}

async function fetchYahooChart(symbol: string, range: string, interval: string) {
  const yahooSymbol = toYahooSymbol(symbol);
  if (!yahooSymbol) return null;

  const yahooRange = YAHOO_RANGE_OVERRIDE[range] ?? range;
  const yahooInterval = YAHOO_INTERVAL_MAP[interval] ?? "1d";
  const url = `${YAHOO}/${encodeURIComponent(yahooSymbol)}?range=${encodeURIComponent(yahooRange)}&interval=${encodeURIComponent(yahooInterval)}&includePrePost=false`;
  const res = await fetch(url, {
    headers: {
      "User-Agent": "Mozilla/5.0",
      Accept: "application/json",
    },
  });
  if (!res.ok) return null;

  const data = await res.json();
  const result = data?.chart?.result?.[0];
  const meta = result?.meta;
  const timestamps = result?.timestamp ?? [];
  const quote = (result?.indicators?.quote?.[0] ?? {}) as YahooQuoteBlock;
  if (!meta || !Array.isArray(timestamps) || timestamps.length === 0) return null;

  let candles: Candle[] = timestamps
    .map((ts: number, idx: number) => ({
      t: ts * 1000,
      o: quote.open?.[idx] ?? null,
      h: quote.high?.[idx] ?? null,
      l: quote.low?.[idx] ?? null,
      c: quote.close?.[idx] ?? null,
      v: quote.volume?.[idx] ?? null,
    }))
    .filter((c: Candle) => c.c != null && Number.isFinite(c.t));

  let previousClose: number | null =
    meta.chartPreviousClose ?? meta.previousClose ?? candles[0]?.c ?? null;

  if (range === "24h") {
    const trimmed = trimTo24h(candles);
    candles = trimmed.candles;
    previousClose = trimmed.previousClose;
  }

  return {
    symbol,
    currency: meta.currency ?? null,
    exchangeName: meta.fullExchangeName ?? meta.exchangeName ?? null,
    regularMarketPrice: meta.regularMarketPrice ?? candles[candles.length - 1]?.c ?? null,
    previousClose,
    candles,
    ts: Date.now(),
    fallback: true,
    reason: "yahoo_fallback",
    provider: "yahoo",
  };
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const apiKey = process.env["TWELVEDATA_API_KEY"];
    if (!apiKey) {
      return new Response(JSON.stringify({ error: "TWELVEDATA_API_KEY not configured" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const url = new URL(req.url);
    const symbol = (url.searchParams.get("symbol") || "").trim();
    const rawRange = (url.searchParams.get("range") || "1mo").trim();
    const range = VALID_RANGES[rawRange] ? rawRange : "1mo";
    const reqInterval = (url.searchParams.get("interval") || "").trim();

    if (!symbol || !isAllowedYSymbol(symbol)) {
      return new Response(JSON.stringify({ error: "unsupported symbol" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const cfg = VALID_RANGES[range] ?? VALID_RANGES["1mo"];
    const interval = INTERVAL_OVERRIDE[reqInterval] ?? cfg.interval;
    const outputsize = cfg.outputsize;

    if (Date.now() < tdBackoffUntil) {
      const yahoo = await fetchYahooChart(symbol, range, interval);
      return yahoo
        ? new Response(JSON.stringify(yahoo), {
            status: 200,
            headers: {
              ...corsHeaders,
              "Content-Type": "application/json",
              "Cache-Control": "public, max-age=60",
            },
          })
        : emptyFallback(symbol, "twelvedata_backoff");
    }

    const tdUrl =
      `${TD}?symbol=${encodeURIComponent(symbol)}` +
      `&interval=${encodeURIComponent(interval)}` +
      `&outputsize=${outputsize}` +
      `&order=ASC&format=JSON&apikey=${apiKey}`;

    try {
      const res = await fetch(tdUrl);
      if (res.ok) {
        const data = await res.json();
        if (!(data?.status === "error" || data?.code)) {
          const bars: TDBar[] = data?.values ?? [];
          const meta = data?.meta ?? {};
          const candles = bars
            .map((b) => {
              const iso = b.datetime.includes(" ") ? b.datetime.replace(" ", "T") + "Z" : b.datetime;
              const t = new Date(iso).getTime();
              const c = Number(b.close);
              return {
                t,
                o: Number(b.open) || null,
                h: Number(b.high) || null,
                l: Number(b.low) || null,
                c: Number.isFinite(c) ? c : null,
                v: b.volume != null ? Number(b.volume) || null : null,
              };
            })
            .filter((c) => c.c != null && Number.isFinite(c.t));

          let outCandles = candles;
          let previousClose: number | null = candles.length ? candles[0].c : null;
          if (range === "24h") {
            const trimmed = trimTo24h(candles);
            outCandles = trimmed.candles;
            previousClose = trimmed.previousClose;
          }
          const lastClose = outCandles.length ? outCandles[outCandles.length - 1].c : null;

          return new Response(
            JSON.stringify({
              symbol: meta.symbol ?? symbol,
              currency: meta.currency ?? null,
              exchangeName: meta.exchange ?? null,
              regularMarketPrice: lastClose,
              previousClose,
              candles: outCandles,
              ts: Date.now(),
              provider: "twelvedata",
            }),
            {
              status: 200,
              headers: {
                ...corsHeaders,
                "Content-Type": "application/json",
                "Cache-Control": "public, max-age=15",
              },
            },
          );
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

    const yahoo = await fetchYahooChart(symbol, range, interval);
    if (yahoo) {
      return new Response(JSON.stringify(yahoo), {
        status: 200,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
          "Cache-Control": "public, max-age=60",
        },
      });
    }

    return emptyFallback(symbol, "no_provider_available");
  } catch (e) {
    const msg = e instanceof Error ? e.message : "unknown";
    return emptyFallback("unknown", msg);
  }
};
export default handler;
