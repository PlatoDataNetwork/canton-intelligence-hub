// @ts-nocheck — imported SIP code, kept close to the source project.
// Compact TradingView Mini Symbol widget — used per row on /analyst.
import { memo, useEffect, useRef } from "react";
import { useTheme } from "@/sip/components/ThemeProvider";

interface TradingViewMiniChartProps {
  symbol: string;
  height?: number;
  dateRange?: "1D" | "1M" | "3M" | "12M" | "60M" | "ALL";
  hideDateRange?: boolean;
}

const TradingViewMiniChart = ({
  symbol,
  height = 220,
  dateRange = "3M",
  hideDateRange = false,
}: TradingViewMiniChartProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const { theme } = useTheme();

  useEffect(() => {
    if (!containerRef.current) return;
    containerRef.current.innerHTML = "";

    const script = document.createElement("script");
    script.src =
      "https://s3.tradingview.com/external-embedding/embed-widget-mini-symbol-overview.js";
    script.type = "text/javascript";
    script.async = true;
    script.innerHTML = JSON.stringify({
      symbol,
      width: "100%",
      height: "100%",
      locale: "en",
      dateRange,
      colorTheme: theme === "light" ? "light" : "dark",
      isTransparent: true,
      autosize: true,
      largeChartUrl: `https://www.tradingview.com/symbols/${encodeURIComponent(symbol)}/`,
      chartOnly: false,
      noTimeScale: false,
    });
    containerRef.current.appendChild(script);
  }, [symbol, theme, dateRange]);

  // The mini-symbol-overview embed paints its own background. Wrap it in a
  // container colored like TradingView's chrome so there's no seam, then
  // fade the edges back into our site `--background` with a soft mask.
  // Match the TradingView chrome to the SITE background so the embed reads
  // as a single black surface — no seam between the chart and the card.
  const TV_CHROME = theme === "light" ? "#ffffff" : "#0a0c12";
  const edgeMask = `
    linear-gradient(to bottom, hsl(var(--background)) 0, transparent 16px),
    linear-gradient(to top,    hsl(var(--background)) 0, transparent 16px),
    linear-gradient(to right,  hsl(var(--background)) 0, transparent 16px),
    linear-gradient(to left,   hsl(var(--background)) 0, transparent 16px)
  `;

  return (
    <div
      className="relative w-full"
      style={{ height, backgroundColor: TV_CHROME }}
    >
      <div
        className="tradingview-widget-container h-full w-full"
        ref={containerRef}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{ background: edgeMask }}
      />
      {/* Mask the TradingView branding: bottom strip + floating logo pill. */}
      <div
        aria-hidden
        className={`pointer-events-none absolute bottom-0 left-0 h-9 ${hideDateRange ? "w-full" : "w-32"}`}
        style={{ backgroundColor: TV_CHROME }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute left-2 top-2 h-9 w-32 rounded-full"
        style={{ backgroundColor: TV_CHROME }}
      />
    </div>
  );
};

export default memo(TradingViewMiniChart);
