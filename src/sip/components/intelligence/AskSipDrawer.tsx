// @ts-nocheck — imported CIP code, kept close to the source project.
// Right-side overlay drawer used by /feed and /community when the
// user clicks "Ask CIP" on a feed card. Stacks under the navbar and shows:
//   • Article meta (title, source, link)
//   • Live CIPX Index sentiment gauge + $CIP token price (always in sync
//     with /cipx-index and /sip-token via the shared `useSipSnapshot` hook)
//   • AI-generated summary + CIP-flavored analysis (markdown)
import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Loader2, ExternalLink, Sparkles, X, TrendingUp, TrendingDown, Activity, Coins, LineChart, Gauge } from "lucide-react";
import { Sheet, SheetContent } from "@/sip/components/ui/sheet";
import { Badge } from "@/sip/components/ui/badge";
import { Button } from "@/sip/components/ui/button";
import { Card, CardContent } from "@/sip/components/ui/card";
import SipSentimentGauge from "@/sip/components/SipSentimentGauge";
import SipStatCardsRow from "@/sip/components/community/SipStatCardsRow";
import SipIndexMiniChart from "@/sip/components/intelligence/SipIndexMiniChart";
import ArticleSentimentCard, {
  type ArticleSentiment,
} from "@/sip/components/intelligence/ArticleSentimentCard";

import { useSipSnapshot } from "@/sip/hooks/useSipSnapshot";
import {
  sipInceptionReturnPct,
  sipTickerInceptionPct,
  sipConstituentSentimentScore,
  sipSentimentLabel,
} from "@/sip/lib/sipIndex";
import { supabase } from "@/sip/sb";
import { scrubSentimentBlob } from "@/sip/lib/scrubSentimentBlob";
import sipIcon__a from "@/sip/assets/sip-flower.png.asset.json"; const sipIconUrl = "https://project--0010867a-6723-40dc-979c-6835a3042bf7.lovable.app" + sipIcon__a.url; // asset path does not exist on canton.w3ai.io

export type AskSipArticle = {
  url: string;
  title: string;
  author?: string;
  topic?: string;
  snippet?: string;
  date?: string;
};

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  article: AskSipArticle | null;
}

const fmtUsd = (n: number, d = 4) =>
  `$${n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d })}`;

