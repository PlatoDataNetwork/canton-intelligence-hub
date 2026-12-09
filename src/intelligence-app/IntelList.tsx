import { useEffect, useMemo, useState } from "react";
import { ResearchArchive, type ArchiveDoc } from "@/components/dashboard/ResearchArchive";
import { feedSlug } from "@/lib/feed-slug";
import { withFeedPrefix } from "@/lib/feed-stamp";
import { SNAP, type Item } from "./shared";
import { mergeFeedItems, watchFeedItems } from "@/lib/feed-refresh";
import "./intel-app.css";

const KIND: Record<string, string> = { github: "GitHub", muse: "Canton Briefing", search: "Canton Feed", site: "Website" };

export function IntelList() {
  const [items, setItems] = useState<Item[]>(SNAP);
  useEffect(() => {
    return watchFeedItems<Item>((rows, partial) => setItems((current) => partial ? mergeFeedItems(current, rows) : rows));
  }, []);
  const docs = useMemo<ArchiveDoc[]>(() => items.map((i) => ({
    id: i.id, kind: KIND[i.source_type] || i.source_type, date: i.published_at || i.fetched_at || "",
    author: "Canton Signals", source: i.host || "Canton", title: i.title,
    desc: withFeedPrefix(i.description, i.published_at || i.fetched_at),
  })), [items]);
  const slugs = useMemo(() => new Map(items.map((i) => [i.id, feedSlug(i.title)])), [items]);
  return (
    <section className="app-intel">
      <ResearchArchive items={docs} eyebrow="Intelligence Archive" title="Canton Signals." secondary="What companies shipped." lede="The latest from Canton companies, their websites and their public code." head="INTELLIGENCE ARCHIVE" storageKey="app-intel-view" card="feed" feedCols={4} footLabel="Canton Signals" hrefFor={(x) => `/intelligence/${slugs.get(x.id)}`} />
    </section>
  );
}
