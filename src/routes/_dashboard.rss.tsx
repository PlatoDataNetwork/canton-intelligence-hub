import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Check, Copy, Rss } from "lucide-react";
import { Button } from "@/components/ui/button";

const FEED = "https://canton.w3ai.io/rss.xml";
const T = "RSS Feed — Canton Signals Signal Feed";
const D = "Subscribe to sourced Canton Network news and Infiniti Briefings from Canton Signals in any RSS reader.";

export const Route = createFileRoute("/_dashboard/rss")({
  head: () => ({
    meta: [{ title: T }, { name: "description", content: D }, { property: "og:title", content: T }, { property: "og:description", content: D }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }],
    links: [{ rel: "canonical", href: "https://canton.w3ai.io/rss" }, { rel: "alternate", type: "application/rss+xml", title: "Canton Signals", href: FEED }],
  }),
  component: RssPage,
});

type Item = { title: string; link: string; date: string; desc: string };

function RssPage() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    fetch("/rss.xml").then((r) => r.text()).then((x) => {
      const doc = new DOMParser().parseFromString(x, "application/xml");
      setItems([...doc.querySelectorAll("item")].slice(0, 20).map((i) => ({ title: i.querySelector("title")?.textContent ?? "", link: (i.querySelector("link")?.textContent ?? "").replace("https://canton.w3ai.io", ""), date: i.querySelector("pubDate")?.textContent ?? "", desc: i.querySelector("description")?.textContent ?? "" })));
    }).catch(() => setItems([]));
  }, []);
  const copy = () => { void navigator.clipboard.writeText(FEED); setCopied(true); setTimeout(() => setCopied(false), 1500); };
  const readers = [["Feedly", `https://feedly.com/i/subscription/feed/${encodeURIComponent(FEED)}`], ["Inoreader", `https://www.inoreader.com/?add_feed=${encodeURIComponent(FEED)}`], ["NewsBlur", `https://www.newsblur.com/?url=${encodeURIComponent(FEED)}`]] as const;
  return (
    <div className="mx-auto max-w-5xl py-6">
      <section className="rounded-xl border border-border bg-card p-6 md:p-8">
        <div className="flex items-center gap-3"><span className="grid size-11 place-items-center rounded-lg border border-primary text-primary"><Rss size={22} /></span><h1 className="text-3xl font-bold tracking-tight">Canton Signals RSS</h1></div>
        <p className="mt-3 max-w-2xl text-muted-foreground">Every new Signal and Infiniti Briefing, straight to your reader. Free, no key needed, updated every 15 minutes.</p>
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <code className="flex-1 min-w-64 rounded-md border border-border bg-background px-3 py-2 text-sm">{FEED}</code>
          <Button onClick={copy}>{copied ? <Check /> : <Copy />}{copied ? "Copied" : "Copy feed URL"}</Button>
          <Button variant="outline" asChild><a href="/rss.xml" target="_blank" rel="noreferrer">Open XML</a></Button>
        </div>
        <div className="mt-4 flex flex-wrap gap-2 text-sm"><span className="text-muted-foreground">Add to:</span>{readers.map(([n, u]) => <a key={n} href={u} target="_blank" rel="noreferrer" className="rounded-md border border-border px-3 py-1 hover:border-primary hover:text-primary">{n}</a>)}</div>
      </section>
      <section className="mt-6">
        <h2 className="mb-3 text-lg font-semibold">Latest in the feed</h2>
        {items === null ? <p className="text-muted-foreground">Loading…</p> : items.length === 0 ? <p className="text-muted-foreground">The feed is unavailable right now.</p> :
          <ul className="divide-y divide-border rounded-xl border border-border bg-card">{items.map((i) => <li key={i.link} className="p-4"><a href={i.link} className="font-medium hover:text-primary">{i.title}</a>{i.date && <p className="mt-1 text-xs text-muted-foreground">{new Date(i.date).toLocaleString("en-US", { timeZone: "America/New_York", dateStyle: "medium", timeStyle: "short" })} EST</p>}{i.desc && <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{i.desc}</p>}</li>)}</ul>}
      </section>
    </div>
  );
}
