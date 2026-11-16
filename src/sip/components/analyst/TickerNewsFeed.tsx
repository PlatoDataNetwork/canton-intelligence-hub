// @ts-nocheck — imported SIP code, kept close to the source project.
// Embeddable per-ticker news feed. Reuses the SIP Signal Feed data source
// (community-feed edge function) and FeedCard rendering, scoped to a single
// equity ticker (or Bitcoin for BTC).
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Newspaper, RefreshCw } from "lucide-react";
import { Button } from "@/sip/components/ui/button";
import AskSipDrawer, { type AskSipArticle } from "@/sip/components/intelligence/AskSipDrawer";
import { fetchFeed, FeedCard, type FeedItem, type Topic } from "@/sip/pages/Community";

interface Props {
  ticker: string;
}

const TickerNewsFeed = ({ ticker }: Props) => {
  const topic: Topic = (ticker === "BTC" ? "Bitcoin" : ticker) as Topic;
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerArticle, setDrawerArticle] = useState<AskSipArticle | null>(null);

  const { data, isLoading, isFetching, refetch, error } = useQuery({
    queryKey: ["ticker-news-feed", topic],
    queryFn: () => fetchFeed(topic),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });

  const items = useMemo(() => data?.items ?? [], [data]);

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

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-primary">
          <Newspaper className="h-3.5 w-3.5" />
          {ticker} News Feed
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={() => refetch()}
          disabled={isFetching}
          className="gap-1.5 rounded-full"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading {ticker} news…
        </div>
      ) : error ? (
        <div className="rounded-xl border border-destructive/40 bg-destructive/5 p-6 text-sm text-destructive">
          News feed unavailable. Please try again.
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-border/60 bg-muted/20 p-10 text-center text-sm text-muted-foreground">
          No recent stories for <span className="font-semibold">{ticker}</span>.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((t) => (
            <FeedCard key={t.id} tweet={t} onAskAi={askAi} />
          ))}
        </div>
      )}

      <AskSipDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        article={drawerArticle}
      />
    </div>
  );
};

export default TickerNewsFeed;