const AskSipDrawer = ({ open, onOpenChange, article }: Props) => {
  const { snap, tokenPrice, sentiment, positive, loading: snapLoading } = useSipSnapshot();
  const [aiLoading, setAiLoading] = useState(false);
  const [markdown, setMarkdown] = useState<string>("");
  const [extractedTitle, setExtractedTitle] = useState<string>("");
  const [articleSentiment, setArticleSentiment] = useState<ArticleSentiment | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !article) return;
    let cancelled = false;
    setAiLoading(true);
    setMarkdown("");
    setExtractedTitle("");
    setArticleSentiment(null);
    setError(null);
    (async () => {
      try {
        const { data, error: fnErr } = await supabase.functions.invoke(
          "article-summary",
          {
            body: {
              url: article.url,
              title: article.title,
              author: article.author,
              topic: article.topic,
              snippet: article.snippet,
            },
          },
        );
        if (cancelled) return;
        if (fnErr) {
          setError(fnErr.message ?? "Failed to summarize article.");
        } else if (data?.error) {
          setError(data.error);
        } else {
          setMarkdown(scrubSentimentBlob(data?.markdown ?? ""));
          if (data?.extractedTitle) setExtractedTitle(data.extractedTitle);
          if (data?.sentiment) setArticleSentiment(data.sentiment as ArticleSentiment);
        }

      } catch (e) {
        if (!cancelled)
          setError(e instanceof Error ? e.message : "Unknown error");
      } finally {
        if (!cancelled) setAiLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, article]);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        // Stacks beneath the fixed 64px navbar.
        className="top-16 h-[calc(100vh-4rem)] w-full sm:max-w-2xl lg:max-w-3xl overflow-y-auto p-0 [&>button]:hidden"
      >
        <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-border bg-background/95 px-4 py-3 backdrop-blur">
          <div className="flex min-w-0 items-start gap-3">
            <img src={sipIconUrl} alt="" aria-hidden className="mt-0.5 h-5 w-5 shrink-0" />
            <div className="min-w-0 space-y-1">
              {article ? (
                <>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {article.topic && <span className="text-primary">{article.topic}</span>}
                    {article.author && (
                      <>
                        {article.topic && <span>·</span>}
                        <span className="truncate">{article.author}</span>
                      </>
                    )}
                    {article.date && !Number.isNaN(new Date(article.date).getTime()) && (
                      <>
                        <span>·</span>
                        <time
                          dateTime={article.date}
                          className="normal-case tracking-normal text-muted-foreground/80"
                        >
                          {new Date(article.date).toLocaleString(undefined, {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                            hour: "numeric",
                            minute: "2-digit",
                          })}
                        </time>
                      </>
                    )}
                  </div>
                  <h2 className="text-sm font-semibold leading-snug text-foreground break-words sm:text-base">
                    {extractedTitle || article.title}
                  </h2>
                  <a
                    href={article.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] text-primary hover:underline"
                  >
                    Open original <ExternalLink className="h-3 w-3" />
                  </a>
                </>
              ) : (
                <span className="text-sm font-semibold uppercase tracking-wider text-primary">
                  Ask CIP
                </span>
              )}
            </div>
          </div>
          <Button
            size="icon"
            variant="ghost"
            className="h-8 w-8 shrink-0"
            onClick={() => onOpenChange(false)}
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>


        <div className="space-y-4 p-4">
          {/* Live stat cards — shared with /community via the central row component. */}
          <SipStatCardsRow ticker="MSTR" includeBtc />

          {/* AI-scored sentiment for the CIP basket based on this article. */}
          <ArticleSentimentCard
            sentiment={articleSentiment}
            loading={aiLoading}
          />

          {/* AI summary + analysis */}

          <Card className="border-border/60 bg-card">
            <CardContent className="p-4">
              <div className="mb-3 flex items-center gap-2">
                <img
                  src={sipIconUrl}
                  alt=""
                  aria-hidden
                  className="h-4 w-4"
                />
                <span className="text-xs font-semibold uppercase tracking-wider text-primary">
                  Summary &amp; Analysis
                </span>
                {aiLoading && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
                )}
              </div>
              {error ? (
                <p className="text-sm text-destructive">{error}</p>
              ) : aiLoading && !markdown ? (
                <div className="space-y-2">
                  <div className="h-3 w-3/4 animate-pulse rounded bg-muted" />
                  <div className="h-3 w-full animate-pulse rounded bg-muted" />
                  <div className="h-3 w-5/6 animate-pulse rounded bg-muted" />
                  <div className="h-3 w-2/3 animate-pulse rounded bg-muted" />
                </div>
              ) : (
                <div
                  className="prose prose-sm max-w-none
                    text-foreground
                    prose-headings:text-primary prose-headings:font-semibold prose-headings:mt-3 prose-headings:mb-1
                    prose-p:text-foreground prose-p:my-1
                    prose-li:text-foreground prose-li:marker:text-primary prose-ul:my-1 prose-ol:my-1 prose-li:my-0.5
                    prose-strong:text-foreground prose-strong:font-semibold
                    prose-em:text-foreground
                    prose-a:text-primary prose-a:no-underline hover:prose-a:underline
                    prose-code:text-foreground prose-code:bg-muted prose-code:px-1 prose-code:rounded
                    prose-blockquote:text-muted-foreground prose-blockquote:border-l-primary"
                >
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {markdown || "_No summary available._"}
                  </ReactMarkdown>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </SheetContent>
    </Sheet>
  );
};

export default AskSipDrawer;
