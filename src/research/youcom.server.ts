/* You.com web search — server-only helper.
   Returns normalised, de-duplicated sources for the research workspace.
   Only ever imported from inside a server route handler body. */

export type ResearchSource = {
  kind: "web" | "news";
  url: string;
  title: string;
  description: string;
  host: string;
  favicon: string;
  age: string;
};

export type YouSearchOptions = {
  count?: number;
  maxPerSite?: number;
  freshness?: string;
  signal?: AbortSignal;
};

const QUOTE_PAGES = /\/(quote|symbol|price|market)\//i;
const AUTO_POSTS = /shares acquired by|insider (trades|purchases)|13-?f filing/i;

function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
}

function canonical(url: string) {
  try {
    const u = new URL(url);
    u.hash = "";
    u.search = "";
    return u.href.replace(/\/$/, "").toLowerCase();
  } catch {
    return url.toLowerCase();
  }
}

type YouItem = {
  url?: string;
  title?: string;
  page_age?: string;
  favicon_url?: string;
  description?: string;
  snippets?: unknown[];
};

function textOf(raw: YouItem) {
  const direct = typeof raw.description === "string" ? raw.description.trim() : "";
  if (direct) return direct;
  const snippets = Array.isArray(raw.snippets) ? raw.snippets : [];
  const first = snippets.find((s) => typeof s === "string" && s.trim());
  return typeof first === "string" ? first.trim() : "";
}

function normalise(raw: unknown, kind: "web" | "news"): ResearchSource | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as YouItem;
  const url = typeof r.url === "string" ? r.url.trim() : "";
  if (!/^https?:\/\//i.test(url)) return null;
  const title = typeof r.title === "string" && r.title.trim() ? r.title.trim() : hostOf(url);
  const age = typeof r.page_age === "string" && r.page_age.trim() ? r.page_age.trim() : "";
  const favicon = typeof r["favicon_url"] === "string" && r["favicon_url"].trim() ? r["favicon_url"].trim() : "";
  return {
    kind,
    url,
    title: title.slice(0, 220),
    description: textOf(r).slice(0, 600),
    host: hostOf(url),
    favicon,
    age,
  };
}

/** One result per URL, at most `maxPerSite` per domain, quote/auto-generated pages dropped. */
export function filterSources(sources: ResearchSource[], maxPerSite = 2): ResearchSource[] {
  const seen = new Set<string>();
  const perHost = new Map<string, number>();
  const out: ResearchSource[] = [];
  for (const s of sources) {
    const key = canonical(s.url);
    if (!s.host || seen.has(key)) continue;
    if (QUOTE_PAGES.test(s.url) || AUTO_POSTS.test(`${s.title} ${s.description}`)) continue;
    const used = perHost.get(s.host) || 0;
    if (used >= maxPerSite) continue;
    seen.add(key);
    perHost.set(s.host, used + 1);
    out.push(s);
  }
  return out;
}

export class SearchUnavailableError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "SearchUnavailableError";
    this.status = status;
  }
}

/** POST https://ydc-index.io/v1/search, merging web + news results. */
export async function searchYou(
  query: string,
  options: YouSearchOptions = {},
): Promise<ResearchSource[]> {
  const apiKey = process.env["YOU_API_KEY"];
  if (!apiKey) {
    throw new SearchUnavailableError("Web search isn't set up. Add a YOU_API_KEY.", 503);
  }
  const count = Math.min(Math.max(options.count ?? 10, 1), 25);
  const maxPerSite = Math.min(Math.max(options.maxPerSite ?? 2, 1), 5);
  const freshness = /^[a-z]+$/i.test(options.freshness ?? "month") ? options.freshness : "month";

  const response = await fetch("https://ydc-index.io/v1/search", {
    method: "POST",
    headers: { "X-API-Key": apiKey, "Content-Type": "application/json" },
    body: JSON.stringify({
      query: query.slice(0, 400),
      num_results: count,
      include_news: true,
      time_range: freshness,
    }),
    signal: options.signal ?? null,
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    console.error(`You.com search failed [${response.status}]: ${body.slice(0, 400)}`);
    const friendly =
      response.status === 429
        ? "Web search is rate-limiting requests. Wait a moment and try again."
        : response.status === 401 || response.status === 403
          ? "Web search rejected the stored key. Check the YOU_API_KEY."
          : `Web search failed (HTTP ${response.status}).`;
    throw new SearchUnavailableError(friendly, response.status);
  }

  const data = (await response.json().catch(() => null)) as {
    results?: { web?: unknown[]; news?: unknown[] };
  } | null;
  const web = Array.isArray(data?.results?.web) ? data.results.web : [];
  const news = Array.isArray(data?.results?.news) ? data.results.news : [];
  const merged = [
    ...web.map((r) => normalise(r, "web")),
    ...news.map((r) => normalise(r, "news")),
  ].filter((s): s is ResearchSource => s !== null);

  return filterSources(merged, maxPerSite);
}
