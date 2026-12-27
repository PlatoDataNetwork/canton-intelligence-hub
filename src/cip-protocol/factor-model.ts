/**
 * Complete Factor model for the Sensitivity section: how Canton Coin and an equal-weight basket of
 * archived ecosystem tokens moved with Bitcoin (measured through CBTC) and Chainlink.
 *
 * Pure maths over the archived price file - nothing here is typed in. Daily log returns come only
 * from two exact 00:00 UTC prices one calendar day apart: a gap is never bridged and a missing
 * price is never filled. Ordinary least squares with an intercept; standard errors are
 * Newey-West (HAC, Bartlett kernel) scaled by n/(n-k), with normal-distribution p values.
 */
export type PricePoint = readonly [number, number];
export type PriceHistory = { generated?: string; prices: Record<string, readonly PricePoint[]> };

export const DAY_MS = 86_400_000;
export const BTC_ID = "bitsafe-bridged-wrapped-bitcoin-canton";
export const LINK_ID = "chainlink";
export const CC_ID = "canton-network";
export const STABLECOIN_IDS: readonly string[] = ["xreserve-bridged-usdc-canton", "usd1-wlfi"];
export const MIN_OBSERVATIONS = 60;
export const HAC_LAGS = 5;
const Z95 = 1.959963984540054;

export type Verdict = "Clear" | "Weak" | "Not distinguishable from zero";
export type FactorKey = "const" | "btc" | "link";
export type Term = { key: FactorKey; coef: number; se: number; t: number; p: number; lo: number; hi: number; verdict: Verdict };
export type Fit = {
  n: number; k: number; from: string; to: string; terms: Term[];
  r2: number; adjR2: number; vif: Partial<Record<FactorKey, number>>;
  dates: string[]; actual: number[]; fitted: number[];
};
export type DependentKey = "cc" | "basket";
export type DependentModel = { key: DependentKey; twoFactor: Fit | null; btcOnly: Fit | null };
export type FactorModel = {
  /** Last 00:00 UTC day in the archive that the model can use (after the optional end date). */
  archiveEnd: string | null;
  cc: DependentModel;
  basket: DependentModel;
  /** Tokens averaged into the basket, and those left out for incomplete history. */
  basketIds: string[];
  basketDropped: string[];
  /** 50% Canton Coin + 50% basket coefficients; arithmetic, not estimated from index history. */
  implied: { btc: number; link: number } | null;
};

const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** Exact 00:00 UTC, positive, finite prices by timestamp. The partial last day never qualifies. */
export function midnightPrices(series: readonly PricePoint[] | undefined, endMs = Infinity): Map<number, number> {
  const out = new Map<number, number>();
  for (const point of series ?? []) {
    const ms = point[0];
    const price = point[1];
    if (!Number.isFinite(ms) || !Number.isFinite(price) || price <= 0) continue;
    if (ms % DAY_MS !== 0 || ms > endMs) continue;
    out.set(ms, price);
  }
  return out;
}

/** Log return keyed by the later day; only when the previous calendar day is also present. */
export function dailyLogReturns(series: readonly PricePoint[] | undefined, endMs = Infinity): Map<number, number> {
  const prices = midnightPrices(series, endMs);
  const out = new Map<number, number>();
  for (const [ms, price] of prices) {
    const prev = prices.get(ms - DAY_MS);
    if (prev !== undefined) out.set(ms, Math.log(price / prev));
  }
  return out;
}

/** Gauss-Jordan inverse with partial pivoting; null when the matrix is singular. */
export function invert(m: readonly (readonly number[])[]): number[][] | null {
  const n = m.length;
  const a = m.map((row, i) => [...row, ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))]);
  const scale = Math.max(...m.flat().map(Math.abs), 0);
  if (!(scale > 0)) return null;
  for (let c = 0; c < n; c++) {
    let pivot = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(a[r]?.[c] ?? 0) > Math.abs(a[pivot]?.[c] ?? 0)) pivot = r;
    const pr = a[pivot];
    const cr = a[c];
    if (!pr || !cr) return null;
    a[c] = pr; a[pivot] = cr;
    const row = a[c] ?? [];
    const d = row[c] ?? 0;
    if (!Number.isFinite(d) || Math.abs(d) < 1e-12 * scale) return null;
    for (let j = 0; j < 2 * n; j++) row[j] = (row[j] ?? 0) / d;
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const other = a[r] ?? [];
      const f = other[c] ?? 0;
      if (f === 0) continue;
      for (let j = 0; j < 2 * n; j++) other[j] = (other[j] ?? 0) - f * (row[j] ?? 0);
    }
  }
  return a.map((row) => row.slice(n));
}

