// @ts-nocheck — imported CIP code, kept close to the source project.
// /community — Live feed pulling BTC + Michael Saylor news in a Twitter-style UI.
import { useMemo, useState } from "react";
import { cn } from "@/sip/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Heart, MessageCircle, Repeat2, ExternalLink, Users, BadgeCheck, LayoutGrid, List, RefreshCw, Loader2, Newspaper, CheckCircle2, AlertTriangle, ChevronDown, ChevronUp, Clock, Activity, Coins, LineChart, Gauge, TrendingUp, TrendingDown } from "lucide-react";
import { useSipSnapshot } from "@/sip/hooks/useSipSnapshot";
import sipDailyHistory from "@/sip/data/sipDailyHistory.json";
import MiniSparkline from "@/sip/components/community/MiniSparkline";
import SipStatCardsRow from "@/sip/components/community/SipStatCardsRow";
import type { SipStatTicker } from "@/sip/hooks/useSipStatCards";
import { sipTickerInceptionPct, sipConstituentSentimentScore, sipSentimentLabel } from "@/sip/lib/sipIndex";
// X (Twitter) integration removed — feed is sourced exclusively from the You.com news API.
import Navbar from "@/sip/components/Navbar";
import {
  brandedFallback,
  publisherFavicon,
  isFullBleedFallback,
  publisherXUrl,
  genericFallback,
} from "@/sip/lib/feedFallback";
import { Card, CardContent } from "@/sip/components/ui/card";
import { Badge } from "@/sip/components/ui/badge";
import { Button } from "@/sip/components/ui/button";
import AskSipDrawer, { type AskSipArticle } from "@/sip/components/intelligence/AskSipDrawer";
import sipIconUrl__a from "@/sip/assets/sip-flower.png.asset.json"; const sipIconUrl = sipIconUrl__a.url;
import saylorHero__a from "@/sip/assets/saylor-2028-hero.jpg.asset.json"; const saylorHero = saylorHero__a.url;
import sipLogoThumb__a from "@/sip/assets/sip-logo-thumbnail.png.asset.json"; const sipLogoThumb = sipLogoThumb__a.url;

// Publishers that should default to a custom image instead of the generic
// placeholder when no article thumbnail is available.
const isDailyPolitical = (tweet: { author?: string; handle?: string; url?: string }) => {
  const t = `${tweet.author ?? ""} ${tweet.handle ?? ""} ${tweet.url ?? ""}`.toLowerCase();
  return t.includes("dailypolitical");
};

const XLogo = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 1200 1227" aria-hidden="true" className={className} fill="currentColor">
    <path d="M714.163 519.284 1160.89 0H1055.03L667.137 450.887 357.328 0H0l468.492 681.821L0 1226.37h105.866l409.625-476.152 327.181 476.152H1200L714.137 519.284h.026ZM569.165 687.828l-47.468-67.894L144.011 79.694h162.604l304.797 435.991 47.468 67.894 396.2 566.721H892.476L569.165 687.854v-.026Z" />
  </svg>
);

const PublisherAvatar = ({ tweet }: { tweet: FeedItem }) => {
  const branded = brandedFallback(tweet.url, tweet.author, tweet.handle);
  const logo = branded ?? publisherFavicon(tweet.url);
  const [errored, setErrored] = useState(false);
  const showFallback = !logo || (errored && !branded);
  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary overflow-hidden">
      {!showFallback ? (
        <img
          src={branded ?? logo!}
          alt={tweet.author}
          loading="lazy"
          className="h-7 w-7 rounded-sm object-contain"
          onError={() => setErrored(true)}
        />
      ) : (
        <span>{tweet.author.charAt(0)}</span>
      )}
    </div>
  );
};

export type FeedItem = {
  id: string;
  author: string;
  handle: string;
  verified?: boolean;
  date: string;
  content: string;
  url: string;
  tweet_url?: string;
  article_url?: string;
  image?: string | null;
  topics: string[];
  likes: number;
  retweets: number;
  replies: number;
  source?: "twitter" | "news";
};

export const TOPICS = ["All", "Bitcoin", "Saylor", "Strategy", "MSTR", "STRC", "STRD", "STRK", "STRF"] as const;
export type Topic = (typeof TOPICS)[number];

const compactNumber = (n: number) =>
  Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(n);

const timeAgo = (iso: string) => {
  const diff = Date.now() - new Date(iso).getTime();
  const d = Math.floor(diff / 86400000);
  if (d > 0) return `${d}d`;
  const h = Math.floor(diff / 3600000);
  if (h > 0) return `${h}h`;
  const m = Math.floor(diff / 60000);
  return `${Math.max(1, m)}m`;
};

