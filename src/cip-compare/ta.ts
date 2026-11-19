/** Pure technical-analysis helpers over observed index levels (no inferred history). */
export type Pt = { t: number; v: number };
export type Candle = { time: number; open: number; high: number; low: number; close: number };

export function candles(pts: Pt[], bucketSec: number): Candle[] {
  const out: Candle[] = [];
  for (const p of [...pts].sort((a, b) => a.t - b.t)) {
    const time = Math.floor(p.t / bucketSec) * bucketSec, c = out.at(-1);
    if (c && c.time === time) { c.high = Math.max(c.high, p.v); c.low = Math.min(c.low, p.v); c.close = p.v; }
    else out.push({ time, open: c?.close ?? p.v, high: Math.max(p.v, c?.close ?? p.v), low: Math.min(p.v, c?.close ?? p.v), close: p.v });
  }
  return out;
}
export function sma(v: number[], n: number) { return v.map((_, i) => (i + 1 < n ? null : v.slice(i + 1 - n, i + 1).reduce((s, x) => s + x, 0) / n)); }
export function ema(v: number[], n: number) { const k = 2 / (n + 1); let e: number | null = null; return v.map((x) => (e = e == null ? x : x * k + e * (1 - k))); }
export function bollinger(v: number[], n = 20, m = 2) {
  const mid = sma(v, n);
  return mid.map((mu, i) => { if (mu == null) return null; const w = v.slice(i + 1 - n, i + 1); const sd = Math.sqrt(w.reduce((s, x) => s + (x - mu) ** 2, 0) / n); return { mid: mu, up: mu + m * sd, lo: mu - m * sd }; });
}
export function rsi(v: number[], n = 14) {
  let g = 0, l = 0;
  return v.map((x, i) => {
    if (i === 0) return null;
    const d = x - v[i - 1]!, up = Math.max(d, 0), dn = Math.max(-d, 0);
    if (i <= n) { g += up / n; l += dn / n; if (i < n) return null; } else { g = (g * (n - 1) + up) / n; l = (l * (n - 1) + dn) / n; }
    return l === 0 ? 100 : 100 - 100 / (1 + g / l);
  });
}
export function macd(v: number[], f = 12, s = 26, sig = 9) {
  const a = ema(v, f), b = ema(v, s), line = a.map((x, i) => x! - b[i]!), signal = ema(line, sig);
  return line.map((x, i) => ({ macd: x, signal: signal[i]!, hist: x - signal[i]! }));
}
