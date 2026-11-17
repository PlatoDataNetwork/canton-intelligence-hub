// @ts-nocheck — imported CIP code, kept close to the source project.
// Article Sentiment score card — rendered inside the Ask CIP drawer.
// Sentiment is produced server-side by the article-summary edge function
// via Lovable AI tool-calling. See the scoring rubric in
// supabase/functions/article-summary/index.ts.
import { useState } from "react";
import {
  Activity,
  ChevronDown,
  ChevronUp,
  Info,
  Loader2,
  Minus,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { Badge } from "@/sip/components/ui/badge";
import { Card, CardContent } from "@/sip/components/ui/card";
import { cn } from "@/sip/lib/utils";

export type ArticleSentiment = {
  score: number; // -100..100
  label: string;
  confidence: number; // 0..100
  positive_drivers: string[];
  negative_drivers: string[];
  rationale: string;
};

interface Props {
  sentiment: ArticleSentiment | null;
  loading: boolean;
}

const toneFor = (score: number) => {
  if (score >= 25) return "bullish";
  if (score <= -25) return "bearish";
  if (score >= 5 || score <= -5) return "mild";
  return "neutral";
};

const ArticleSentimentCard = ({ sentiment, loading }: Props) => {
  const [showLogic, setShowLogic] = useState(false);

  const score = sentiment?.score ?? 0;
  const tone = toneFor(score);
  // Map -100..100 onto a 0-100% bar position.
  const barPct = Math.max(0, Math.min(100, ((score + 100) / 200) * 100));

  const toneClasses: Record<string, string> = {
    bullish: "text-emerald-500 border-emerald-500/40 bg-emerald-500/10",
    mild: "text-amber-500 border-amber-500/40 bg-amber-500/10",
    neutral: "text-muted-foreground border-border bg-muted/30",
    bearish: "text-rose-500 border-rose-500/40 bg-rose-500/10",
  };

  const Icon =
    tone === "bullish"
      ? TrendingUp
      : tone === "bearish"
        ? TrendingDown
        : tone === "neutral"
          ? Minus
          : Activity;

  return (
    <Card className="border-border/60 bg-card">
      <CardContent className="space-y-3 p-4">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-primary" />
          <span className="text-xs font-semibold uppercase tracking-wider text-primary">
            Article Sentiment
          </span>
          {loading && (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
          )}
          <button
            type="button"
            onClick={() => setShowLogic((v) => !v)}
            className="ml-auto inline-flex items-center gap-1 text-[10px] uppercase tracking-wider text-muted-foreground hover:text-foreground"
            aria-expanded={showLogic}
          >
            <Info className="h-3 w-3" /> How it's scored
            {showLogic ? (
              <ChevronUp className="h-3 w-3" />
            ) : (
              <ChevronDown className="h-3 w-3" />
            )}
          </button>
        </div>

        {loading && !sentiment ? (
          <div className="space-y-2">
            <div className="h-3 w-1/3 animate-pulse rounded bg-muted" />
            <div className="h-2 w-full animate-pulse rounded-full bg-muted" />
            <div className="h-3 w-2/3 animate-pulse rounded bg-muted" />
          </div>
        ) : !sentiment ? (
          <p className="text-xs text-muted-foreground">
            No sentiment score available for this article.
          </p>
        ) : (
          <>
            <div className="flex items-end justify-between gap-3">
              <div className="flex items-center gap-2">
                <Icon className={cn("h-5 w-5", toneClasses[tone].split(" ")[0])} />
                <div>
                  <div
                    className={cn(
                      "text-2xl font-bold tabular-nums leading-none",
                      toneClasses[tone].split(" ")[0],
                    )}
                  >
                    {sentiment.score > 0 ? "+" : ""}
                    {sentiment.score}
                  </div>
                  <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    /100 CIP basket
                  </div>
                </div>
              </div>
              <div className="flex flex-col items-end gap-1">
                <Badge
                  variant="outline"
                  className={cn(
                    "text-[10px] font-semibold uppercase tracking-wider",
                    toneClasses[tone],
                  )}
                >
                  {sentiment.label}
                </Badge>
                <span className="text-[10px] text-muted-foreground">
                  Confidence {sentiment.confidence}%
                </span>
              </div>
            </div>

            {/* -100 ←→ +100 gauge bar */}
            <div className="relative h-2 w-full overflow-hidden rounded-full bg-gradient-to-r from-rose-500/30 via-muted to-emerald-500/30">
              <div
                className="absolute top-1/2 h-3 w-0.5 -translate-y-1/2 bg-foreground/40"
                style={{ left: "50%" }}
                aria-hidden
              />
              <div
                className={cn(
                  "absolute top-1/2 h-4 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full",
                  tone === "bullish"
                    ? "bg-emerald-500"
                    : tone === "bearish"
                      ? "bg-rose-500"
                      : tone === "mild"
                        ? "bg-amber-500"
                        : "bg-muted-foreground",
                )}
                style={{ left: `${barPct}%` }}
                aria-label={`Sentiment ${sentiment.score}`}
              />
            </div>
            <div className="flex justify-between text-[9px] uppercase tracking-wider text-muted-foreground">
              <span>-100 Bearish</span>
              <span>0 Neutral</span>
              <span>+100 Bullish</span>
            </div>

            {sentiment.rationale && (
              <p className="text-xs leading-relaxed text-foreground/90">
                {sentiment.rationale}
              </p>
            )}

            {(sentiment.positive_drivers.length > 0 ||
              sentiment.negative_drivers.length > 0) && (
              <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2">
                {sentiment.positive_drivers.length > 0 && (
                  <div className="rounded-md border border-emerald-500/30 bg-emerald-500/5 p-2">
                    <div className="mb-1 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-emerald-500">
                      <TrendingUp className="h-3 w-3" /> Bullish drivers
                    </div>
                    <ul className="space-y-0.5 text-xs text-foreground/90">
                      {sentiment.positive_drivers.map((d) => (
                        <li key={d} className="flex gap-1.5">
                          <span className="text-emerald-500">+</span>
                          <span>{d}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {sentiment.negative_drivers.length > 0 && (
                  <div className="rounded-md border border-rose-500/30 bg-rose-500/5 p-2">
                    <div className="mb-1 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-rose-500">
                      <TrendingDown className="h-3 w-3" /> Bearish drivers
                    </div>
                    <ul className="space-y-0.5 text-xs text-foreground/90">
                      {sentiment.negative_drivers.map((d) => (
                        <li key={d} className="flex gap-1.5">
                          <span className="text-rose-500">−</span>
                          <span>{d}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {showLogic && (
          <div className="mt-2 rounded-md border border-border/60 bg-muted/30 p-3 text-[11px] leading-relaxed text-muted-foreground">
            <p className="mb-1.5 font-semibold text-foreground">Scoring logic</p>
            <p className="mb-2">
              The AI reads the article and scores its bullish / bearish impact
              on the Saylor Index Protocol basket (MSTR, STRC, STRD, STRK,
              STRF, BTC) on a <strong>-100 to +100</strong> scale.
            </p>
            <ul className="ml-3 list-disc space-y-1">
              <li>
                <strong>40%</strong> factual catalysts — treasury moves,
                dilution, issuance, regulation, debt maturities, BTC price
                action affecting MSTR NAV premium.
              </li>
              <li>
                <strong>30%</strong> read-through to CIP constituents —
                magnitude and directness of the impact.
              </li>
              <li>
                <strong>20%</strong> tone & framing — bullish vs bearish
                language, hedges, FUD.
              </li>
              <li>
                <strong>10%</strong> source credibility & specificity — named
                sources and hard numbers vs speculation.
              </li>
            </ul>
            <p className="mt-2">
              <strong>Bands:</strong> ≥60 Very Bullish · 25–59 Bullish · 5–24
              Mildly Bullish · −4 to +4 Neutral · −5 to −24 Mildly Bearish ·
              −25 to −59 Bearish · ≤−60 Very Bearish.
            </p>
            <p className="mt-1">
              <strong>Confidence</strong> drops when the full article body
              can't be fetched, the piece is opinion-heavy, or the link to
              the CIP basket is indirect.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default ArticleSentimentCard;
