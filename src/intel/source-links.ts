/* Original-article reading for Infiniti Briefings: extracts readable text plus the outbound links the
   original article itself cites (never the publisher's own pages), and limits the rewrite to at most
   MAX_BODY_LINKS of those links so posts can link onward without promoting the publisher. */
import { untilAborted } from "@/research/publish-run";

export const MAX_BODY_LINKS = 2;

const host = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, "").toLowerCase(); } catch { return ""; } };
/** Same site: equal hosts or one is a subdomain of the other (news.example.com vs example.com). */
const sameSite = (a: string, b: string) => !!a && !!b && (a === b || a.endsWith("." + b) || b.endsWith("." + a));
const SKIP = /(^|\.)(facebook|twitter|x|linkedin|instagram|t|youtube|tiktok|reddit|whatsapp|telegram|pinterest)\.(com|me|org)$|^(t\.co|bit\.ly|lnkd\.in)$/;

const decode = (s: string) => s.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&rsquo;|&#8217;/g, "'").replace(/&#8220;|&#8221;|&ldquo;|&rdquo;/g, '"');

export type SourceLink = { url: string; text: string };

/** Reads the original publication date, preferring structured article metadata. Date-only values are
   anchored at noon UTC so the original calendar date survives conversion to North American timezones. */
export function sourcePublicationDate(html: string): string | null {
  let value = "";
  const visit = (node: unknown) => {
    if (value || !node || typeof node !== "object") return;
    if (Array.isArray(node)) { for (const child of node) visit(child); return; }
    const obj = node as Record<string, unknown>;
    const types = Array.isArray(obj["@type"]) ? obj["@type"] : [obj["@type"]];
    if (types.some((type) => type === "BlogPosting" || type === "Article" || type === "NewsArticle") && typeof obj["datePublished"] === "string") value = obj["datePublished"];
    for (const child of Object.values(obj)) if (!value) visit(child);
  };
  for (const match of html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try { visit(JSON.parse(match[1] ?? "")); } catch { /* Try the next metadata block. */ }
    if (value) break;
  }
  // Some valid pages emit malformed JSON-LD; the field itself is still authoritative.
  if (!value) value = html.match(/["']datePublished["']\s*:\s*["']([^"']+)["']/i)?.[1] ?? "";
  if (!value) return null;
  const dateOnly = value.match(/^\d{4}-\d{2}-\d{2}$/);
  const candidate = dateOnly ? `${value}T12:00:00.000Z` : value;
  const time = Date.parse(candidate);
  return Number.isFinite(time) ? new Date(time).toISOString() : null;
}

/** Readable body text, cited outbound links and original publication date from an article's HTML. */
export function extractArticle(html: string, articleUrl: string): { text: string; links: SourceLink[]; published_at: string | null } {
  const publisher = host(articleUrl);
  // Many publishers use nested <article> elements for related-story cards. Prefer the page's main
  // content and remove those cards so a short recommendation never replaces the original article.
  const body = (html.match(/<main[\s\S]*?<\/main>/i)?.[0] ?? html.match(/<article[\s\S]*?<\/article>/i)?.[0] ?? html)
    .replace(/<article\b[^>]*class=["'][^"']*related[^"']*["'][^>]*>[\s\S]*?<\/article>/gi, " ")
    .replace(/<(script|style|nav|header|footer|form|svg|noscript|aside)[\s\S]*?<\/\1>/gi, " ");
  const links: SourceLink[] = [];
  const seen = new Set<string>();
  for (const m of body.matchAll(/<a\s[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    let url: string;
    try { url = new URL(decode(m[1] ?? ""), articleUrl).href; } catch { continue; }
    const h = host(url), text = decode((m[2] ?? "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
    if (!url.startsWith("https://") || sameSite(h, publisher) || SKIP.test(h) || text.length < 3 || seen.has(url)) continue;
    seen.add(url); links.push({ url, text: text.slice(0, 120) });
    if (links.length >= 12) break;
  }
  const text = decode(body.replace(/<\/(p|div|li|h\d)>|<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, " "))
    .replace(/[ \t]+/g, " ").replace(/\n\s*\n\s*(\n\s*)+/g, "\n\n").trim();
  return { text: text.slice(0, 12_000), links, published_at: sourcePublicationDate(html) };
}

/** Keeps at most MAX_BODY_LINKS Markdown links whose URL the original article cited; all others become plain text. */
export function limitBodyLinks(body: string, allowed: SourceLink[], articleUrl: string): string {
  const ok = new Set(allowed.map((l) => l.url));
  const publisher = host(articleUrl);
  let kept = 0;
  const used = new Set<string>();
  return body
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, (_, label: string, url: string) => {
      if (ok.has(url) && !sameSite(host(url), publisher) && !used.has(url) && kept < MAX_BODY_LINKS) { kept++; used.add(url); return `[${label}](${url})`; }
      return label;
    })
    .replace(/(?<!\]\()\bhttps?:\/\/[^\s)]+/g, "").replace(/[ \t]{2,}/g, " ");
}

/** Less readable text than this is not an article. */
export const MIN_ARTICLE_CHARS = 400;
/** Publisher answers that will not change: the page is given up after the first try. */
const PERMANENT_STATUS = new Set([401, 402, 403, 404, 410, 451]);
export type OriginalArticle = ReturnType<typeof extractArticle>;
/** `permanent`: the page will never be readable. Otherwise (429, 5xx, no answer in time, network) a later try may work.
    `status` is the publisher's own answer; it says nothing about the AI account. */
export type OriginalPage = { ok: true; article: OriginalArticle } | { ok: false; permanent: boolean; status?: number };

/** Fetches the original article inside `timeoutMs`, whatever the fetch itself does with the signal. Never throws. */
export async function readOriginal(url: string, timeoutMs = 5000): Promise<OriginalPage> {
  const signal = AbortSignal.timeout(timeoutMs);
  const read = async (): Promise<OriginalPage> => {
    const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (compatible; CantonSignals/2.0; +https://canton.w3ai.io)" }, signal });
    if (!r.ok) return { ok: false, permanent: PERMANENT_STATUS.has(r.status), status: r.status };
    if (!(r.headers.get("content-type") ?? "").includes("html")) return { ok: false, permanent: true, status: r.status };
    const article = extractArticle(await r.text(), url);
    return article.text.length < MIN_ARTICLE_CHARS ? { ok: false, permanent: true, status: r.status } : { ok: true, article };
  };
  try { return await untilAborted(read(), signal); }
  catch { return { ok: false, permanent: false }; }
}
