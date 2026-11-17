import { CIP, CIP_CONSTITUENTS, nextIndex, targetWeight } from "./cip";

/** An observation, not a synthetic time series or a live quote. */
export const CIP_OBSERVATION = {
  date: CIP.inception,
  level: CIP.base,
  prices: Object.fromEntries(CIP_CONSTITUENTS.map((asset) => [asset.symbol, asset.price])),
};

export const CIP_CHART_ASSETS = CIP_CONSTITUENTS.map((asset, index) => ({
  ...asset,
  weight: targetWeight(asset.symbol, CIP_CONSTITUENTS.length - 1),
  color: index === 0 ? "hsl(var(--primary))" : `hsl(var(--chart-${(index - 1) % 6 + 1}))`,
}));

/** One reset-period shock to the anchor and the whole ecosystem sleeve. */
export function cipScenario(ccPercent: number, ecosystemPercent: number) {
  return nextIndex(CIP.base, CIP_CHART_ASSETS.map((asset) => ({
    symbol: asset.symbol,
    previous: asset.price,
    current: asset.price * (1 + (asset.symbol === "CC" ? ccPercent : ecosystemPercent) / 100),
    weight: asset.weight,
  })));
}

export const CIP_SCENARIO_CURVE = Array.from({ length: 21 }, (_, i) => {
  const shock = (i - 10) * 5;
  return { shock, index: cipScenario(shock, 0).level, anchor: CIP.base * (1 + shock / 100) };
});

export function exportCipObservation() {
  return {
    observation: CIP_OBSERVATION,
    status: "archived-inception-observation",
    live: false,
    rules: { base: CIP.base, inception: CIP.inception, anchorWeight: CIP.anchorWeight, rebalanceUtc: CIP.rebalanceUtc },
    constituents: CIP_CHART_ASSETS.map(({ color: _color, ...asset }) => asset),
  };
}