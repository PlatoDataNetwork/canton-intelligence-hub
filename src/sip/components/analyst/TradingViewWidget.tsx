// @ts-nocheck — imported SIP code, kept close to the source project.
// Lightweight TradingView Advanced Chart widget embed.
import { memo, useEffect, useRef } from "react";
import { useTheme } from "@/sip/components/ThemeProvider";

interface TradingViewWidgetProps {
  /** TradingView-style symbol, e.g. "NASDAQ:NVDA", "BINANCE:BTCUSDT", "FX:EURUSD". */
  symbol: string;
  watchlist?: string[];
  height?: number;
  /** When true, fills its parent (h-full w-full) instead of using the height prop. */
  fullSize?: boolean;
}

const TradingViewWidget = ({ symbol, watchlist = [], height = 460, fullSize = false }: TradingViewWidgetProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const { theme } = useTheme();

  useEffect(() => {
    if (!containerRef.current) return;
    // Clear prior widget on symbol/theme change.
    containerRef.current.innerHTML = "";

    // Resolve current theme background (HSL token from index.css) → hex for TradingView.
    const hslToHex = (hsl: string): string => {
      const m = hsl.trim().match(/(-?\d*\.?\d+)\s+(-?\d*\.?\d+)%\s+(-?\d*\.?\d+)%/);
      if (!m) return theme === "light" ? "#ffffff" : "#0b0b0f";
      const h = parseFloat(m[1]);
      const s = parseFloat(m[2]) / 100;
      const l = parseFloat(m[3]) / 100;
      const c = (1 - Math.abs(2 * l - 1)) * s;
      const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
      const mm = l - c / 2;
      let r = 0, g = 0, b = 0;
      if (h < 60) [r, g, b] = [c, x, 0];
      else if (h < 120) [r, g, b] = [x, c, 0];
      else if (h < 180) [r, g, b] = [0, c, x];
      else if (h < 240) [r, g, b] = [0, x, c];
      else if (h < 300) [r, g, b] = [x, 0, c];
      else [r, g, b] = [c, 0, x];
      const toHex = (v: number) => Math.round((v + mm) * 255).toString(16).padStart(2, "0");
      return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
    };
    const bgHsl = getComputedStyle(document.documentElement).getPropertyValue("--background");
    const backgroundColor = theme === "light" ? "#ffffff" : hslToHex(bgHsl);
    const gridColor = theme === "light" ? "rgba(15,23,42,0.08)" : "rgba(255,255,255,0.06)";
    const scaleTextColor = theme === "light" ? "#475569" : "#cbd5e1";

    const script = document.createElement("script");
    script.src = "https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js";
    script.type = "text/javascript";
    script.async = true;
    script.innerHTML = JSON.stringify({
      autosize: true,
      symbol,
      interval: "D",
      timezone: "Etc/UTC",
      theme: theme === "light" ? "light" : "dark",
      style: "1",
      locale: "en",
      withdateranges: true,
      hide_side_toolbar: false,
      studies: [],
      watchlist,
      allow_symbol_change: true,
      details: true,
      calendar: false,
      backgroundColor,
      gridColor,
      toolbar_bg: backgroundColor,
      overrides: {
        "paneProperties.background": backgroundColor,
        "paneProperties.backgroundType": "solid",
        "paneProperties.vertGridProperties.color": gridColor,
        "paneProperties.horzGridProperties.color": gridColor,
        "scalesProperties.backgroundColor": backgroundColor,
        "scalesProperties.lineColor": gridColor,
        "scalesProperties.textColor": scaleTextColor,
      },
      loading_screen: { backgroundColor },
      support_host: "https://www.tradingview.com",
    });
    containerRef.current.appendChild(script);
  }, [symbol, theme, watchlist]);

  // TradingView's free embed hardcodes its toolbar/chrome color (~#1e222d).
  // Wrap the iframe in a container of that exact color so the seam between
  // the chrome strips and our page disappears, then fade the edges back
  // into the theme background with a soft gradient mask.
  const TV_CHROME = theme === "light" ? "#ffffff" : "#1e222d";
  const edgeMask = `
    linear-gradient(to bottom, hsl(var(--background)) 0, transparent 14px),
    linear-gradient(to top,    hsl(var(--background)) 0, transparent 14px),
    linear-gradient(to right,  hsl(var(--background)) 0, transparent 14px),
    linear-gradient(to left,   hsl(var(--background)) 0, transparent 14px)
  `;

  if (fullSize) {
    return (
      <div className="relative h-full w-full" style={{ backgroundColor: TV_CHROME }}>
        <div className="tradingview-widget-container h-full w-full" ref={containerRef} />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{ background: edgeMask }}
        />
      </div>
    );
  }

  return (
    <div
      className="relative rounded-xl overflow-hidden border border-border"
      style={{ height, width: "100%", backgroundColor: TV_CHROME }}
    >
      <div className="tradingview-widget-container h-full w-full" ref={containerRef} />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-xl"
        style={{ background: edgeMask }}
      />
    </div>
  );
};

export default memo(TradingViewWidget);
