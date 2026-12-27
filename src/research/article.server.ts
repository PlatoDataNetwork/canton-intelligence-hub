/* Full-article retrieval for the Canton Signal Feed.
   Uses the project's direct-API Firecrawl connection; never expose its key to the browser. */

export class ArticleScrapeError extends Error {
  readonly status: number;
  /** The HTTP status the publisher itself answered with, when the page was refused. Never one of ours or the AI's. */
  readonly publisherStatus: number | undefined;
  constructor(message: string, status: number, publisherStatus?: number) {
    super(message);
    this.name = "ArticleScrapeError";
    this.status = status;
    this.publisherStatus = publisherStatus;
  }
}

type FirecrawlMetadata = {
  title?: unknown;
  description?: unknown;
  language?: unknown;
  sourceURL?: unknown;
  statusCode?: unknown;
  publishedTime?: unknown;
  modifiedTime?: unknown;
  author?: unknown;
};

type FirecrawlDocument = {
  markdown?: unknown;
  metadata?: FirecrawlMetadata;
};

function text(value: unknown, limit: number) {
  return typeof value === "string" ? value.trim().slice(0, limit) : "";
}

function httpsUrl(value: unknown, fallback: string) {
  const candidate = text(value, 1500) || fallback;
  try {
    const url = new URL(candidate);
    return url.protocol === "https:" ? url.href : fallback;
  } catch {
    return fallback;
  }
}

/** Keep the article body intact apart from a very large-payload safety ceiling. */
export function normaliseArticle(payload: unknown, requestedUrl: string) {
  const wrapper = (payload && typeof payload === "object" ? payload : {}) as FirecrawlDocument & { data?: FirecrawlDocument };
  const document = wrapper.data && typeof wrapper.data === "object" ? wrapper.data : wrapper;
  const markdown = text(document.markdown, 200_001);
  if (!markdown || markdown.length < 300) throw new ArticleScrapeError("The source page did not return a readable article body.", 422);
  const metadata = document.metadata || {};
  return {
    title: text(metadata.title, 500),
    description: text(metadata.description, 2000),
    language: text(metadata.language, 40),
    sourceUrl: httpsUrl(metadata.sourceURL, requestedUrl),
    statusCode: typeof metadata.statusCode === "number" ? metadata.statusCode : 200,
    publishedTime: text(metadata.publishedTime, 100),
    modifiedTime: text(metadata.modifiedTime, 100),
    author: text(metadata.author, 300),
    markdown: markdown.slice(0, 200_000),
    truncated: markdown.length > 200_000,
  };
}

/* Official Canton publishers are read directly (plain fetch, no scraping service), so their posts can be
   rewritten while third-party page reading stays switched off. */
const OFFICIAL_HOSTS = new Set(["www.canton.network", "canton.network", "cantonnews.org", "www.cantonnews.org"]);
const meta = (html: string, key: string) => html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${key}["'][^>]*content=["']([^"']*)`, "i"))?.[1] ?? "";
const decodeHtml = (s: string) => s.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&rsquo;|&#8217;/g, "'").replace(/&#8220;|&#8221;|&ldquo;|&rdquo;/g, '"');
export function htmlToArticle(html: string, url: string) {
  const body = (html.match(/<article[\s\S]*?<\/article>/i)?.[0] ?? html.match(/<main[\s\S]*?<\/main>/i)?.[0] ?? html)
    .replace(/<(script|style|nav|header|footer|form|svg|noscript)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/gi, "\n\n## $1\n\n").replace(/<li[^>]*>/gi, "\n- ").replace(/<\/(p|div|li|ul|ol|br)>|<br\s*\/?>/gi, "\n");
  const markdown = decodeHtml(body.replace(/<[^>]+>/g, " ")).replace(/[ \t]+/g, " ").replace(/\n\s*\n\s*(\n\s*)+/g, "\n\n").trim();
  return normaliseArticle({ markdown, metadata: { title: decodeHtml(meta(html, "og:title") || html.match(/<title>([^<]*)/i)?.[1] || ""), description: decodeHtml(meta(html, "og:description") || meta(html, "description")), language: "en", sourceURL: url, statusCode: 200, publishedTime: meta(html, "article:published_time"), author: meta(html, "author") } }, url);
}

/** `limit` is the caller's own time limit; without one a read ends after 10 seconds. */
export async function scrapeArticle(url: string, limit?: AbortSignal): Promise<ReturnType<typeof normaliseArticle>> {
  let host = ""; try { host = new URL(url).hostname; } catch { /* invalid */ }
  if (OFFICIAL_HOSTS.has(host)) {
    const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (compatible; CantonSignals/1.0)" }, signal: limit ?? AbortSignal.timeout(10_000) });
    if (!r.ok) throw new ArticleScrapeError(`The publisher returned ${r.status}.`, 502, r.status);
    return htmlToArticle(await r.text(), url);
  }
  // Third-party publishers (crypto outlets, company sites) are read with a plain fetch too — still no
  // paid scraping service — so their stories can be summarised with attribution.
  if (!/^https:/.test(url)) throw new ArticleScrapeError("This signal is not available yet.", 404);
  const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36", Accept: "text/html" }, redirect: "follow", signal: limit ?? AbortSignal.timeout(10_000) });
  if (!r.ok) throw new ArticleScrapeError(`The publisher returned ${r.status}.`, 502, r.status);
  const article = htmlToArticle(await r.text(), url);
  if (article.markdown.length < 400) throw new ArticleScrapeError("The publisher page had no readable article.", 422);
  return article;
}
