// @ts-nocheck — imported CIP code, kept close to the source project.
// CIP Pulse rail — per-symbol headlines from intelligence_feed.
// Mirrors the look + refresh affordance from the CIP Market Data panel.
import { useCallback, useEffect, useState } from "react";
import { ArrowUpRight, Newspaper, RefreshCw } from "lucide-react";
import { Badge } from "@/sip/components/ui/badge";
import { supabase } from "@/sip/sb";

interface NewsRow {
  id: string;
  title: string;
  url: string;
  source: string | null;
  published_at: string | null;
  topic: string;
}

const TOPICS_FOR_TICKER = (ticker: string): string[] => {
  switch (ticker.toUpperCase()) {
    case "BTC":
      return ["Bitcoin"];
    case "MSTR":
      return ["MicroStrategy", "Michael Saylor", "Strategy", "MSTR"];
    case "STRC":
    case "STRD":
    case "STRK":
    case "STRF":
      return [ticker.toUpperCase(), "Strategy", "MicroStrategy"];
    default:
      return [ticker.toUpperCase(), "Strategy"];
  }
};

interface Props {
  ticker: string;
  limit?: number;
}

const SipPulseRail = ({ ticker, limit = 10 }: Props) => {
  const [news, setNews] = useState<NewsRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const topics = TOPICS_FOR_TICKER(ticker);
    const { data } = await supabase
      .from("intelligence_feed")
      .select("id, title, url, source, published_at, topic")
      .in("topic", topics)
      .order("published_at", { ascending: false, nullsFirst: false })
      .order("fetched_at", { ascending: false })
      .limit(limit);
    setNews((data ?? []) as NewsRow[]);
    setLoading(false);
  }, [ticker, limit]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="relative overflow-hidden rounded-2xl border border-border bg-card p-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/15 text-primary">
            <Newspaper className="h-4 w-4" />
          </div>
          <div>
            <div className="text-xs uppercase tracking-wider text-muted-foreground">
              CIP Pulse
            </div>
            <div className="text-base font-semibold text-foreground notranslate">
              {ticker} feed
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={load}
          disabled={loading}
          className="inline-flex items-center gap-1 rounded-md border border-border bg-background/60 px-2 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground disabled:opacity-60"
          title="Refresh feed"
        >
          <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      <ul className="mt-3 space-y-2 pr-1">
        {loading ? (
          Array.from({ length: 5 }).map((_, i) => (
            <li key={i} className="rounded-lg border border-border bg-background/40 p-3">
              <div className="h-3 w-3/4 animate-pulse rounded bg-muted" />
              <div className="mt-2 h-2.5 w-1/2 animate-pulse rounded bg-muted" />
            </li>
          ))
        ) : news.length === 0 ? (
          <li className="text-sm text-muted-foreground">
            No {ticker} headlines right now.
          </li>
        ) : (
          news.map((n) => (
            <li key={n.id}>
              <a
                href={n.url}
                target="_blank"
                rel="noopener noreferrer"
                className="block rounded-lg border border-border bg-background/40 p-3 transition-colors hover:border-primary/40"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="line-clamp-2 text-sm font-medium text-foreground">
                    {n.title}
                  </span>
                  <ArrowUpRight className="mt-0.5 h-3 w-3 shrink-0 text-muted-foreground" />
                </div>
                <div className="mt-1 flex items-center gap-2 text-[10px] uppercase tracking-wider text-muted-foreground">
                  {n.source && <span>{n.source}</span>}
                  {n.topic && (
                    <Badge
                      variant="outline"
                      className="h-4 border-border/60 px-1 py-0 text-[9px]"
                    >
                      {n.topic}
                    </Badge>
                  )}
                  {n.published_at && (
                    <span className="ml-auto opacity-70">
                      {new Date(n.published_at).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                      })}
                    </span>
                  )}
                </div>
              </a>
            </li>
          ))
        )}
      </ul>
    </div>
  );
};

export default SipPulseRail;
