/* Signals V2 pure helpers: feed parsing, endpoint discovery, canonical URLs, scoring. No I/O. */
import { GATE_CONFIG } from "@/site/story-gate-site";
export type FeedEntry = { url: string; title: string; summary: string; published_at: string | null };
export const CATEGORIES = ["Breaking News", "Institutional Adoption", "Tokenization & RWA", "Canton Network", "Governance & CIP", "Developer & Technology", "Regulatory Intelligence", "Ecosystem & Markets", "Research & Analysis"] as const;
/** Hypernative rewrites retain the original post's date; other rewrites retain their publication time. */
export const articlePublishedAt = (sourceId: string, originalDate: string | null, rewriteDate: string): string | null =>
  sourceId === "hypernative" ? originalDate : rewriteDate;
export type Category = (typeof CATEGORIES)[number];
export type Verification = "Official source" | "Corroborated" | "Single source";

const decode = (s: string) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&amp;/g, "&");
const strip = (s: string) => decode(decode(s)).replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
const tag = (x: string, t: string) => x.match(new RegExp(`<${t}(?:\\s[^>]*)?>([\\s\\S]*?)</${t}>`))?.[1] ?? "";
const iso = (s: string) => { const d = Date.parse(s); return Number.isFinite(d) ? new Date(d).toISOString() : null; };

/** Never collect GitHub: V2 is original reporting only. */
export const isGithub = (u: string) => /(^|\.)github(usercontent)?\.com$|(^|\.)github\.io$/i.test(hostOf(u));
export const hostOf = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return ""; } };

export function canonicalUrl(u: string) {
  try {
    const x = new URL(u); x.hash = "";
    for (const k of [...x.searchParams.keys()]) if (/^(utm_|ref$|fbclid|gclid|mc_)/i.test(k)) x.searchParams.delete(k);
    return (x.origin.replace("://www.", "://") + x.pathname.replace(/\/$/, "") + (x.search || "")).toLowerCase();
  } catch { return u.trim().toLowerCase(); }
}

/** Parses RSS, Atom or JSON Feed; returns [] for anything that isn't a real feed. */
export function parseFeed(body: string, base: string): { kind: "rss" | "atom" | "json" | null; items: FeedEntry[] } {
  const t = body.trimStart();
  const abs = (u: string) => { try { return new URL(u, base).toString(); } catch { return ""; } };
  if (t.startsWith("{")) {
    try {
      const j = JSON.parse(t) as { version?: string; items?: { url?: string; external_url?: string; title?: string; summary?: string; content_text?: string; content_html?: string; date_published?: string }[] };
      if (!String(j.version || "").includes("jsonfeed") || !Array.isArray(j.items)) return { kind: null, items: [] };
      return { kind: "json", items: j.items.map((i) => ({ url: abs(i.url || i.external_url || ""), title: strip(i.title || ""), summary: strip(i.summary || i.content_text || i.content_html || "").slice(0, 800), published_at: i.date_published ? iso(i.date_published) : null })).filter(ok) };
    } catch { return { kind: null, items: [] }; }
  }
  if (/<rss[\s>]|<rdf:RDF/i.test(t)) {
    return { kind: "rss", items: [...t.matchAll(/<item[\s>]([\s\S]*?)<\/item>/g)].map(([, x]) => ({ url: abs(strip(tag(x!, "link")) || strip(tag(x!, "guid"))), title: strip(tag(x!, "title")), summary: strip(tag(x!, "description")).slice(0, 800), published_at: iso(strip(tag(x!, "pubDate") || tag(x!, "dc:date"))) })).filter(ok) };
  }
  if (/<feed[\s>]/i.test(t)) {
    return { kind: "atom", items: [...t.matchAll(/<entry[\s>]([\s\S]*?)<\/entry>/g)].map(([, x]) => ({ url: abs(x!.match(/<link[^>]*rel="alternate"[^>]*href="([^"]+)"/)?.[1] || x!.match(/<link[^>]*href="([^"]+)"/)?.[1] || ""), title: strip(tag(x!, "title")), summary: strip(tag(x!, "summary") || tag(x!, "content")).slice(0, 800), published_at: iso(strip(tag(x!, "published") || tag(x!, "updated"))) })).filter(ok) };
  }
  return { kind: null, items: [] };
}
/** Sitemap endpoint for sites without a feed: the URL fragment names the path prefix to keep (e.g. sitemap.xml#/insights/blog/). */
export function parseSitemap(body: string, base: string): FeedEntry[] {
  if (!/<urlset[\s>]/i.test(body)) return [];
  let prefix = "/";
  try { prefix = decodeURIComponent(new URL(base).hash.slice(1)) || "/"; } catch { /* keep root */ }
  return [...body.matchAll(/<url>([\s\S]*?)<\/url>/g)].map(([, x]) => {
    const url = strip(tag(x!, "loc"));
    let path = ""; try { path = new URL(url).pathname; } catch { /* skip */ }
    const slug = path.slice(prefix.length).replace(/\/$/, "");
    const title = slug.replace(/-+/g, " ").replace(/^./, (c) => c.toUpperCase());
    return { url, title, summary: "", published_at: iso(strip(tag(x!, "lastmod"))), _ok: path.startsWith(prefix) && slug.length > 0 && !slug.includes("/") };
  }).filter((i) => i._ok).map(({ _ok, ...i }) => i).filter(ok);
}
const ok = (i: FeedEntry) => i.url.startsWith("http") && !!i.title;

