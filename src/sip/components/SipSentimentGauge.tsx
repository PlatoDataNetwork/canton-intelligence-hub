// @ts-nocheck — imported CIP code, kept close to the source project.
// Shared sentiment gauge for the CIPX Index basket.
// Renders:
//   • A "graphic indicator" pill in the top-right (icon + label + score)
//   • A red→neutral→emerald bar with a marker at score
//   • A toggle to switch between trailing 24H and since-inception (ITD)
//   • An info button that opens a methodology modal
//
// Used by /cipx-index, /sip-token, /oracle and the Market Data research panel
// so the sentiment readout is identical everywhere.
import { useState } from "react";
import { TrendingDown, TrendingUp, Minus, Info } from "lucide-react";
import { Badge } from "@/sip/components/ui/badge";
import { cn } from "@/sip/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/sip/components/ui/dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/sip/components/ui/tooltip";
import {
  sipInceptionReturnPct,
  sipSentimentLabel,
  sipSentimentScore,
  type SipIndexSnapshot,
} from "@/sip/lib/sipIndex";

export type SipSentimentMode = "itd" | "24h";

interface Props {
  snap: SipIndexSnapshot;
  /** Visual size of the bar. Defaults to "md". */
  size?: "sm" | "md";
  /** Hide the mode toggle (e.g. for compact embeds). */
  hideToggle?: boolean;
  /** Hide the top-right indicator pill. */
  hideIndicator?: boolean;
  /** Initial mode. Defaults to "24h" (trailing 24 hours). */
  defaultMode?: SipSentimentMode;
  /** When true, render a skeleton so the initial baseline 50 doesn't flash. */
  loading?: boolean;
  className?: string;
}