const formatStamp = (iso: string) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
};


type TagStatus = {
  tag: string;
  source: "cache" | "news" | "empty";
  news_count: number;
  error?: string;
};

type IntegrationStatus = {
  provider: "you.com";
  api_key_configured: boolean;
  news_count: number;
  ok: boolean;
  error: string | null;
  tags: TagStatus[];
};

type FeedResponse = { items: FeedItem[]; integration?: IntegrationStatus };

export async function fetchFeed(topic: Topic): Promise<FeedResponse> {
  const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/community-feed?topic=${encodeURIComponent(topic)}`;
  const r = await fetch(url, {
    headers: {
      apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
      Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
    },
  });
  if (!r.ok) throw new Error(`Feed unavailable (${r.status})`);
  const json = await r.json();
  const rawItems = (json?.items ?? []) as FeedItem[];
  // Strip Coinbase-sourced posts from the CIP Signals feed — publisher
  // guidance excludes Coinbase newsroom/blog content from this surface.
  const items = rawItems.filter((it) => {
    const hay = [it.author, it.handle, it.url, it.article_url, it.tweet_url]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return !hay.includes("coinbase");
  });
  return { items, integration: json?.integration };
}

const Community = () => {
  const [topic, setTopic] = useState<Topic>("MSTR");
  const [view, setView] = useState<"card" | "list">("card");
  const [statusOpen, setStatusOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerArticle, setDrawerArticle] = useState<AskSipArticle | null>(null);

  const askAi = (t: FeedItem) => {
    const [titleLine, ...rest] = t.content.split("\n\n");
    setDrawerArticle({
      url: t.article_url ?? t.url,
      title: titleLine || t.author,
      author: t.author,
      topic: t.topics?.[0],
      snippet: rest.join("\n\n"),
      date: t.date,
    });
    setDrawerOpen(true);
  };

  const { data, isLoading, isFetching, refetch, error } = useQuery({
    queryKey: ["community-feed", topic],
    queryFn: () => fetchFeed(topic),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });

  const items = useMemo(() => data?.items ?? [], [data]);
  const integration = data?.integration;

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="pt-16">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
          {/* Header */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-6"
          >
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-primary">
              <Users className="h-3.5 w-3.5" />
              Community Feed
            </div>
            <h1 className="mt-2 text-3xl font-bold text-foreground sm:text-4xl">
              The Saylor Signal Feed
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              A live signal stream tracking{" "}
              <span className="font-semibold text-foreground">Strategy Inc.</span>,{" "}
              <span className="font-semibold text-foreground">Bitcoin</span>,{" "}
              <span className="font-semibold text-foreground">Michael Saylor</span>,{" "}
              <span className="font-semibold text-foreground notranslate">MSTR</span>,{" "}
              <span className="font-semibold text-foreground notranslate">STRC</span>,{" "}
              <span className="font-semibold text-foreground notranslate">STRD</span>,{" "}
              <span className="font-semibold text-foreground notranslate">STRK</span>,{" "}
              <span className="font-semibold text-foreground notranslate">STRF</span>.
            </p>
          </motion.div>

          {/* Sticky header: filters + live stat cards */}
          <div className="-mx-4 mb-6 border-b border-border/60 bg-background/95 px-4 py-3 sm:-mx-6 sm:px-6">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                {TOPICS.map((t) => (
                  <Button
                    key={t}
                    size="sm"
                    variant={topic === t ? "default" : "outline"}
                    onClick={() => setTopic(t)}
                    className="rounded-full"
                  >
                    {t}
                  </Button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => refetch()}
                  disabled={isFetching}
                  className="rounded-full gap-1.5"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`} />
                  Refresh
                </Button>
                <div className="inline-flex rounded-full border border-border/60 p-1">
                  <Button
                    size="sm"
                    variant={view === "card" ? "default" : "ghost"}
                    onClick={() => setView("card")}
                    className="rounded-full gap-1.5"
                  >
                    <LayoutGrid className="h-3.5 w-3.5" /> Cards
                  </Button>
                  <Button
                    size="sm"
                    variant={view === "list" ? "default" : "ghost"}
                    onClick={() => setView("list")}
                    className="rounded-full gap-1.5"
                  >
                    <List className="h-3.5 w-3.5" /> List
                  </Button>
                </div>
              </div>
            </div>
            <SipStatCardsRow allTickers />
          </div>



          {isLoading ? (
            <div className="flex items-center justify-center gap-2 py-20 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading the feed…
            </div>
          ) : error ? (
            <div className="rounded-xl border border-destructive/40 bg-destructive/5 p-6 text-sm text-destructive">
              Feed unavailable. Please try again.
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-xl border border-border/60 bg-muted/20 p-10 text-center text-sm text-muted-foreground">
              No posts found for <span className="font-semibold">{topic}</span> right now.
            </div>
          ) : view === "card" ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((tweet) => (
                <FeedCard key={tweet.id} tweet={tweet} onAskAi={askAi} />
              ))}
            </div>
          ) : (
            <div className="flex flex-col divide-y divide-border/60 rounded-xl border border-border/60">
              {items.map((tweet) => (
                <FeedRow key={tweet.id} tweet={tweet} onAskAi={askAi} />
              ))}
            </div>
          )}

          <p className="mt-8 text-[11px] text-muted-foreground">
            Live feed · Aggregated from public news + social signals. Engagement metrics are illustrative — open the original post for live counts.
          </p>
        </div>
      </main>
      <AskSipDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        article={drawerArticle}
      />
    </div>
  );
};

