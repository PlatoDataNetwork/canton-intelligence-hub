/** Pure technical-indicator math for constituent price pages. Null where the window is not yet full. */
export type Candle = { t: number; o: number; h: number; l: number; c: number };

export function sma(v: number[], n: number): (number | null)[] {
  let sum = 0;
  return v.map((x, i) => { sum += x; if (i >= n) sum -= v[i - n]!; return i >= n - 1 ? sum / n : null; });
}

export function ema(v: number[], n: number): (number | null)[] {
  const k = 2 / (n + 1); let prev: number | null = null;
  return v.map((x, i) => {
    if (i < n - 1) return null;
    if (prev == null) { prev = v.slice(0, n).reduce((a, b) => a + b, 0) / n; return prev; }
    prev = x * k + prev * (1 - k); return prev;
  });
}

export function bollinger(v: number[], n = 20, k = 2) {
  const mid = sma(v, n);
  return mid.map((m, i) => {
    if (m == null) return null;
    const w = v.slice(i - n + 1, i + 1); const sd = Math.sqrt(w.reduce((a, x) => a + (x - m) ** 2, 0) / n);
    return { mid: m, upper: m + k * sd, lower: m - k * sd };
  });
}

/** Wilder RSI. */
export function rsi(v: number[], n = 14): (number | null)[] {
  const out: (number | null)[] = v.map(() => null); if (v.length <= n) return out;
  let g = 0, l = 0;
  for (let i = 1; i <= n; i++) { const d = v[i]! - v[i - 1]!; if (d > 0) g += d; else l -= d; }
  g /= n; l /= n; out[n] = l === 0 ? 100 : 100 - 100 / (1 + g / l);
  for (let i = n + 1; i < v.length; i++) {
    const d = v[i]! - v[i - 1]!; g = (g * (n - 1) + Math.max(d, 0)) / n; l = (l * (n - 1) + Math.max(-d, 0)) / n;
    out[i] = l === 0 ? 100 : 100 - 100 / (1 + g / l);
  }
  return out;
}

export function macd(v: number[], fast = 12, slow = 26, sig = 9) {
  const f = ema(v, fast), s = ema(v, slow);
  const line = v.map((_, i) => f[i] != null && s[i] != null ? f[i]! - s[i]! : null);
  const start = line.findIndex((x) => x != null);
  const sigRaw = start < 0 ? [] : ema(line.slice(start) as number[], sig);
  const signal = line.map((_, i) => i < start || start < 0 ? null : sigRaw[i - start] ?? null);
  return line.map((m, i) => ({ macd: m, signal: signal[i] ?? null, hist: m != null && signal[i] != null ? m - signal[i]! : null }));
}

/** Annualised volatility from daily closes (stdev of log returns × √365), in percent. */
export function annualVol(closes: number[]): number | null {
  if (closes.length < 3) return null;
  const r = closes.slice(1).map((c, i) => Math.log(c / closes[i]!)).filter(Number.isFinite);
  const m = r.reduce((a, b) => a + b, 0) / r.length;
  return Math.sqrt(r.reduce((a, x) => a + (x - m) ** 2, 0) / (r.length - 1)) * Math.sqrt(365) * 100;
}

/** Largest peak-to-trough decline, in percent (negative). */
export function maxDrawdown(closes: number[]): number | null {
  if (closes.length < 2) return null; let peak = closes[0]!, dd = 0;
  for (const c of closes) { peak = Math.max(peak, c); dd = Math.min(dd, c / peak - 1); }
  return dd * 100;
}

/** Close-only series → pseudo candles bucketed by a fixed interval (used when OHLC is unavailable). */
export function toCandles(points: [number, number][], bucketMs: number): Candle[] {
  const out: Candle[] = [];
  for (const [t, p] of points) {
    const b = Math.floor(t / bucketMs) * bucketMs, last = out[out.length - 1];
    if (last && last.t === b) { last.h = Math.max(last.h, p); last.l = Math.min(last.l, p); last.c = p; }
    else out.push({ t: b, o: last ? last.c : p, h: p, l: p, c: p });
  }
  return out;
}