const erf = (x: number) => {
  const s = x < 0 ? -1 : 1;
  const z = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * z);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t) * Math.exp(-z * z);
  return s * y;
};
/** Two-sided normal p value. */
export const pValue = (t: number) => Math.max(0, 1 - erf(Math.abs(t) / Math.SQRT2));
export const verdictFor = (p: number): Verdict => (p < 0.05 ? "Clear" : p < 0.1 ? "Weak" : "Not distinguishable from zero");

type Raw = { beta: number[]; se: number[]; r2: number; adjR2: number; fitted: number[] };

/** OLS of y on the columns of x (an intercept is added first) with Newey-West standard errors. */
export function olsHac(y: readonly number[], x: readonly (readonly number[])[], lags = HAC_LAGS): Raw | null {
  const n = y.length;
  const k = x.length + 1;
  if (n < MIN_OBSERVATIONS || n <= k || x.some((col) => col.length !== n)) return null;
  const rows = y.map((_, i) => [1, ...x.map((col) => col[i] ?? NaN)]);
  if (rows.some((r) => r.some((v) => !Number.isFinite(v))) || y.some((v) => !Number.isFinite(v))) return null;
  const xtx = Array.from({ length: k }, () => Array.from({ length: k }, () => 0));
  const xty = Array.from({ length: k }, () => 0);
  rows.forEach((r, i) => {
    for (let a = 0; a < k; a++) {
      xty[a] = (xty[a] ?? 0) + (r[a] ?? 0) * (y[i] ?? 0);
      const xa = xtx[a] ?? [];
      for (let b = 0; b < k; b++) xa[b] = (xa[b] ?? 0) + (r[a] ?? 0) * (r[b] ?? 0);
    }
  });
  // Centre check: a factor that never moves is collinear with the intercept.
  for (const col of x) { const first = col[0]; if (col.every((v) => v === first)) return null; }
  const inv = invert(xtx);
  if (!inv) return null;
  const beta = inv.map((r) => r.reduce((s, v, j) => s + v * (xty[j] ?? 0), 0));
  const fitted = rows.map((r) => r.reduce((s, v, j) => s + v * (beta[j] ?? 0), 0));
  const resid = y.map((v, i) => v - (fitted[i] ?? 0));
  const mean = y.reduce((s, v) => s + v, 0) / n;
  const sst = y.reduce((s, v) => s + (v - mean) ** 2, 0);
  const sse = resid.reduce((s, v) => s + v * v, 0);
  if (!(sst > 0)) return null;
  const r2 = 1 - sse / sst;
  const adjR2 = 1 - (1 - r2) * (n - 1) / (n - k);
  // Newey-West "meat": lag-weighted sums of e_t e_(t-l) x_t x_(t-l)'.
  const meat = Array.from({ length: k }, () => Array.from({ length: k }, () => 0));
  const add = (i: number, j: number, w: number) => {
    const ri = rows[i] ?? [];
    const rj = rows[j] ?? [];
    const e = w * (resid[i] ?? 0) * (resid[j] ?? 0);
    for (let a = 0; a < k; a++) { const ma = meat[a] ?? []; for (let b = 0; b < k; b++) ma[b] = (ma[b] ?? 0) + e * (ri[a] ?? 0) * (rj[b] ?? 0); }
  };
  for (let i = 0; i < n; i++) add(i, i, 1);
  for (let l = 1; l <= Math.min(lags, n - 1); l++) {
    const w = 1 - l / (lags + 1);
    for (let i = l; i < n; i++) { add(i, i - l, w); add(i - l, i, w); }
  }
  const correction = n / (n - k);
  const se = Array.from({ length: k }, (_, a) => {
    let v = 0;
    for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) v += (inv[a]?.[i] ?? 0) * (meat[i]?.[j] ?? 0) * (inv[j]?.[a] ?? 0);
    return Math.sqrt(v * correction);
  });
  if (se.some((v) => !Number.isFinite(v) || v <= 0)) return null;
  return { beta, se, r2, adjR2, fitted };
}

