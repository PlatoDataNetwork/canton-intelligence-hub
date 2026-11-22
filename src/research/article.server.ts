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

export async function scrapeArticle(_url: string): Promise<ReturnType<typeof normaliseArticle>> {
  // External page reading is switched off; only stored articles are served.
  throw new ArticleScrapeError("This signal is not available yet.", 404);
}
