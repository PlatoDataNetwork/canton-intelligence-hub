// @ts-nocheck — imported CIP code, kept close to the source project.
// Shared CIPX Index pricing & sentiment model.
// Used by /cipx-index (explanation + price) and /oracle Oracle (dashboard).
// Single source of truth so both surfaces always show identical values.
import { ANALYST_SYMBOLS } from "@/sip/lib/analystSymbols";
import type { YahooQuote } from "@/sip/lib/yahoo";

/** Equal-weight basket of the 6 core CIP constituents (~16.67% each). */
const SIP_WEIGHT = 1 / 6;
export const SIP_INDEX_WEIGHTS: Record<string, number> = {
  MSTR: SIP_WEIGHT,
  STRC: SIP_WEIGHT,
  STRD: SIP_WEIGHT,
  STRK: SIP_WEIGHT,
  STRF: SIP_WEIGHT,
  BTC: SIP_WEIGHT,
};

/** The constituents that drive the index, in display order. */
export const SIP_INDEX_TICKERS = Object.keys(SIP_INDEX_WEIGHTS);

/** Notional starting print for the index. */
export const SIP_INDEX_BASE = 1000;

/** Inception date — index = 1000 at the close of this day. ISO for data; use SIP_INDEX_INCEPTION_LABEL for display. */
export const SIP_INDEX_INCEPTION = "2026-05-01";
/** Display-friendly inception date. Format: MM-DD-YYYY (consistent across UI). */
export const SIP_INDEX_INCEPTION_LABEL = "05-01-2026";
export const SIP_INDEX_INCEPTION_TS = Date.UTC(2026, 4, 1); // May 1, 2026 UTC

/**
 * Canonical May 1, 2026 inception baselines — single source of truth.
 * These are the actual May 1, 2026 closes; index = 1000 anchored to them.
 */
export const SIP_INDEX_INCEPTION_BASELINE: Record<string, number> = {
  MSTR: 177.17,
  STRC: 99.86,
  STRD: 77.19,
  STRK: 79.69,
  STRF: 101.0,
  BTC: 78331.2,
};

/**
 * $CIP Token Price (USD) = CIPX Index Value / SIP_PEG_RATIO.
 * Single source of truth — import this everywhere instead of redeclaring.
 */
export const SIP_PEG_RATIO = 10_000;

export interface SipIndexContribution {
  ticker: string;
  name: string;
  weight: number;
  price: number | null;
  changePct: number;
  contribution: number; // %-weighted contribution to the index move
}

export interface SipIndexSnapshot {
  value: number;
  change: number;
  changePct: number;
  contributions: SipIndexContribution[];
}

/**
 * @deprecated Use `computeSipIndexFromInception` for the canonical
 * dollar-weighted value anchored to the May 1, 2026 baseline. This helper
 * only reflects today's intraday move (always ~1000 ± 24h drift) and is
 * retained for back-compat — do not introduce new callers.
 */
export function computeSipIndex(quotes: YahooQuote[]): SipIndexSnapshot {
  const map = new Map(quotes.map((q) => [q.symbol, q]));
  const contributions: SipIndexContribution[] = [];
  let weightedReturn = 0;
  let totalWeight = 0;

  for (const sym of ANALYST_SYMBOLS) {
    const w = SIP_INDEX_WEIGHTS[sym.ticker];
    if (!w) continue;
    const q = map.get(sym.ySymbol);
    const pct = q?.regularMarketChangePercent ?? 0;
    const price = q?.regularMarketPrice ?? null;
    weightedReturn += (pct / 100) * w;
    totalWeight += w;
    contributions.push({
      ticker: sym.ticker,
      name: sym.name,
      weight: w,
      price,
      changePct: pct,
      contribution: pct * w,
    });
  }

  const norm = totalWeight > 0 ? weightedReturn / totalWeight : 0;
  const value = SIP_INDEX_BASE * (1 + norm);
  return {
    value,
    change: value - SIP_INDEX_BASE,
    changePct: norm * 100,
    contributions: contributions.sort(
      (a, b) => Math.abs(b.contribution) - Math.abs(a.contribution),
    ),
  };
}

/**
 * Saylor Index Protocol — canonical math (v1.1, May 1, 2026).
 *
 * The index is a DOLLAR-WEIGHTED basket of MSTR, STRC, STRD, STRK, STRF and
 * BTC. At inception (May 1, 2026) each leg is allocated an EQUAL DOLLAR
 * amount of the $1,000 notional. The implied unit count for each leg is
 * fixed thereafter — the basket is BUY-AND-HOLD and is NOT rebalanced.
 *
 *   units_i      = (1000 / 6) / price_i,base
 *   indexValue_t = Σ units_i · price_i,t
 *                = 1000 · (1/6) · Σ (price_i,t / price_i,base)
 *   indexValue_0 = 1000   (May 1, 2026)
 *
 * No proxy modeling, no alpha boost, no dividend accrual layered into the
 * print. Every constituent contributes its REAL price return from its real
 * price series.
 */

