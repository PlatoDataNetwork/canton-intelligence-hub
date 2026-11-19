// @ts-nocheck — imported CIP code, kept close to the source project.
// Per-constituent sentiment bar with a Trailing 24H / Since CIP Inception toggle.
// Mirrors the look of SipSentimentGauge's toggle so the readout is consistent
// across the CIPX Index constituent cards and the slide-out research panel.
import { useState } from "react";
import { cn } from "@/sip/lib/utils";
import {
  sipSentimentLabel,
  sipSentimentScore,
} from "@/sip/lib/sipIndex";

export type SentimentMode = "24h" | "itd";

interface Props {
  /** Trailing 24h % change for the ticker. */
  changePct24h: number;
  /** Since-inception % return for the ticker. */
  inceptionPct: number;
  /** Initial mode (uncontrolled). Defaults to "24h". */
  defaultMode?: SentimentMode;
  /** Controlled mode — overrides internal state when provided. */
  mode?: SentimentMode;
  /** Called when the user flips the toggle (works in both modes). */
  onModeChange?: (mode: SentimentMode) => void;
  /** Hide the built-in toggle (e.g. when rendering it elsewhere on the card). */
  hideToggle?: boolean;
  /** Visual size of the bar. Defaults to "sm". */
  size?: "sm" | "md";
  /** Optional explanatory caption below the bar. */
  caption?: string;
  className?: string;
  brand?: string;
  /**
   * Colour used for negative readings. "red" (default) keeps the original
   * palette; "brand" swaps it for the Canton accent token (text-primary).
   */
  negativeTone?: "red" | "brand";
}

export const SentimentModeToggle = ({
  mode,
  onChange,
  className,
  brand = "CIP",
}: {
  mode: SentimentMode;
  onChange: (mode: SentimentMode) => void;
  className?: string;
  brand?: string;
}) => (
  <div
    className={cn(
      "inline-flex rounded-md border border-border bg-muted/30 p-0.5 text-[10px] font-medium",
      className,
    )}
  >
    <button
      type="button"
      onClick={() => onChange("24h")}
      className={cn(
        "rounded-sm px-2 py-0.5 transition-colors",
        mode === "24h"
          ? "bg-background text-foreground shadow-sm"
          : "text-muted-foreground hover:text-foreground",
      )}
    >
      Trailing 24H
    </button>
    <button
      type="button"
      onClick={() => onChange("itd")}
      className={cn(
        "rounded-sm px-2 py-0.5 transition-colors",
        mode === "itd"
          ? "bg-background text-foreground shadow-sm"
          : "text-muted-foreground hover:text-foreground",
      )}
    >
      Since {brand} Inception
    </button>
  </div>
);

const ConstituentSentimentBar = ({
  changePct24h,
  inceptionPct,
  defaultMode = "24h",
  mode: controlledMode,
  onModeChange,
  hideToggle = false,
  size = "sm",
  caption,
  className,
  brand = "CIP",
  negativeTone = "red",
}: Props) => {
  const bearText = negativeTone === "brand" ? "text-primary" : "text-red-500";
  const bearTrack = negativeTone === "brand" ? "from-primary" : "from-red-500";
  const [internalMode, setInternalMode] = useState<SentimentMode>(defaultMode);
  const mode = controlledMode ?? internalMode;
  const setMode = (m: SentimentMode) => {
    if (controlledMode === undefined) setInternalMode(m);
    onModeChange?.(m);
  };

  const pct = mode === "24h" ? changePct24h : inceptionPct;
  const score = sipSentimentScore(pct);
  const label = sipSentimentLabel(score);
  const barH = size === "sm" ? "h-1.5" : "h-2";
  const markerH = size === "sm" ? "h-3.5" : "h-4";

  return (
    <div className={cn("w-full", className)}>
      <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-muted-foreground">
        <span>Sentiment · {mode === "24h" ? "Trailing 24H" : `Since ${brand} Inception`}</span>
        <span
          className={
            label.tone === "bull"
              ? "text-emerald-500"
              : label.tone === "bear"
                ? bearText
                : ""
          }
        >
          {label.label} · {score}/100
        </span>
      </div>

      <div
        className={cn(
          "relative mt-1 w-full rounded-full bg-gradient-to-r via-muted to-emerald-500",
          bearTrack,
          barH,
        )}
      >
        <div
          className={cn(
            "absolute -top-1 w-1 rounded-full bg-foreground shadow transition-all",
            markerH,
          )}
          style={{ left: `calc(${score}% - 2px)` }}
        />
      </div>

      {!hideToggle && (
        <SentimentModeToggle brand={brand} mode={mode} onChange={setMode} className="mt-2" />
      )}

      {caption && (
        <p className="mt-2 text-[11px] text-muted-foreground">{caption}</p>
      )}
    </div>
  );
};

export default ConstituentSentimentBar;

