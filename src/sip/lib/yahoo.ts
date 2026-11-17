// @ts-nocheck — imported CIP code, kept close to the source project.
// Thin client for our market-data edge functions (now backed by Twelve Data).
// Kept the file/type names "Yahoo*" to avoid touching every consumer; the
// shape is identical so components don't change.
import { supabase } from "@/sip/sb";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string;
const ANON_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string;

export interface YahooQuote {
  symbol: string;
  shortName?: string;
  longName?: string;
  regularMarketPrice?: number;
  regularMarketChange?: number;
  regularMarketChangePercent?: number;
  regularMarketPreviousClose?: number;
  regularMarketOpen?: number;
  regularMarketDayHigh?: number;
  regularMarketDayLow?: number;
  regularMarketVolume?: number;
  marketCap?: number;
  currency?: string;
  fullExchangeName?: string;
  marketState?: string;
  regularMarketTime?: number;
  fiftyTwoWeekHigh?: number;
  fiftyTwoWeekLow?: number;
  trailingPE?: number;
  averageDailyVolume3Month?: number;
}

export interface YahooCandle {
  t: number;
  o: number | null;
  h: number | null;
  l: number | null;
  c: number | null;
  v: number | null;
}

export interface YahooChart {
  symbol: string;
  currency: string | null;
  exchangeName: string | null;
  regularMarketPrice: number | null;
  previousClose: number | null;
  candles: YahooCandle[];
  ts: number;
}

const fnUrl = (name: string) => `${SUPABASE_URL}/functions/v1/${name}`;

const baseHeaders = {
  Authorization: `Bearer ${ANON_KEY}`,
  apikey: ANON_KEY,
};

export async function fetchQuotes(ySymbols: string[]): Promise<YahooQuote[]> {
  if (ySymbols.length === 0) return [];
  const url = `${fnUrl("td-quotes")}?symbols=${encodeURIComponent(ySymbols.join(","))}`;
  const res = await fetch(url, { headers: baseHeaders });
  if (!res.ok) throw new Error(`quotes ${res.status}`);
  const json = await res.json();
  return (json.quotes ?? []) as YahooQuote[];
}

export async function fetchChart(
  ySymbol: string,
  range: string,
  interval: string,
): Promise<YahooChart> {
  const url = `${fnUrl("td-chart")}?symbol=${encodeURIComponent(ySymbol)}&range=${range}&interval=${interval}`;
  const empty: YahooChart = {
    symbol: ySymbol,
    currency: null,
    exchangeName: null,
    regularMarketPrice: null,
    previousClose: null,
    candles: [],
    ts: Date.now(),
  };
  try {
    const res = await fetch(url, { headers: baseHeaders });
    if (!res.ok) return empty;
    return (await res.json()) as YahooChart;
  } catch {
    return empty;
  }
}

// Avoid an "unused import" warning if supabase isn't referenced.
export const _supabase = supabase;
