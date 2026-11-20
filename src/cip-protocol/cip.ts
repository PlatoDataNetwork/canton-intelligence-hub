import { CANDIDATES } from "@/research/cip-basket";
import { registryIdsOf, smallCapIdsOf, targetWeights } from "@/research/cip-math";

/** Canonical CIP rules, as published in the CIP whitepaper. */
export const CIP = {
  name: "Canton Index Protocol",
  symbol: "CIPX",
  version: "2.2",
  inception: "2026-11-19",
  base: 1000,
  anchorWeight: 0.5,
  navDivisor: 100000,
  modelSupply: 100000000,
  tokenIssued: false,
  rebalanceUtc: "00:00",
  minVolume: 100000,
  minMarketCap: 1000000,
  source: "https://canton.w3ai.io",
} as const;

/** Valuation prices at the 19 November 2026 inception observation, by symbol. */
const INCEPTION_PRICES: Record<string, number> = {
  CC: 0.082924, CBTC: 63841, LINK: 9.17, ZRO: 1.41, PYTH: 0.057273,
  RED: 0.113052, W: 0.00883527, SOLV: 0.0042931, FRAX: 0.200951, WCT: 0.0290862,
  GOATED: 0.0143537, NUTS: 0.00092326, NODE: 0.00360883, LOCK: 0.00038255, RIZE: 0.00245549,
  BARD: 0.085173, HAI: 0.00135997, CRO: 0.0414784, ONDO: 0.303922, ENA: 0.110028,
  ETHFI: 0.519201, LDO: 0.268473, ZBCN: 0.00170134, PLUME: 0.0119905, HYPE: 68.3,
  XRP: 0.979938, OKB: 87.49, BGB: 1.58, KCS: 6.25, GT: 7.31,
};

/** One basket: membership and target weights come from the shared protocol rules, never a second list. */
const HELD = CANDIDATES.filter((c) => !c.stable && INCEPTION_PRICES[c.symbol] !== undefined);
const TARGETS = targetWeights(HELD.map((c) => c.id), registryIdsOf(CANDIDATES), smallCapIdsOf(CANDIDATES));

export const CIP_CONSTITUENTS = HELD.map((c) => ({ symbol: c.symbol, name: c.name, price: INCEPTION_PRICES[c.symbol]!, native: !!c.native }));

export const CIP_EXCLUDED = CANDIDATES.filter((c) => !HELD.includes(c)).map((c) => ({ symbol: c.symbol, name: c.name, verdict: c.stable ? "Stablecoin — excluded" : "No reliable public market price" }));

const TARGET_BY_SYMBOL: Record<string, number> = Object.fromEntries(HELD.map((c) => [c.symbol, TARGETS[c.id] ?? 0]));
export function targetWeight(symbol: string) {
  return TARGET_BY_SYMBOL[symbol] ?? 0;
}

export function eligibility(input: { price: number | null; volume: number | null; marketCap: number | null; native?: boolean; stablecoin?: boolean }) {
  const reasons: string[] = [];
  if (input.price === null || !Number.isFinite(input.price) || input.price <= 0) reasons.push("Missing USD price");
  if (input.stablecoin) reasons.push("Stablecoin");
  if (!input.native) {
    if (input.volume === null || !Number.isFinite(input.volume) || input.volume < CIP.minVolume) reasons.push("Insufficient liquidity");
    if (input.marketCap === null || !Number.isFinite(input.marketCap) || input.marketCap < CIP.minMarketCap) reasons.push("Insufficient market cap");
  }
  return { eligible: reasons.length === 0, reasons };
}

/** Missing held-asset prices pause the observation, never book a zero price. */
export function nextIndex(previous: number, held: { symbol: string; previous: number; current: number | null; weight: number }[]) {
  if (held.some((p) => p.current === null || !Number.isFinite(p.current) || p.current <= 0 || p.previous <= 0)) {
    return { level: previous, skipped: true };
  }
  const factor = held.reduce((total, p) => total + p.weight * ((p.current ?? p.previous) / p.previous), 0);
  return { level: previous * factor, skipped: false };
}

export function modelNav(index: number, capital = 1000000, liabilities = 0) {
  return (capital * index / CIP.base - liabilities) / CIP.modelSupply;
}

export const CIP_NOTICE = "Reference basket • No CIPX token has been issued. No custody, verified reserves, mint or redemption.";

/** Only display copy changes; provider IDs, routes and persisted preferences stay stable. */
export function cipCopy(text: string) {
  return text.replace(/Saylor Index Protocol/g, CIP.name).replace(/\bSIP\b/g, CIP.symbol)
    .replace(/Saylor 2028/g, "Canton Ecosystem")
    .replace(/Saylor Signal Feed/g, "Canton Signal Feed")
    .replace(/BTC, MSTR and the CIPX basket/g, "Canton Coin and the CIPX ecosystem basket")
    .replace(/Live Bitcoin, Saylor, Strategy and \$MSTR signal feed\./g, "Sourced Canton Network and ecosystem company intelligence.")
    .replace(/SEC EDGAR filings explorer for Strategy Inc\. and the CIPX equity stack\./g, "Canton project disclosures, whitepapers and source documents.")
    .replace(/Cast your vote in the Saylor 2028 community campaign\./g, "Explore the Canton project registry and network ecosystem.")
    .replace(/Buy \$CIP/g, "CIPX NAV Model")
    .replace(/Checkout flow to purchase \$CIP tokens\./g, "Hypothetical NAV calculator. No CIPX token has been issued.")
    .replace(/Purchase \$CIP tokens directly from the protocol\./g, "Explore the reference basket and hypothetical economic model.")
    .replace(/Tokenomics, contract details and market data for \$CIP\./g, "Hypothetical token economics, assumptions and modelled NAV. No token issued.");
}