// @ts-nocheck — imported CIP code, kept close to the source project.
// Master list of tickers shown on /analyst.
// `ySymbol` is the symbol Yahoo Finance accepts.
export interface AnalystSymbol {
  /** Display ticker (the user-facing label). */
  ticker: string;
  /** Yahoo Finance symbol used for API calls. */
  ySymbol: string;
  /** TradingView symbol used for embedded widgets. */
  tvSymbol: string;
  /** Exchange / market label. */
  exchange: string;
  /** Quote currency (display only — the API returns its own). */
  currency: string;
  /** Long-form description. */
  name: string;
  /**
   * Path under TradingView's public symbol-logo CDN, e.g.
   * `microstrategy` -> https://s3-symbol-logo.tradingview.com/microstrategy.svg
   * `crypto/XTVCBTC` -> https://s3-symbol-logo.tradingview.com/crypto/XTVCBTC.svg
   * Used by the per-prompt ticker logo on /analyst.
   */
  logoSlug: string;
  /** Soft category for grouping in the UI. */
  group:
    | "Crypto"
    | "Common Stock"
    | "Preferred Stock"
    | "Index"
    | "International"
    | "ETF / Leveraged"
    | "Income ETF";
}

export const ANALYST_SYMBOLS: AnalystSymbol[] = [
  // --- Crypto ---
  {
    ticker: "BTC",
    ySymbol: "BTC-USD",
    tvSymbol: "BITSTAMP:BTCUSD",
    exchange: "Crypto",
    currency: "USD",
    name: "Bitcoin",
    logoSlug: "crypto/XTVCBTC",
    group: "Crypto",
  },
  // --- US Common ---
  {
    ticker: "MSTR",
    ySymbol: "MSTR",
    tvSymbol: "NASDAQ:MSTR",
    exchange: "NASDAQ",
    currency: "USD",
    name: "Strategy Inc. Class A Common Stock",
    logoSlug: "microstrategy",
    group: "Common Stock",
  },
  // --- US Preferred ---
  {
    ticker: "STRC",
    ySymbol: "STRC",
    tvSymbol: "NASDAQ:STRC",
    exchange: "NASDAQ",
    currency: "USD",
    name: "Strategy Variable Rate Series A Stretch Preferred",
    logoSlug: "microstrategy",
    group: "Preferred Stock",
  },
  {
    ticker: "STRD",
    ySymbol: "STRD",
    tvSymbol: "NASDAQ:STRD",
    exchange: "NASDAQ",
    currency: "USD",
    name: "Strategy 10% Series A Perpetual Stride Preferred",
    logoSlug: "microstrategy",
    group: "Preferred Stock",
  },
  {
    ticker: "STRK",
    ySymbol: "STRK",
    tvSymbol: "NASDAQ:STRK",
    exchange: "NASDAQ",
    currency: "USD",
    name: "Strategy 8% Series A Perpetual Strike Preferred",
    logoSlug: "microstrategy",
    group: "Preferred Stock",
  },
  {
    ticker: "STRF",
    ySymbol: "STRF",
    tvSymbol: "NASDAQ:STRF",
    exchange: "NASDAQ",
    currency: "USD",
    name: "Strategy 10% Series A Perpetual Strife Preferred",
    logoSlug: "microstrategy",
    group: "Preferred Stock",
  },
  // --- Index ---
  {
    ticker: "CIP",
    ySymbol: "CIP",
    tvSymbol: "NASDAQ:MSTR", // CIP is a calculated basket; chart proxies via MSTR
    exchange: "Saylor Index Protocol",
    currency: "USD",
    name: "Saylor Index Protocol — composite basket of BTC, MSTR, STRC, STRD, STRK and STRF",
    logoSlug: "microstrategy",
    group: "Index",
  },
];

export const SYMBOL_GROUPS: AnalystSymbol["group"][] = [
  "Crypto",
  "Common Stock",
  "Preferred Stock",
  "Index",
  "ETF / Leveraged",
  "Income ETF",
];

/** Bitcoin reference for the correlation panel (Twelve Data format). */
export const BTC_SYMBOL = "BTC/USD";
