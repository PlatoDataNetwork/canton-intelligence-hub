/* Full-article retrieval for the Canton Signal Feed.
   Uses the project's direct-API Firecrawl connection; never expose its key to the browser. */

export class ArticleScrapeError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ArticleScrapeError";
    this.status = status;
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
  if (!markdown) throw new ArticleScrapeError("The source page did not return a readable article body.", 422);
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

export async function scrapeArticle(url: string) {
  const apiKey = process.env["FIRECRAWL_API_KEY"];
  if (!apiKey) throw new ArticleScrapeError("Full-article retrieval is not configured.", 503);

  const response = await fetch("https://api.firecrawl.dev/v2/scrape", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ url, formats: ["markdown"], onlyMainContent: true, waitFor: 1500 }),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    console.error(`Firecrawl article scrape failed [${response.status}]: ${body.slice(0, 600)}`);
    let providerMessage = body.slice(0, 600);
    try {
      const parsed = JSON.parse(body) as { error?: unknown; message?: unknown };
      providerMessage = text(parsed.error, 600) || text(parsed.message, 600) || providerMessage;
    } catch { /* plain-text provider error */ }
    throw new ArticleScrapeError(`Article source request failed (HTTP ${response.status})${providerMessage ? `: ${providerMessage}` : ""}`, response.status);
  }

  return normaliseArticle(await response.json().catch(() => null), url);
}