/**
 * DEPRECATED — modeling overlay only. Kept for the legacy "modeled alpha"
 * toggle on the historical chart and the Saylor Index Protocol Calculator.
 * The real (live) index does not use these.
 */
export const SIP_PREFERRED_SENSITIVITY = 0.3;
export const SIP_REBALANCE_ALPHA = 9;

/**
 * Canonical dollar-weighted index value from per-leg returns vs the May 1,
 * 2026 baseline. Returns the CIPX index value in points (base = 1000).
 *
 *   value = 1000 · (1/6) · Σ (1 + return_i)
 *         = 1000 · (1 + (1/6) · Σ return_i)
 *
 * On inception day, every return is 0 → value = 1000.00.
 */
export function sipIndexValueFromReturns(returns: {
  BTC?: number;
  MSTR?: number;
  STRC?: number;
  STRD?: number;
  STRK?: number;
  STRF?: number;
}): number {
  const tickers = ["MSTR", "STRC", "STRD", "STRK", "STRF", "BTC"] as const;
  const rs = tickers.map((t) => returns[t] ?? 0);
  const avg = rs.reduce((a, b) => a + b, 0) / rs.length;
  return SIP_INDEX_BASE * (1 + avg);
}

/**
 * DEPRECATED — illustrative overlay only. Layers an asymmetric "rebalance
 * harvest" alpha on top of the dollar-weighted value (+9% on positive raw
 * return, +3.15% on negative). Not used in the live print.
 */
export function sipIndexValueWithModeledAlpha(returns: {
  BTC?: number;
  MSTR?: number;
  STRC?: number;
  STRD?: number;
  STRK?: number;
  STRF?: number;
}): number {
  const raw = sipIndexValueFromReturns(returns) / SIP_INDEX_BASE - 1;
  const boost =
    (raw >= 0 ? SIP_REBALANCE_ALPHA : SIP_REBALANCE_ALPHA * 0.35) / 100;
  return SIP_INDEX_BASE * (1 + raw + boost);
}

// SIP_ANNUAL_YIELDS moved to `@/lib/sipYields` — it is display-only metadata
// and must not be coupled to the live pricing engine. Re-export kept for
// back-compat so existing imports from `@/lib/sipIndex` keep working.
export { SIP_ANNUAL_YIELDS } from "@/sip/lib/sipYields";

/**
 * Dollar-weighted (buy-and-hold equal-dollar) daily series from aligned
 * per-ticker daily closes.
 *
 *   value_t = 1000 · (1/6) · Σ (close_i,t / baseline_i)
 *
 * `closesByTicker` must contain arrays of equal length, ordered by date,
 * with the FIRST entry being the May 1, 2026 baseline close for that
 * ticker. Returns one index value per day; the first is exactly
 * `SIP_INDEX_BASE`. No rebalancing, no dividend accrual.
 */
export function computeDollarWeightedSeries(
  closesByTicker: Record<string, number[]>,
): number[] {
  const tickers = Object.keys(closesByTicker);
  if (!tickers.length) return [];
  const nDays = closesByTicker[tickers[0]].length;
  if (nDays === 0) return [];
  const baselines: Record<string, number> = {};
  for (const k of tickers) baselines[k] = closesByTicker[k][0];
  const out: number[] = [];
  for (let t = 0; t < nDays; t++) {
    let sum = 0;
    let n = 0;
    for (const k of tickers) {
      const base = baselines[k];
      const cur = closesByTicker[k][t];
      if (base != null && cur != null && base > 0) {
        sum += cur / base;
        n++;
      }
    }
    out.push(n > 0 ? (SIP_INDEX_BASE * sum) / n : SIP_INDEX_BASE);
  }
  return out;
}

/** @deprecated Alias for back-compat. Use `computeDollarWeightedSeries`. */
export const computeDailyRebalancedSeries = computeDollarWeightedSeries;

export function computeSipIndexFromInception(
  quotes: YahooQuote[],
  baseline: Record<string, number>,
): SipIndexSnapshot {
  const map = new Map(quotes.map((q) => [q.symbol, q]));
  const contributions: SipIndexContribution[] = [];
  let weighted24 = 0;
  let totalWeight = 0;

  // Per-ticker live price return vs the May 1, 2026 baseline. Dollar-weighted
  // (equal-dollar at inception, buy-and-hold) — pure price-based, no
  // dividend accrual layered into the index print.
  const ret: Record<string, number> = {};
  const retPrev: Record<string, number> = {};
  for (const sym of ANALYST_SYMBOLS) {
    const w = SIP_INDEX_WEIGHTS[sym.ticker];
    if (!w) continue;
    const q = map.get(sym.ySymbol);
    const price = q?.regularMarketPrice ?? null;
    const pct24 = q?.regularMarketChangePercent ?? 0;
    const base = baseline[sym.ticker];
    const priceRet =
      price != null && base && base > 0 ? price / base - 1 : 0;
    // Yesterday's implied close per ticker — used to derive the prior
    // index level so 24H change in points is computed consistently with
    // the displayed % (no aggregate back-solve).
    const prevPrice =
      price != null && 1 + pct24 / 100 !== 0 ? price / (1 + pct24 / 100) : price;
    const prevRet =
      prevPrice != null && base && base > 0 ? prevPrice / base - 1 : 0;
    ret[sym.ticker] = priceRet;
    retPrev[sym.ticker] = prevRet;
    weighted24 += (pct24 / 100) * w;
    totalWeight += w;
    contributions.push({
      ticker: sym.ticker,
      name: sym.name,
      weight: w,
      price,
      changePct: pct24,
      contribution: pct24 * w,
    });
  }


  const value = sipIndexValueFromReturns(ret);
  const prevValue = sipIndexValueFromReturns(retPrev);
  const norm24 = totalWeight > 0 ? weighted24 / totalWeight : 0;
  // Absolute 24H change in index points — computed from the per-ticker
  // yesterday close so it lines up with the displayed percentage.
  const change = value - prevValue;
  return {
    value,
    change,
    changePct: norm24 * 100,
    contributions: contributions.sort(
      (a, b) => Math.abs(b.contribution) - Math.abs(a.contribution),
    ),
  };
}

