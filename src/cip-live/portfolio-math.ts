export type Holding = { id: string; symbol: string; target: number; entryPrice: number; units: number };
type Quote = { id: string; symbol: string; target: number; price: number | null };

/** Day-1 deployment: capital split by index target weights at entry prices. */
export function deploy(capital: number, quotes: Quote[]): Holding[] {
  const basket = quotes.filter((q) => q.target > 0 && q.price && q.price > 0);
  const total = basket.reduce((s, q) => s + q.target, 0);
  return basket.map((q) => {
    const w = q.target / total;
    return { id: q.id, symbol: q.symbol, target: w, entryPrice: q.price!, units: (capital * w) / q.price! };
  });
}

/** Marks fixed units at live prices; missing quotes fall back to entry price. */
export function mark(holdings: Holding[], prices: Record<string, number | null | undefined>) {
  const rows = holdings.map((h) => {
    const p = prices[h.id] && prices[h.id]! > 0 ? prices[h.id]! : h.entryPrice;
    return { ...h, price: p, value: h.units * p, stale: !(prices[h.id] && prices[h.id]! > 0) };
  });
  const value = rows.reduce((s, r) => s + r.value, 0);
  return { rows: rows.map((r) => ({ ...r, weight: value ? r.value / value : 0 })), value };
}
