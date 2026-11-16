import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { SiteLayout, meta } from "@/components/site/SiteLayout";
import { ResearchArchive, type ArchiveDoc } from "@/components/dashboard/ResearchArchive";
import { feedSlug as slugOf } from "@/lib/feed-slug";
import "@/components/dashboard/dashboard.css";

export const Route = createFileRoute("/intelligence")({
  head: () => meta("Infiniti Intelligence — Canton Open Intelligence", "Infiniti Intelligence: the latest signals from Canton Network companies, their websites and their public code."),
  component: Intelligence,
});

type Item = { id: string; url: string; title: string; description: string | null; host: string | null; source_type: string; published_at: string | null; fetched_at: string | null };
const KIND: Record<string, string> = { github: "GitHub", muse: "Infiniti Briefing", search: "Infiniti Feed", site: "Website" };

function Intelligence() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    fetch("/api/public/feed-items").then((r) => (r.ok ? r.json() : Promise.reject())).then((d) => setItems(d.items || [])).catch(() => setErr(true));
  }, []);
  const docs = useMemo<ArchiveDoc[]>(() => (items || []).map((i) => ({
    id: i.id, kind: KIND[i.source_type] || i.source_type, date: i.published_at || i.fetched_at || "",
    author: "Infiniti Intelligence", source: i.host || "Canton", title: i.title, desc: i.description || "",
  })), [items]);
  const slugs = useMemo(() => new Map((items || []).map((i) => [i.id, slugOf(i.title)])), [items]);
  return (
    <SiteLayout>
      <section className="site-intel">
        {err ? <p className="site-p">The feed is unavailable right now. Please try again shortly.</p>
          : !items ? <p className="site-p">Loading signals…</p>
          : <ResearchArchive items={docs} title="Infiniti Intelligence." lede="The latest from Canton companies, their websites and their public code, free for everyone." head="INTELLIGENCE ARCHIVE" storageKey="feed-view" art="android" hrefFor={(x) => `/feed/${slugs.get(x.id)}`} />}
      </section>
    </SiteLayout>
  );
}
