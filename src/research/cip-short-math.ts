import { targetWeights } from "./cip-math";

export type ShortAsset = { id: string; name: string; symbol: string; price: number };
export type ShortObservation = { day: number; prices: Record<string, number> };
export type ShortAssumptions = {
  notional: number; collateral: number; borrowApr: number;
  feeBps: number; slippageBps: number; maintenanceRatio: number;
};
export type ShortPoint = {
  day: number; liability: number; grossPnl: number; borrowFees: number;
  collateralCash: number; openEquity: number; netPnl: number; coverEquity: number;
  exitSlippage: number; exitFee: number; equityRatio: number; breach: boolean;
};
const positive = (n: number) => Number.isFinite(n) && n > 0;
const nonnegative = (n: number) => Number.isFinite(n) && n >= 0;

/** Fixed units; no resets, contributions, reinvestment or assumed liquidation. */
export function simulateShort(assets: ShortAsset[], observations: ShortObservation[], a: ShortAssumptions) {
  if (!positive(a.notional) || !nonnegative(a.collateral) ||
      !nonnegative(a.borrowApr) || !nonnegative(a.feeBps) || a.feeBps >= 10000 ||
      !nonnegative(a.slippageBps) || a.slippageBps >= 10000 || !nonnegative(a.maintenanceRatio)) {
    throw new Error("Enter finite nonnegative assumptions, positive notional and costs below 10,000 bps.");
  }
  const weights = targetWeights(assets.map(x => x.id));
  if (!Object.keys(weights).length || new Set(assets.map(x => x.id)).size !== assets.length || assets.some(x => !positive(x.price))) {
    throw new Error("A complete basket needs Canton Coin, at least one ecosystem asset and positive entry prices.");
  }
  if (!observations.length || observations[0]?.day !== 0) throw new Error("The first mark must be entry day zero.");
  const fee = a.feeBps / 10000, slip = a.slippageBps / 10000;
  const positions = assets.map(x => ({ ...x, weight: weights[x.id] ?? 0,
    entryExposure: a.notional * (weights[x.id] ?? 0),
    units: a.notional * (weights[x.id] ?? 0) / x.price }));
  const entrySlippage = a.notional * slip;
  const restrictedProceeds = a.notional - entrySlippage;
  const entryFee = restrictedProceeds * fee;
  let previousDay = 0, previousLiability = a.notional, borrowFees = 0;
  const points: ShortPoint[] = observations.map((o, index) => {
    if (!nonnegative(o.day) || (index > 0 && o.day <= previousDay) || positions.some(x => !positive(o.prices[x.id] ?? NaN))) {
      throw new Error("Marks must increase in elapsed days and include a positive price for every fixed constituent.");
    }
    if (index === 0 && positions.some(x => o.prices[x.id] !== x.price)) throw new Error("Entry mark must match entry prices.");
    const liability = positions.reduce((sum, x) => sum + x.units * (o.prices[x.id] ?? 0), 0);
    // ACT/365, previous mark liability over each elapsed interval. No fee-free gaps.
    borrowFees += previousLiability * a.borrowApr * (o.day - previousDay) / 365;
    const collateralCash = a.collateral + restrictedProceeds - entryFee - borrowFees;
    const openEquity = collateralCash - liability;
    const exitSlippage = liability * slip, exitFee = (liability + exitSlippage) * fee;
    const coverEquity = openEquity - exitSlippage - exitFee;
    const equityRatio = openEquity / liability;
    previousDay = o.day; previousLiability = liability;
    return { day: o.day, liability, grossPnl: a.notional - liability, borrowFees,
      collateralCash, openEquity, coverEquity, netPnl: coverEquity - a.collateral,
      exitSlippage, exitFee, equityRatio, breach: equityRatio <= a.maintenanceRatio };
  });
  return { positions, points, entrySlippage, entryFee, restrictedProceeds,
    firstBreach: points.find(x => x.breach) ?? null };
}

/** An expressly invented uniform price-shock path, NOT market history or a backtest. */
export function scenarioMarks(assets: ShortAsset[], days: number, returnPct: number): ShortObservation[] {
  if (!Number.isInteger(days) || days < 1 || days > 3650 || !Number.isFinite(returnPct) || returnPct <= -100) {
    throw new Error("Scenario horizon must be 1–3,650 whole days; the price shock must exceed −100%.");
  }
  return Array.from({ length: days + 1 }, (_, day) => ({ day,
    prices: Object.fromEntries(assets.map(x => [x.id, x.price * (1 + returnPct / 100 * day / days)])) }));
}