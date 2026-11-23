/** Daily observed closes only; gaps never become synthetic daily returns. */
export function dailyRisk(rows: { d: string; v: number }[]) {
  const sorted = [...rows].filter(r => Number.isFinite(r.v) && r.v > 0).sort((a, b) => a.d.localeCompare(b.d));
  const returns: number[] = [];
  for (let i = 1; i < sorted.length; i++) {
    const a = sorted[i - 1], b = sorted[i];
    if (a && b && Date.parse(b.d) - Date.parse(a.d) === 86400000) returns.push(b.v / a.v - 1);
  }
  if (returns.length < 2) return { sharpe: null, sortino: null, observations: returns.length };
  const mean = returns.reduce((s, r) => s + r, 0) / returns.length;
  const sd = Math.sqrt(returns.reduce((s, r) => s + (r - mean) ** 2, 0) / (returns.length - 1));
  const downside = Math.sqrt(returns.reduce((s, r) => s + Math.min(0, r) ** 2, 0) / returns.length);
  return { sharpe: sd > 0 ? mean / sd : null, sortino: downside > 0 ? mean / downside : null, observations: returns.length };
}

export const changeDirection = (value?: number | null) => value == null || !Number.isFinite(value) || value === 0 ? "neutral" : value > 0 ? "gain" : "loss";