/** Feed addresses the page itself advertises, then common conventions to test. Never trusted until parsed. */
export function feedCandidates(html: string, site: string) {
  const out = new Set<string>();
  for (const m of html.matchAll(/<link\b[^>]*>/gi)) {
    const l = m[0];
    if (!/rel=["']?alternate/i.test(l) || !/type=["']?application\/(rss|atom|feed)\+(xml|json)|application\/json/i.test(l)) continue;
    const href = l.match(/href=["']([^"']+)["']/i)?.[1];
    if (href) { try { out.add(new URL(href, site).toString()); } catch { /* skip */ } }
  }
  for (const p of ["/feed", "/rss.xml", "/blog/rss.xml", "/news/rss.xml", "/feed.xml", "/atom.xml", "/blog/feed"]) { try { out.add(new URL(p, site).toString()); } catch { /* skip */ } }
  return [...out].filter((u) => !isGithub(u)).slice(0, 8);
}

/** Keyword pre-filter so only plausibly Canton-related items reach the AI. */
export const CANTON_RX = /\bcanton\b|\bdaml\b|digital asset|global synchronizer|\bsplice\b|tokeni[sz]|real[- ]world asset|\brwa\b|settlement|on-?chain|blockchain|stablecoin|custody|distributed ledger|\bdlt\b/i;

/** Sources whose every post is rewritten and published, even when it is not about Canton. */
export const FULL_COVERAGE = new Set(["hypernative"]);
export type CollectionSource = { id: string; priority?: string; category?: string };
/** Keep canton-only sources on the publishing network rule; every other source keeps the broad collection rule. */
export function keepsItem(source: CollectionSource, item: Pick<FeedEntry, "title" | "summary">): boolean {
  if (source.category === "canton-only") return GATE_CONFIG.network.test(item.title) || GATE_CONFIG.network.test(item.summary);
  return source.priority === "P0" || FULL_COVERAGE.has(source.id) || CANTON_RX.test(`${item.title} ${item.summary}`);
}

const STOP = new Set("the a an and or of to in on for with by at from is are as its new this that be has have will canton network".split(" "));
export const titleWords = (t: string) => new Set(t.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w.length > 3 && !STOP.has(w)));

/** Corroborated = another source's headline shares 3+ significant words. Official P0 sources outrank that. */
export function verificationOf(priority: string, title: string, others: { title: string; source_id: string }[], sourceId: string): Verification {
  if (priority === "P0") return "Official source";
  const w = titleWords(title);
  const hit = others.some((o) => o.source_id !== sourceId && [...titleWords(o.title)].filter((x) => w.has(x)).length >= 3);
  return hit ? "Corroborated" : "Single source";
}

/** No editor approval: every relevant article publishes directly (owner decision). */
export const needsReview = (_impact: string, _v: Verification) => false;
