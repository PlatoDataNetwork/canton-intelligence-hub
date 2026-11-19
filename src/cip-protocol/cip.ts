/** Canonical CIP rules from the supplied 13 November 2026 whitepaper. */
export const CIP = {
  name: "Canton Index Protocol",
  symbol: "CIP",
  version: "2.0",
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

export const CIP_CONSTITUENTS = [
  { symbol: "CC", name: "Canton Coin", price: 0.088243, native: true },
  { symbol: "CBTC", name: "CBTC (BitSafe)", price: 70800, native: true },
  { symbol: "LINK", name: "Chainlink", price: 10.06, native: false },
  { symbol: "ZRO", name: "LayerZero", price: 1.58, native: false },
  { symbol: "PYTH", name: "Pyth Network", price: 0.066088, native: false },
  { symbol: "RED", name: "RedStone", price: 0.132375, native: false },
  { symbol: "W", name: "Wormhole", price: 0.00983972, native: false },
  { symbol: "SOLV", name: "Solv Protocol", price: 0.00434848, native: false },
  { symbol: "FRAX", name: "Frax", price: 0.220297, native: false },
  { symbol: "WCT", name: "WalletConnect", price: 0.0288479, native: false },
  { symbol: "GOATED", name: "GOAT Network", price: 0.0124178, native: false },
  { symbol: "BARD", name: "Lombard", price: 0.142691, native: false },
  { symbol: "CRO", name: "Cronos / Crypto.com", price: 0.0475877, native: false },
];

export const CIP_EXCLUDED = [
  { symbol: "NUTS", name: "Thetanuts Finance", verdict: "24h volume below $100,000" },
  { symbol: "NODE", name: "NodeOps", verdict: "Volume below $100,000; market cap below $1,000,000" },
  { symbol: "LOCK", name: "Houdini Swap", verdict: "Volume below $100,000; market cap below $1,000,000" },
  { symbol: "TRKX", name: "Trakx", verdict: "Volume below $100,000; market cap below $1,000,000" },
  { symbol: "RIZE", name: "T-RIZE", verdict: "24h volume below $100,000" },
  { symbol: "HAI", name: "Hacken", verdict: "24h volume below $100,000" },
  { symbol: "MINT", name: "Mintify", verdict: "No reliable public USD price" },
  { symbol: "USDCX", name: "USDCx", verdict: "Stablecoin — excluded" },
  { symbol: "USD1", name: "USD1", verdict: "Stablecoin — excluded" },
];

export function targetWeight(symbol: string, ecosystemCount = 12) {
  if (symbol === "CC") return CIP.anchorWeight;
  return ecosystemCount > 0 ? (1 - CIP.anchorWeight) / ecosystemCount : 0;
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

export const CIP_NOTICE = "Reference basket • No CIP token has been issued. No custody, verified reserves, mint or redemption.";

/** Only display copy changes; provider IDs, routes and persisted preferences stay stable. */
export function cipCopy(text: string) {
  return text.replace(/Saylor Index Protocol/g, CIP.name).replace(/\bSIP\b/g, CIP.symbol)
    .replace(/Saylor 2028/g, "Canton Ecosystem")
    .replace(/Saylor Signal Feed/g, "Canton Signal Feed")
    .replace(/BTC, MSTR and the CIP basket/g, "Canton Coin and the CIP ecosystem basket")
    .replace(/Live Bitcoin, Saylor, Strategy and \$MSTR signal feed\./g, "Sourced Canton Network and ecosystem company intelligence.")
    .replace(/SEC EDGAR filings explorer for Strategy Inc\. and the CIP equity stack\./g, "Canton project disclosures, whitepapers and source documents.")
    .replace(/Cast your vote in the Saylor 2028 community campaign\./g, "Explore the Canton project registry and network ecosystem.")
    .replace(/Buy \$CIP/g, "CIP NAV Model")
    .replace(/Checkout flow to purchase \$CIP tokens\./g, "Hypothetical NAV calculator. No CIP token has been issued.")
    .replace(/Purchase \$CIP tokens directly from the protocol\./g, "Explore the reference basket and hypothetical economic model.")
    .replace(/Tokenomics, contract details and market data for \$CIP\./g, "Hypothetical token economics, assumptions and modelled NAV. No token issued.");
}