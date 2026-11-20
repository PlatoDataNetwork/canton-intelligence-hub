import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { SiteLayout, meta } from "@/components/site/SiteLayout";
import { ResearchArchive, type ArchiveDoc } from "@/components/dashboard/ResearchArchive";
import { feedSlug as slugOf } from "@/lib/feed-slug";
import { withFeedPrefix } from "@/lib/feed-stamp";
import "@/components/dashboard/dashboard.css";
import SNAPSHOT from "@/data/intel-snapshot.json";

export const Route = createFileRoute("/intelligence")({
  head: () => meta("Canton Intelligence — Canton Open Intelligence", "Canton Intelligence: the latest signals from Canton Network companies, their websites and their public code."),
  component: Intelligence,
});

type Item = { id: string; url: string; title: string; description: string | null; host: string | null; source_type: string; published_at: string | null; fetched_at: string | null };
const KIND: Record<string, string> = { github: "GitHub", muse: "Canton Briefing", search: "Canton Feed", site: "Website" };

function Intelligence() {
  const [items, setItems] = useState<Item[]>(SNAPSHOT as Item[]);
  useEffect(() => {
    fetch("/api/public/feed-items").then((r) => (r.ok ? r.json() : Promise.reject())).then((d) => { if (d.items?.length) setItems(d.items); }).catch(() => {});
  }, []);
  const docs = useMemo<ArchiveDoc[]>(() => (items || []).map((i) => ({
    id: i.id, kind: KIND[i.source_type] || i.source_type, date: i.published_at || i.fetched_at || "",
    author: "Canton Signals", source: i.host || "Canton", title: i.title,
    desc: withFeedPrefix(i.description, i.published_at || i.fetched_at),
  })), [items]);
  const slugs = useMemo(() => new Map((items || []).map((i) => [i.id, slugOf(i.title)])), [items]);
  return (
    <SiteLayout>
      <section className="site-page-head">
        <div className="site-eyebrow">Intelligence</div>
        <h1 className="site-h1" style={{ textAlign: "left" }}>Canton, tracked<br /><em>as it happens.</em></h1>
        <p className="site-p">The latest from Canton companies, their websites and their public code, free for everyone.</p>
      </section>
      <section className="site-intel">
        {<ResearchArchive items={docs} title="Canton Intelligence." lede="The latest from Canton companies, their websites and their public code, free for everyone." head="INTELLIGENCE ARCHIVE" storageKey="feed-view" card="feed" feedCols={4} bodyLines={5} hideTitle footLabel="Canton Signals" hrefFor={(x) => `/intelligence/${slugs.get(x.id)}`} />}
      </section>
    </SiteLayout>
  );
}