const TICKER_TOPICS = new Set(["MSTR", "STRC", "STRD", "STRK", "STRF", "BTC"]);



export const FeedCard = ({ tweet, onAskAi }: { tweet: FeedItem; onAskAi: (t: FeedItem) => void }) => {
  const [title, ...rest] = tweet.content.split("\n\n");
  const body = rest.join("\n\n");
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
      <Card className="h-full border-border/60 transition-colors hover:border-primary/40">
        <CardContent className="flex h-full flex-col gap-3 p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <PublisherAvatar tweet={tweet} />
              <div className="leading-tight">
                <div className="flex items-center gap-1 text-sm font-semibold text-foreground">
                  {tweet.author}
                  {tweet.verified && <BadgeCheck className="h-3.5 w-3.5 text-primary" />}
                </div>
                <div className="text-xs text-muted-foreground notranslate">
                  @{tweet.handle}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 text-muted-foreground">
              {tweet.handle && !tweet.tweet_url && (
                <a
                  href={publisherXUrl(tweet.url)}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-foreground"
                  aria-label="Open publication X feed"
                  title="Open publication X feed"
                  onClick={(e) => e.stopPropagation()}
                >
                  <XLogo className="h-4 w-4" />
                </a>
              )}
              {tweet.tweet_url && (
                <a
                  href={tweet.tweet_url}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-foreground"
                  aria-label="Open original X post"
                  title="Open original X post"
                  onClick={(e) => e.stopPropagation()}
                >
                  <XLogo className="h-4 w-4" />
                </a>
              )}
              {tweet.article_url && (
                <a
                  href={tweet.article_url}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-foreground"
                  aria-label="Open source article"
                  title="Open source article"
                  onClick={(e) => e.stopPropagation()}
                >
                  <Newspaper className="h-4 w-4" />
                </a>
              )}
              {!tweet.tweet_url && !tweet.article_url && (
                <a
                  href={tweet.url}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-foreground"
                  aria-label="Open source"
                >
                  <ExternalLink className="h-4 w-4" />
                </a>
              )}
            </div>
          </div>

          <div className="flex-1 space-y-1.5">
            <p className="text-sm font-semibold leading-snug text-foreground">{title}</p>
            {body && (
              <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">{body}</p>
            )}
          </div>

          {(() => {
            const branded = brandedFallback(tweet.url, tweet.author, tweet.handle);
            const defaultImg = isDailyPolitical(tweet) ? sipLogoThumb : genericFallback;
            const bodyImg = tweet.image ?? branded ?? defaultImg;
            const isBranded = !tweet.image && !!branded;
            const fullBleed = isBranded && isFullBleedFallback(branded);
            const isFallback = !tweet.image && !branded;
            return (
              <a
                href={tweet.url}
                target="_blank"
                rel="noreferrer"
                className={cn(
                  "overflow-hidden rounded-lg",
                  isFallback || (isBranded && !fullBleed)
                    ? "bg-background dark:bg-background"
                    : "bg-muted/30",
                )}
              >

                <img
                  src={bodyImg}
                  alt=""
                  loading="lazy"
                  className={
                    isFallback
                      ? "aspect-video w-full object-contain p-6 transition-transform hover:scale-[1.02]"
                      : isBranded && !fullBleed
                        ? "aspect-video w-full object-contain p-6 transition-transform hover:scale-[1.02]"
                        : "aspect-video w-full object-cover transition-transform hover:scale-[1.02]"
                  }
                  onError={(e) => {
                    const img = e.currentTarget;
                    if (img.dataset.fallback === "1") return;
                    img.dataset.fallback = "1";
                    img.src = defaultImg;
                    img.className =
                      "aspect-video w-full object-contain p-6 transition-transform hover:scale-[1.02]";
                  }}
                />
              </a>
            );
          })()}

          <div className="flex flex-wrap gap-1.5">
            {tweet.topics.map((tp) => (
              <Badge key={tp} variant="secondary" className="text-[10px] font-semibold uppercase tracking-wider">
                {tp}
              </Badge>
            ))}
          </div>

          <div className="mt-1 flex items-center justify-between gap-2 border-t border-border/60 pt-3 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5"><Clock className="h-3.5 w-3.5" />{formatStamp(tweet.date)}</span>
            <Button
              size="sm"
              variant="outline"
              className="group h-7 text-xs gap-1.5 hover:bg-[#F7931A] hover:text-white hover:border-[#F7931A] active:bg-[#E07F0E]"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onAskAi(tweet);
              }}
            >
              <img src={sipIconUrl} alt="" aria-hidden className="w-3.5 h-3.5 transition group-hover:brightness-0 group-hover:invert" /> Ask CIP
            </Button>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
};