const SipSentimentGauge = ({
  snap,
  size = "md",
  hideToggle = false,
  hideIndicator = false,
  defaultMode = "24h",
  loading = false,
  className,
}: Props) => {
  const [mode, setMode] = useState<SipSentimentMode>(defaultMode);

  const pct = mode === "itd" ? sipInceptionReturnPct(snap) : snap.changePct;
  const score = sipSentimentScore(pct);
  const sentiment = sipSentimentLabel(score);
  const Icon =
    sentiment.tone === "bull"
      ? TrendingUp
      : sentiment.tone === "bear"
        ? TrendingDown
        : Minus;
  const toneClass =
    sentiment.tone === "bull"
      ? "text-emerald-400 border-emerald-400/40 bg-emerald-400/10"
      : sentiment.tone === "bear"
        ? "text-rose-400 border-rose-400/40 bg-rose-400/10"
        : "text-muted-foreground border-border";

  const barH = size === "sm" ? "h-2" : "h-3";
  const markerH = size === "sm" ? "h-4" : "h-5";

  if (loading) {
    return (
      <div className={cn("w-full", className)} aria-busy="true">
        {!hideIndicator && (
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Sentiment · loading…
            </span>
            <span className="h-4 w-24 animate-pulse rounded-full bg-muted" />
          </div>
        )}
        <div className={cn("w-full animate-pulse rounded-full bg-muted/60", barH)} />
        <div className="mt-1 flex items-center justify-between text-[10px] uppercase tracking-wider text-muted-foreground">
          <span>Bearish</span>
          <span className="font-mono">—/100</span>
          <span>Bullish</span>
        </div>
      </div>
    );
  }

  return (
    <div className={cn("w-full", className)}>
      {!hideIndicator && (
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Sentiment · {mode === "itd" ? "Since CIP Inception" : "Trailing 24H"}
            </span>
            <SentimentMethodologyDialog>
              <button
                type="button"
                aria-label="How the sentiment score is calculated"
                className="text-muted-foreground hover:text-foreground transition-colors"
              >
                <Info className="h-3 w-3" />
              </button>
            </SentimentMethodologyDialog>
          </div>
          <Badge
            variant="outline"
            className={cn(
              "gap-1 border px-1.5 py-0 text-[10px] font-semibold",
              toneClass,
            )}
          >
            <Icon className="h-3 w-3" />
            {sentiment.label} · {score}
          </Badge>
        </div>
      )}

      <TooltipProvider delayDuration={150}>
        <div
          className={cn(
            "relative w-full rounded-full bg-gradient-to-r from-red-500 via-muted to-emerald-500",
            barH,
          )}
        >
          {/* Segment hit-areas for hover tooltips */}
          <div className="absolute inset-0 flex rounded-full overflow-hidden">
            {BAND_SEGMENTS.map((band) => (
              <Tooltip key={band.label}>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    aria-label={`${band.label} ${band.range}`}
                    className="h-full cursor-help focus:outline-none focus-visible:ring-1 focus-visible:ring-foreground/40"
                    style={{ width: `${band.widthPct}%` }}
                  />
                </TooltipTrigger>
                <TooltipContent side="top" className="max-w-[220px] text-xs">
                  <div className="font-semibold mb-0.5">
                    {band.label} · <span className="font-mono">{band.range}</span>
                  </div>
                  <div className="text-muted-foreground leading-snug">{band.meaning}</div>
                </TooltipContent>
              </Tooltip>
            ))}
          </div>
          <div
            className={cn(
              "absolute -top-1 w-1 rounded-full bg-foreground shadow-md transition-all pointer-events-none",
              markerH,
            )}
            style={{ left: `calc(${score}% - 2px)` }}
          />
        </div>

        <div className="mt-1 flex items-center justify-between text-[10px] uppercase tracking-wider text-muted-foreground">
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="cursor-help">Bearish</span>
            </TooltipTrigger>
            <TooltipContent side="bottom" className="text-xs">
              Scores 0–45 · basket down ≥ 2% over the window
            </TooltipContent>
          </Tooltip>
          <span className="font-mono">{score}/100</span>
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="cursor-help">Bullish</span>
            </TooltipTrigger>
            <TooltipContent side="bottom" className="text-xs">
              Scores 55–100 · basket up ≥ 2% over the window
            </TooltipContent>
          </Tooltip>
        </div>
      </TooltipProvider>


      {!hideToggle && (
        <div className="mt-2 flex items-center gap-2">
          <div className="inline-flex rounded-md border border-border bg-muted/30 p-0.5 text-[10px] font-medium">
            <button
              type="button"
              onClick={() => setMode("24h")}
              className={cn(
                "px-2 py-0.5 rounded-sm transition-colors",
                mode === "24h"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              Trailing 24H
            </button>
            <button
              type="button"
              onClick={() => setMode("itd")}
              className={cn(
                "px-2 py-0.5 rounded-sm transition-colors",
                mode === "itd"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              Since CIP Inception
            </button>
          </div>
          {hideIndicator && (
            <SentimentMethodologyDialog>
              <button
                type="button"
                aria-label="How the sentiment score is calculated"
                className="inline-flex items-center gap-1 text-[10px] text-muted-foreground hover:text-foreground transition-colors"
              >
                <Info className="h-3 w-3" />
                Method
              </button>
            </SentimentMethodologyDialog>
          )}
        </div>
      )}
    </div>
  );
};

/* ------------------------------------------------------------------
 * Methodology modal — explains scoring formula + threshold meanings
 * ------------------------------------------------------------------ */
const BAND_SEGMENTS: Array<{
  label: string;
  range: string;
  widthPct: number;
  meaning: string;
}> = [
  { label: "Strongly Bearish", range: "0–30", widthPct: 30, meaning: "Basket down ≥ 8% over the window. Broad, sustained drawdown across constituents." },
  { label: "Bearish", range: "31–45", widthPct: 15, meaning: "Basket down 2–8%. Weakness building." },
  { label: "Neutral", range: "46–54", widthPct: 10, meaning: "Move within ±2%. No decisive directional signal." },
  { label: "Bullish", range: "55–69", widthPct: 15, meaning: "Basket up 2–8%. Positive drift, moderate strength." },
  { label: "Strongly Bullish", range: "70–100", widthPct: 30, meaning: "Basket up ≥ 8% over the window. Broad conviction across constituents." },
];

const THRESHOLDS: Array<{
  range: string;
  label: string;
  tone: "bull" | "bear" | "neutral";
  meaning: string;
}> = [
  {
    range: "70 – 100",
    label: "Strongly Bullish",
    tone: "bull",
    meaning: "Basket up ≥ +8% over the selected window. Broad conviction across constituents.",
  },
  {
    range: "55 – 69",
    label: "Bullish",
    tone: "bull",
    meaning: "Basket up between +2% and +8%. Positive drift, moderate strength.",
  },
  {
    range: "46 – 54",
    label: "Neutral",
    tone: "neutral",
    meaning: "Move within ±2%. No decisive directional signal.",
  },
  {
    range: "31 – 45",
    label: "Bearish",
    tone: "bear",
    meaning: "Basket down between −2% and −8%. Weakness building.",
  },
  {
    range: "0 – 30",
    label: "Strongly Bearish",
    tone: "bear",
    meaning: "Basket down ≥ −8%. Broad, sustained drawdown across constituents.",
  },
];

export const SentimentMethodologyDialog = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  return (
    <Dialog>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>CIP Sentiment — methodology</DialogTitle>
          <DialogDescription>
            How the 0–100 score on this gauge is calculated and what each band
            means.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 text-sm">
          <section>
            <h3 className="font-semibold mb-1.5">1. Input — index return</h3>
            <p className="text-muted-foreground leading-relaxed">
              We take the CIPX Index return for the selected window:
            </p>
            <ul className="mt-1.5 text-muted-foreground text-xs list-disc pl-5 space-y-0.5">
              <li>
                <span className="font-semibold text-foreground">Trailing 24H</span> — one-day
                dollar-weighted move across MSTR + STRK/STRF/STRD/STRC + BTC.
              </li>
              <li>
                <span className="font-semibold text-foreground">Since Inception (ITD)</span> —
                percent change from the audited base value (1000) at the CIP
                inception date (May 1, 2026).
              </li>
            </ul>
          </section>

          <section>
            <h3 className="font-semibold mb-1.5">2. Clamp & scale</h3>
            <p className="text-muted-foreground leading-relaxed">
              The return is clamped to <span className="font-mono">±20%</span> and
              linearly mapped to a 0–100 score so extreme prints don't dominate the
              gauge:
            </p>
            <pre className="mt-2 rounded-md border border-border bg-muted/40 p-3 text-xs font-mono overflow-x-auto">
{`clamped = max(-20, min(20, returnPct))
score   = round(((clamped + 20) / 40) * 100)

// examples
// -20% → 0    (floor, strongly bearish)
//   0% → 50   (neutral midpoint)
// +20% → 100  (ceiling, strongly bullish)`}
            </pre>
          </section>

          <section>
            <h3 className="font-semibold mb-2">3. Thresholds</h3>
            <div className="rounded-md border border-border overflow-hidden">
              {THRESHOLDS.map((t, i) => {
                const tone =
                  t.tone === "bull"
                    ? "text-emerald-500 bg-emerald-500/5"
                    : t.tone === "bear"
                      ? "text-rose-500 bg-rose-500/5"
                      : "text-muted-foreground bg-muted/20";
                return (
                  <div
                    key={t.range}
                    className={cn(
                      "grid grid-cols-[90px_1fr] gap-3 p-2.5 text-xs",
                      i > 0 && "border-t border-border/60",
                    )}
                  >
                    <div className={cn("font-mono font-semibold rounded px-1.5 py-0.5 text-center h-fit", tone)}>
                      {t.range}
                    </div>
                    <div>
                      <div className="font-semibold">{t.label}</div>
                      <div className="text-muted-foreground leading-snug mt-0.5">{t.meaning}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section>
            <h3 className="font-semibold mb-1.5">4. Per-constituent variant</h3>
            <p className="text-muted-foreground text-xs leading-relaxed">
              Individual tickers use a blended score: 60% inception-anchored
              return + 40% trailing-24H move, each clamped at ±20% before the
              blend, then scaled with the same formula. This anchors the reading
              to the longer trend while still reacting to today's print.
            </p>
          </section>

          <p className="text-[11px] text-muted-foreground italic">
            The gauge is a directional summary of live index return — not a
            probability, forecast, or investment recommendation.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default SipSentimentGauge;
