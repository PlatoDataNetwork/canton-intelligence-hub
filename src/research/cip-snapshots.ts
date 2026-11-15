import type { Snapshot } from "./cip-math";
/** Keeps stored observations that carry a usable Canton Coin quote, in their original order. */
export function usableSnapshots(rows: unknown[]): Snapshot[] {
  return (rows as Snapshot[]).filter(s => Array.isArray(s?.markets) && s.markets.some(m => m?.id === "canton-network" && m.current_price > 0));
}