/**
 * Map index return (%) to a 0–100 sentiment score.
 * Saturates at ±20% so a since-inception swing maps cleanly to the gauge:
 *   −20% → 0, 0% → 50, +20% → 100.
 */
export function sipSentimentScore(changePct: number): number {
  const clamped = Math.max(-20, Math.min(20, changePct));
  return Math.round(((clamped + 20) / 40) * 100);
}

/**
 * Composite sentiment for a single CIP constituent.
 * Blends the inception-anchored return (60%) with the trailing 24h move (40%)
 * so the slider reacts to today's print but is anchored to the longer trend.
 * Both legs are clamped at ±20% before the blend, then mapped to 0–100.
 */
export function sipConstituentSentimentScore(
  inceptionPct: number,
  changePct24h: number,
): number {
  const blendedPct =
    Math.max(-20, Math.min(20, inceptionPct)) * 0.6 +
    Math.max(-20, Math.min(20, changePct24h)) * 0.4;
  return sipSentimentScore(blendedPct);
}

/**
 * Composite sentiment for the CIPX Index as a whole.
 * Blends the since-inception return (60%) with the trailing 24H move (40%)
 * — same weighting used per-constituent — so the main gauge stays in sync
 * with the "since May 1, 2026" label displayed alongside it. Without this
 * blend a −20% index level could still read "Neutral" on a flat day.
 */
export function sipIndexSentimentScore(snap: SipIndexSnapshot): number {
  const inceptionPct = sipInceptionReturnPct(snap);
  const blendedPct =
    Math.max(-20, Math.min(20, inceptionPct)) * 0.6 +
    Math.max(-20, Math.min(20, snap.changePct)) * 0.4;
  return sipSentimentScore(blendedPct);
}

/** Convenience: derive the since-inception return (%) from a snapshot. */
export function sipInceptionReturnPct(snap: SipIndexSnapshot): number {
  return (snap.value / SIP_INDEX_BASE - 1) * 100;
}

/** Per-constituent inception return % from live price + canonical baseline. */
export function sipTickerInceptionPct(
  ticker: string,
  price: number | null | undefined,
): number {
  const base = SIP_INDEX_INCEPTION_BASELINE[ticker];
  if (price == null || !base || base <= 0) return 0;
  return (price / base - 1) * 100;
}

export function sipSentimentLabel(score: number): {
  label: string;
  tone: "bull" | "bear" | "neutral";
} {
  if (score >= 70) return { label: "Strongly Bullish", tone: "bull" };
  if (score >= 55) return { label: "Bullish", tone: "bull" };
  if (score <= 30) return { label: "Strongly Bearish", tone: "bear" };
  if (score <= 45) return { label: "Bearish", tone: "bear" };
  return { label: "Neutral", tone: "neutral" };
}

/** Logistic probability model derived from index drift vs constituent dispersion. */
export function sipProbabilityModel(snap: SipIndexSnapshot) {
  const moves = snap.contributions.map((c) => c.changePct);
  const mean = moves.reduce((a, b) => a + b, 0) / Math.max(moves.length, 1);
  const variance =
    moves.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(moves.length, 1);
  const sigma = Math.sqrt(variance) || 1;
  const z = snap.changePct / sigma;
  const pUp = 1 / (1 + Math.exp(-z));
  return {
    pUp: Math.round(pUp * 100),
    pDown: Math.round((1 - pUp) * 100),
    pBreakout: Math.round(
      Math.min(100, Math.max(0, (Math.abs(snap.changePct) / 3) * 100)),
    ),
    sigma,
  };
}

/** ySymbols needed to fetch quotes for the index. */
export const SIP_INDEX_Y_SYMBOLS = ANALYST_SYMBOLS.filter(
  (s) => SIP_INDEX_WEIGHTS[s.ticker],
).map((s) => s.ySymbol);

/** TradingView symbols for the index constituents. */
export const SIP_INDEX_TV_SYMBOLS = ANALYST_SYMBOLS.filter(
  (s) => SIP_INDEX_WEIGHTS[s.ticker],
).map((s) => s.tvSymbol);