/** Variance inflation factor of each column: 1 / (1 - R²) from regressing it on the others. */
export function vifs(x: readonly (readonly number[])[]): number[] {
  return x.map((col, i) => {
    const others = x.filter((_, j) => j !== i);
    if (!others.length) return NaN;
    const r = olsHac(col, others);
    return r && r.r2 < 1 ? 1 / (1 - r.r2) : NaN;
  });
}

function fit(days: readonly number[], y: ReadonlyMap<number, number>, factors: readonly { key: FactorKey; r: ReadonlyMap<number, number> }[]): Fit | null {
  const first = days[0];
  const last = days[days.length - 1];
  if (first === undefined || last === undefined) return null;
  const yv = days.map((d) => y.get(d) ?? NaN);
  const cols = factors.map((f) => days.map((d) => f.r.get(d) ?? NaN));
  const raw = olsHac(yv, cols);
  if (!raw) return null;
  const keys: FactorKey[] = ["const", ...factors.map((f) => f.key)];
  const terms = keys.map((key, i): Term => {
    const coef = raw.beta[i] ?? NaN;
    const se = raw.se[i] ?? NaN;
    const t = coef / se;
    const p = pValue(t);
    return { key, coef, se, t, p, lo: coef - Z95 * se, hi: coef + Z95 * se, verdict: verdictFor(p) };
  });
  const vif: Partial<Record<FactorKey, number>> = {};
  if (factors.length > 1) vifs(cols).forEach((v, i) => { const f = factors[i]; if (f && Number.isFinite(v)) vif[f.key] = v; });
  return { n: days.length, k: keys.length, from: iso(first), to: iso(last), terms, r2: raw.r2, adjR2: raw.adjR2, vif, dates: days.map(iso), actual: yv, fitted: raw.fitted };
}

/**
 * Builds both dependents from the archive. `end` (YYYY-MM-DD) ignores later prices, which lets a
 * test pin a fixed sample while the page always uses everything the file carries.
 */
export function buildFactorModel(history: PriceHistory | null | undefined, opts: { end?: string } = {}): FactorModel {
  const endMs = opts.end ? Date.parse(`${opts.end}T00:00:00Z`) : Infinity;
  const prices = history?.prices ?? {};
  const btc = dailyLogReturns(prices[BTC_ID], endMs);
  const link = dailyLogReturns(prices[LINK_ID], endMs);
  const cc = dailyLogReturns(prices[CC_ID], endMs);
  const factorDays = [...btc.keys()].filter((d) => link.has(d)).sort((a, b) => a - b);

  // Basket membership by rule: every other archived token with a return on every factor day.
  const excluded = new Set([BTC_ID, LINK_ID, CC_ID, ...STABLECOIN_IDS]);
  const basketIds: string[] = [];
  const basketDropped: string[] = [];
  const members: Map<number, number>[] = [];
  for (const id of Object.keys(prices)) {
    if (excluded.has(id)) continue;
    const r = dailyLogReturns(prices[id], endMs);
    if (factorDays.length > 0 && factorDays.every((d) => r.has(d))) { basketIds.push(id); members.push(r); }
    else basketDropped.push(id);
  }
  const basket = new Map<number, number>();
  if (members.length) for (const d of factorDays) basket.set(d, members.reduce((s, r) => s + (r.get(d) ?? 0), 0) / members.length);

  const model = (key: DependentKey, y: ReadonlyMap<number, number>): DependentModel => {
    const days = factorDays.filter((d) => y.has(d));
    return {
      key,
      twoFactor: fit(days, y, [{ key: "btc", r: btc }, { key: "link", r: link }]),
      btcOnly: fit(days, y, [{ key: "btc", r: btc }]),
    };
  };
  const ccModel = model("cc", cc);
  const basketModel = model("basket", basket);
  const coef = (f: Fit | null, key: FactorKey) => f?.terms.find((t) => t.key === key)?.coef;
  const pair = (key: FactorKey) => {
    const a = coef(ccModel.twoFactor, key);
    const b = coef(basketModel.twoFactor, key);
    return a === undefined || b === undefined ? null : 0.5 * a + 0.5 * b;
  };
  const ib = pair("btc");
  const il = pair("link");
  let lastDay = -Infinity;
  for (const series of Object.values(prices)) for (const ms of midnightPrices(series, endMs).keys()) if (ms > lastDay) lastDay = ms;
  return {
    archiveEnd: Number.isFinite(lastDay) ? iso(lastDay) : null,
    cc: ccModel, basket: basketModel, basketIds, basketDropped,
    implied: ib === null || il === null ? null : { btc: ib, link: il },
  };
}
