import { CANDIDATES } from "./cip-basket";
import { eligibility, targetWeights } from "./cip-math";
import quotes from "./cip-short-quotes.json";
import history from "../../public/canton/data/canton-index-history.json";

const markets = new Map(quotes.markets.map(x => [x.id, x]));
export const SHORT_COVERAGE = CANDIDATES.filter(x => !x.stable).map(c => {
  const m = markets.get(c.id);
  const excluded = eligibility(c, m);
  const records = (history.prices as Record<string, number[][]>)[c.id] ?? [];
  const valid = records.filter(x => Number.isFinite(x[0]) && (x[1] ?? 0) > 0);
  return { ...c, price: m?.current_price ?? null, excluded,
    quoteAt: m?.last_updated ?? null, historyCount: valid.length,
    firstDay: valid[0]?.[0] ? new Date(valid[0][0]).toISOString().slice(0, 10) : null,
    lastDay: valid.at(-1)?.[0] ? new Date(valid.at(-1)?.[0] ?? 0).toISOString().slice(0, 10) : null };
});
export const SHORT_BASKET = SHORT_COVERAGE.flatMap(c => c.excluded || c.price === null ? [] : [{ id: c.id, name: c.name, symbol: c.symbol, price: c.price }]);
export const SHORT_WEIGHTS = targetWeights(SHORT_BASKET.map(c => c.id));
export const SHORT_QUOTE_CAPTURE = quotes.capturedAt;
export const SHORT_QUOTE_SOURCE = quotes.source;
const dateSets = SHORT_BASKET.map(c => new Set(((history.prices as Record<string, number[][]>)[c.id] ?? []).filter(x => Number.isFinite(x[0]) && (x[1] ?? 0) > 0).map(x => new Date(x[0] ?? 0).toISOString().slice(0,10))));
export const SHORT_ALIGNED_DAYS = dateSets[0] ? [...dateSets[0]].filter(d => dateSets.every(s => s.has(d))).length : 0;