const ThumbnailRail = ({ items }: { items: FeedItem[] }) => {
  const visible = items.slice(0, 24);
  if (visible.length === 0) return null;
  return (
    <section className="mb-5" aria-label="News thumbnails — swipe or scroll horizontally">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Quick scroll · Top stories
        </h2>
        <span className="text-[10px] text-muted-foreground/70">Swipe →</span>
      </div>
      <div
        className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-3 sm:-mx-6 sm:px-6 [scrollbar-width:thin] [-ms-overflow-style:none] [&::-webkit-scrollbar]:h-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-border/60"
      >
        {visible.map((tweet) => {
          const branded = brandedFallback(tweet.url, tweet.author, tweet.handle);
          const defaultImg = isDailyPolitical(tweet) ? sipLogoThumb : genericFallback;
          const img = tweet.image ?? branded ?? defaultImg;
          const title = tweet.content.split("\n")[0]?.slice(0, 90) ?? tweet.author;
          return (
            <a
              key={`thumb-${tweet.id}`}
              href={tweet.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group relative flex w-40 shrink-0 snap-start flex-col overflow-hidden rounded-lg border border-border/60 bg-card/60 transition hover:border-primary/60 hover:shadow-md sm:w-48"
              title={title}
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-muted/30">
                <img
                  src={img}
                  alt={tweet.author}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src = genericFallback;
                  }}
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-background/95 via-background/50 to-transparent p-2">
                  <p className="line-clamp-2 text-[11px] font-semibold leading-snug text-foreground">
                    {title}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 px-2 py-1.5 text-[10px] text-muted-foreground">
                <span className="truncate font-medium">{tweet.author}</span>
                <ExternalLink className="ml-auto h-3 w-3 shrink-0 opacity-60 transition group-hover:opacity-100" />
              </div>
            </a>
          );
        })}
      </div>
    </section>
  );
};

