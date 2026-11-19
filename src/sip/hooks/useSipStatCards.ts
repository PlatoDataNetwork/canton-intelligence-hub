// @ts-nocheck — imported CIP code, kept close to the source project.
// Single source of truth for the "live stat card" row used on /community and
// inside the Ask CIP overlay. Pulls the canonical live snapshot from
// `useSipSnapshot` (same hook that powers /cipx-index, /sip-token, /oracle and
// the Ask CIP drawer) plus the bundled CIP daily history for sparklines —
// so every surface shows IDENTICAL numbers and series.
import { useMemo } from "react";
import { Activity, Coins, LineChart, type LucideIcon } from "lucide-react";
import { useSipSnapshot } from "@/sip/hooks/useSipSnapshot";
import sipDailyHistory from "@/sip/data/sipDailyHistory.json";

export type SipStatTicker = "MSTR" | "STRC" | "STRD" | "STRK" | "STRF" | "BTC";

export interface SipStatCard {
  id: string;
  label: string;
  Icon: LucideIcon;
  value: string;
  sub: string;
  subUp: boolean | null;
  series: number[];
  chartTone?: "up" | "down" | "neutral";
}

export interface UseSipStatCardsOptions {
  /** Which underlying ticker to surface in the "price" card (when not using `allTickers`). */
  ticker?: SipStatTicker;
  /** Trailing trading-day window used for each sparkline. */
  historyWindow?: number;
  /** Include the BTC card alongside the active ticker. Ignored when `allTickers` is true. */
  includeBtc?: boolean;
  /**
   * Render the full 8-card grid: CIPX Index, $CIP Token, BTC, MSTR (row 1)
   * and STRC, STRD, STRK, STRF (row 2). Overrides `ticker` / `includeBtc`.
   */
  allTickers?: boolean;
}

const fmtUsd = (n: number, d = 2) =>
  `$${n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d })}`;

const HISTORY_KEY: Record<SipStatTicker, keyof (typeof sipDailyHistory)[number]> = {
  MSTR: "mstr",
  STRC: "strc",
  STRD: "strd",
  STRK: "strk",
  STRF: "strf",
  BTC: "btc",
};

const priceDecimalsFor = (t: SipStatTicker) => (t === "BTC" ? 0 : 2);

export function useSipStatCards(opts: UseSipStatCardsOptions = {}) {
  const {
    ticker = "STRC",
    historyWindow = 60,
    includeBtc = false,
    allTickers = false,
  } = opts;
  const { snap, loading, tokenPrice, positive } = useSipSnapshot();

  return useMemo<SipStatCard[]>(() => {
    const hist = sipDailyHistory.slice(-historyWindow);
    const seriesIndex = hist.map((d) => d.sipIndex);
    const seriesToken = hist.map((d) => d.sipToken);
    const seriesFor = (t: SipStatTicker) =>
      hist.map((d) => Number(d[HISTORY_KEY[t]]));

    const tickerCard = (t: SipStatTicker): SipStatCard => {
      const leg = snap.contributions.find((c) => c.ticker === t);
      const pct = leg?.changePct ?? 0;
      const up = pct >= 0;
      return {
        id: `${t.toLowerCase()}-price`,
        label: `${t} Price · Live`,
        Icon: LineChart,
        value:
          loading || leg?.price == null ? "—" : fmtUsd(leg.price, priceDecimalsFor(t)),
        sub: loading ? "" : `${up ? "+" : ""}${pct.toFixed(2)}% 24h`,
        subUp: up,
        series: seriesFor(t),
      };
    };

    const indexCard: SipStatCard = {
      id: "cip-index",
      label: "CIPX Index · Live",
      Icon: Activity,
      value: loading
        ? "—"
        : snap.value.toLocaleString("en-US", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          }),
      sub: loading ? "" : `${positive ? "+" : ""}${snap.changePct.toFixed(2)}% 24h`,
      subUp: positive,
      series: seriesIndex,
    };
    const tokenCard: SipStatCard = {
      id: "sip-token",
      label: "$CIP Token · Live",
      Icon: Coins,
      value: loading ? "—" : fmtUsd(tokenPrice, 4),
      sub: "Pegged · Index / 10,000",
      subUp: null,
      series: seriesToken,
    };

    if (allTickers) {
      // Row 1: CIPX Index, CIP Token, BTC, MSTR
      // Row 2: STRC, STRD, STRK, STRF
      return [
        indexCard,
        tokenCard,
        tickerCard("BTC"),
        tickerCard("MSTR"),
        tickerCard("STRC"),
        tickerCard("STRD"),
        tickerCard("STRK"),
        tickerCard("STRF"),
      ];
    }

    const cards: SipStatCard[] = [indexCard, tokenCard, tickerCard(ticker)];
    if (includeBtc && ticker !== "BTC") cards.push(tickerCard("BTC"));
    return cards;
  }, [snap, tokenPrice, positive, loading, ticker, historyWindow, includeBtc, allTickers]);
}
