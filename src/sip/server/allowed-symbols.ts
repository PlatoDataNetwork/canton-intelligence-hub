// Allow-list for the public SIP market-data routes: only the tickers the
// app itself shows may be sent to outside price/research providers.
import { ANALYST_SYMBOLS } from "@/sip/lib/analystSymbols";

const Y_SYMBOLS = new Set(ANALYST_SYMBOLS.map((s) => s.ySymbol));
const BY_TICKER = new Map(ANALYST_SYMBOLS.map((s) => [s.ticker, s]));

export const isAllowedYSymbol = (s: string) => Y_SYMBOLS.has(s);
export const analystSymbolFor = (ticker: string) => BY_TICKER.get(ticker);
