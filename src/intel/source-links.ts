/* Original-article reading for Infiniti Briefings: extracts readable text plus the outbound links the
   original article itself cites (never the publisher's own pages), and limits the rewrite to at most
   MAX_BODY_LINKS of those links so posts can link onward without promoting the publisher. */
export const MAX_BODY_LINKS = 2;

const host = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, "").toLowerCase(); } catch { return ""; } };
/** Same site: equal hosts or one is a subdomain of the other (news.example.com vs example.com). */
const sameSite = (a: string, b: string) => !!a && !!b && (a === b || a.endsWith("." + b) || b.endsWith("." + a));
const SKIP = /(^|\.)(facebook|twitter|x|linkedin|instagram|t|youtube|tiktok|reddit|whatsapp|telegram|pinterest)\.(com|me|org)$|^(t\.co|bit\.ly|lnkd\.in)$/;

const decode = (s: string) => s.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&rsquo;|&#8217;/g, "'").replace(/&#8220;|&#8221;|&ldquo;|&rdquo;/g, '"');

export type SourceLink = { url: string; text: string };

/** Readable body text and cited outbound links from an article's HTML. */
export function extractArticle(html: string, articleUrl: string): { text: string; links: SourceLink[] } {
  const publisher = host(articleUrl);
  const body = (html.match(/<article[\s\S]*?<\/article>/i)?.[0] ?? html.match(/<main[\s\S]*?<\/main>/i)?.[0] ?? html)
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
  return { text: text.slice(0, 12_000), links };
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

/** Fetches the original article quickly; failures fall back to the feed summary. */
export async function readOriginal(url: string, timeoutMs = 5000) {
  try {
    const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (compatible; CantonSignals/2.0; +https://canton.w3ai.io)" }, signal: AbortSignal.timeout(timeoutMs) });
    if (!r.ok || !(r.headers.get("content-type") ?? "").includes("html")) return null;
    return extractArticle(await r.text(), url);
  } catch { return null; }
}