const FeedRow = ({ tweet, onAskAi }: { tweet: FeedItem; onAskAi: (t: FeedItem) => void }) => {
  const [title, ...rest] = tweet.content.split("\n\n");
  const body = rest.join("\n\n");
  const primaryHref = tweet.tweet_url ?? tweet.article_url ?? tweet.url;
  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex gap-3 p-4 transition-colors hover:bg-muted/30"
    >
      <PublisherAvatar tweet={tweet} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1 text-sm">
          <span className="font-semibold text-foreground">{tweet.author}</span>
          {tweet.verified && <BadgeCheck className="h-3.5 w-3.5 text-primary" />}
          <span className="text-xs text-muted-foreground notranslate">
            @{tweet.handle}
          </span>
          <span className="ml-auto flex items-center gap-1.5 text-muted-foreground">
            {tweet.tweet_url && (
              <a
                href={tweet.tweet_url}
                target="_blank"
                rel="noreferrer"
                className="hover:text-foreground"
                aria-label="Open original X post"
                title="Open original X post"
              >
                <XLogo className="h-3.5 w-3.5" />
              </a>
            )}
            {tweet.handle && !tweet.tweet_url && (
              <a
                href={publisherXUrl(tweet.url)}
                target="_blank"
                rel="noreferrer"
                className="hover:text-foreground"
                aria-label="Open publication X feed"
                title="Open publication X feed"
              >
                <XLogo className="h-3.5 w-3.5" />
              </a>
            )}
            {tweet.article_url && (
              <a
                href={tweet.article_url}
                target="_blank"
                rel="noreferrer"
                className="hover:text-foreground"
                aria-label="Open source article"
                title="Open source article"
              >
                <Newspaper className="h-3.5 w-3.5" />
              </a>
            )}
          </span>
        </div>
        <a href={primaryHref} target="_blank" rel="noreferrer" className="block">
          <p className="mt-1 text-sm font-semibold text-foreground">{title}</p>
          {body && <p className="line-clamp-2 text-sm text-muted-foreground">{body}</p>}
        </a>
        <div className="mt-2 flex items-center gap-5 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5"><Clock className="h-3.5 w-3.5" />{formatStamp(tweet.date)}</span>
          <div className="flex flex-wrap gap-1">
            {tweet.topics.map((tp) => (
              <Badge key={tp} variant="secondary" className="text-[10px] font-semibold uppercase tracking-wider">
                {tp}
              </Badge>
            ))}
          </div>
          <Button
            size="sm"
            variant="outline"
            className="group ml-auto h-7 text-xs gap-1.5 hover:bg-[#F7931A] hover:text-white hover:border-[#F7931A] active:bg-[#E07F0E]"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onAskAi(tweet);
            }}
          >
            <img src={sipIconUrl} alt="" aria-hidden className="w-3.5 h-3.5 transition group-hover:brightness-0 group-hover:invert" /> Ask CIP
          </Button>
        </div>
      </div>
    </motion.div>
  );
};

const IntegrationPanel = ({
  integration,
  open,
  onToggle,
}: {
  integration: IntegrationStatus;
  open: boolean;
  onToggle: () => void;
}) => {
  const ok = integration.ok;
  const keyMissing = !integration.api_key_configured;
  const Icon = ok ? CheckCircle2 : AlertTriangle;
  const tone = ok
    ? "border-emerald-500/40 bg-emerald-500/5 text-emerald-700 dark:text-emerald-400"
    : "border-amber-500/40 bg-amber-500/5 text-amber-700 dark:text-amber-400";

  let headline: string;
  if (ok) {
    headline = `You.com news feed connected · ${integration.news_count} stories`;
  } else if (keyMissing) {
    headline = "You.com API key not configured — feed unavailable";
  } else if (integration.error) {
    headline = `You.com unavailable — ${integration.error.slice(0, 90)}`;
  } else {
    headline = "You.com returned no stories";
  }

  return (
    <div className={`mb-4 rounded-xl border p-3 text-xs ${tone}`}>
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-center gap-2 text-left"
      >
        <Icon className="h-4 w-4 shrink-0" />
        <span className="flex-1 font-semibold">{headline}</span>
        <span className="text-[10px] uppercase tracking-wider opacity-70">
          {integration.news_count}📰
        </span>
        {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
      </button>

      {open && (
        <div className="mt-3 space-y-2 border-t border-current/20 pt-3 text-foreground/80">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Stat label="Provider" value="You.com" />
            <Stat label="API key" value={integration.api_key_configured ? "Configured" : "Missing"} />
            <Stat label="Stories" value={String(integration.news_count)} />
          </div>

          {integration.error && (
            <div className="rounded-md bg-background/60 p-2 font-mono text-[11px] leading-relaxed text-foreground/80">
              {integration.error}
            </div>
          )}

          <div className="space-y-1">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-foreground/60">
              Per tag
            </div>
            <div className="flex flex-wrap gap-1.5">
              {integration.tags.map((t) => (
                <span
                  key={t.tag}
                  className="inline-flex items-center gap-1 rounded-full bg-background/60 px-2 py-0.5 text-[11px]"
                >
                  <span className="font-semibold">{t.tag}</span>
                  <span className="opacity-70">·</span>
                  <span className="opacity-80">
                    {t.source === "cache" ? "cached" : t.source} · {t.news_count}📰
                  </span>
                </span>
              ))}
            </div>
          </div>

          {!ok && keyMissing && (
            <p className="text-[11px] text-foreground/70">
              Add a <code className="rounded bg-background/60 px-1">YOU_API_KEY</code> secret to enable the news feed.
            </p>
          )}
        </div>
      )}
    </div>
  );
};

const Stat = ({ label, value }: { label: string; value: string }) => (
  <div className="rounded-md bg-background/60 p-2">
    <div className="text-[10px] font-semibold uppercase tracking-wider text-foreground/60">{label}</div>
    <div className="mt-0.5 text-sm font-semibold text-foreground">{value}</div>
  </div>
);

export default Community;
