// Dashboard (/intelligence) copy of the Intelligence helpers, kept separate from the public site pages.
import { feedSlug } from "@/lib/feed-slug";
import { feedStamp } from "@/lib/feed-stamp";
import SNAPSHOT from "@/lib/published-intel-snapshot";

export type Item = { id: string; url: string; title: string; description: string | null; host: string | null; source_type: string; published_at: string | null; fetched_at: string | null; meta?: { source_name?: string | null; source_url?: string | null; source_links?: { source?: string; url?: string }[] } | null };
export type Article = { markdown: string; sourceUrl?: string; author?: string; truncated?: boolean };

export const SNAP = SNAPSHOT as Item[];
export const KIND: Record<string, string> = { github: "GitHub", muse: "Canton Briefing", search: "News", site: "Website" };
export const findStory = (slug: string) => SNAP.find((i) => feedSlug(i.title || "") === slug) ?? null;
export const articleApi = () => (/(^|\.)w3ai\.io$/.test(location.hostname) ? "https://project--0010867a-6723-40dc-979c-6835a3042bf7.lovable.app" : "") + "/api/public/canton-article";
export const fmt = (d: string | null) => (d ? new Date(d).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : "Date unavailable");

export function topicOf(i: Item) {
  const t = `${i.title} ${i.description || ""}`.toLowerCase();
  if (/sec\b|regulat|commodity|compliance|legal|policy/.test(t)) return "Regulation";
  if (/partner|collaborat|integrat|joins|adopt/.test(t)) return "Partnerships";
  if (/hack|exploit|security|outage|vulnerab|risk/.test(t)) return "Security";
  if (/fund|raise|invest|grant|valuation|acqui/.test(t)) return "Funding";
  if (/launch|release|product|mainnet|pilot|deploy|upgrade|ship/.test(t)) return "Product";
  return "Ecosystem";
}
export const stamp = feedStamp;
