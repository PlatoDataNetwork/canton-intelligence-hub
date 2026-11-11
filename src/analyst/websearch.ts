/**
 * Related web and news results from the You.com Search API (POST https://ydc-index.io/v1/search, X-API-Key).
 *
 * Ported from rvlt-infiniti's `src/engine/lib/websearch.ts`, which has been in front of real tickers long
 * enough to have learned what to throw away. The filtering is the valuable part and is kept intact:
 * quote and ticker pages are not articles, one result per URL and at most two per site so a syndication
 * network cannot take over the list, and the automated 13F "Shares Acquired by …" posts are dropped.
 *
 * Changed for the analyst console: the query is the reader's own question rather than "<company> news",
 * so `questionQuery` scopes a free-text question to the company instead of composing a news query.
 *
 * The key is a server secret (YOU_API_KEY, or YDC_API_KEY as the terminal spells it). Without it the
 * panel says so rather than failing.
 */
type Fetch = typeof fetch;

export interface WebHit {
  kind: "news" | "web";
  url: string;
  title: string;
  description: string;
  host: string;
  favicon: string | null;
  thumbnail: string | null;
  age: string | null;
}

export const YOU_URL = "https://ydc-index.io/v1/search";

export const youKey = () =>
  (typeof process !== "undefined"
    ? process.env["YOU_API_KEY"] || process.env["YDC_API_KEY"] || ""
    : ""
  ).trim();

export const youConfigured = () => !!youKey();

interface YouItem {
  url?: string;
  title?: string;
  description?: string;
  snippets?: string[];
  favicon_url?: string;
  thumbnail_url?: string;
  page_age?: string;
}
interface YouResponse {
  results?: { web?: YouItem[]; news?: YouItem[] };
}

const host = (u: string) => {
  try {
    return new URL(u).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
};
const path = (u: string) => {
  try {
    return new URL(u).pathname;
  } catch {
    return "";
  }
};

/** Pages that are not articles: quote and ticker pages, topic hubs, section fronts. */
const NOT_ARTICLE =
  /\/(quote|quotes|symbol|symbols|stocks?|equities|tag|tags|topic|topics|company|companies|markets\/stocks)\/|\/(news|latest)\/?$/i;
export const isArticle = (u: string) => {
  const p = path(u);
  return p.split("/").filter(Boolean).length >= 2 && !NOT_ARTICLE.test(`${p}/`);
};

/** page_age comes without a zone; it is UTC. */
const utc = (age: string | undefined) =>
  age ? (/[zZ]|[+-]\d\d:?\d\d$/.test(age) ? age : `${age}Z`) : null;

const PER_HOST = 2;

/**
 * Automated fund-holdings posts generated from 13F filings, one per fund. Without this they fill the
 * list for any security people actually hold.
 */
const FILLER =
  /\b(shares|stock|stake|position|holdings?)\b.{0,40}\b(acquired|bought|sold|purchased|raised|lowered|boosted|trimmed|increased|decreased|reduced|cut|grown|lifted)\s+by\b|\b(makes|takes|acquires|invests\b.{0,20})\s+new\s+(investment|stake|position)\s+in\b|\bnew\s+(stake|position)\s+in\b.{0,60}\b(acquired|taken|bought)\b/i;
const FILLER_2 =
  /\b(sells|buys|acquires|purchases|trims|adds|boosts|raises|lowers|cuts)\s+[\d,.]+\s+shares\s+(of|in)\b/i;
/** Quote pages whose URL does not say so: "(FGC) Stock, Price, News, Quotes". */
const QUOTE_TITLE = /\bprice\b.{0,25}\bquotes?\b|\bquotes?\b.{0,25}\bstock price\b/i;
export const isFiller = (title: string) =>
  FILLER.test(title) || FILLER_2.test(title) || QUOTE_TITLE.test(title);

const clean = (s: unknown, max: number) =>
  String(s ?? "")
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);

/**
 * Normalises a You.com response into a news-style list: news first, then web results that are articles,
 * newest first, https only, one per URL and at most two per site.
 */
export function parseYou(body: YouResponse, limit = 15): WebHit[] {
  const seen = new Set<string>();
  const out: WebHit[] = [];
  const add = (kind: WebHit["kind"], i: YouItem) => {
    const url = String(i.url ?? "");
    if (!/^https:\/\//i.test(url) || seen.has(url) || (kind === "web" && !isArticle(url))) return;
    const title = clean(i.title, 200);
    if (!title || isFiller(title)) return;
    seen.add(url);
    const h = host(url);
    out.push({
      kind,
      url,
      title,
      host: h,
      description: clean(i.description || i.snippets?.[0], 320),
      favicon: /^https:\/\//i.test(i.favicon_url ?? "")
        ? i.favicon_url!
        : h
          ? `https://you.com/favicon?domain=${encodeURIComponent(h)}&size=128`
          : null,
      thumbnail: /^https:\/\//i.test(i.thumbnail_url ?? "") ? i.thumbnail_url! : null,
      age: utc(i.page_age),
    });
  };
  for (const i of body.results?.news ?? []) add("news", i);
  for (const i of body.results?.web ?? []) add("web", i);
  const t = (h: WebHit) => (h.age ? Date.parse(h.age) || 0 : 0);
  const sorted = [...out].sort((a, b) =>
    a.kind === b.kind ? t(b) - t(a) : a.kind === "news" ? -1 : 1,
  );
  const perHost = new Map<string, number>();
  return sorted
    .filter((h) => {
      const n = perHost.get(h.host) ?? 0;
      perHost.set(h.host, n + 1);
      return n < PER_HOST;
    })
    .slice(0, limit);
}

/**
 * Scope a reader's question to the company. The question carries the intent; the company name and
 * ticker stop a generic question ("where is fee drag hurting my edge?") from returning results about
 * somebody else entirely.
 */
export const questionQuery = (question: string, company: string, ticker: string) => {
  const q = question.replace(/\s+/g, " ").trim().slice(0, 300);
  const subject = `${company} ${ticker}`.trim();
  return q.toLowerCase().includes(company.toLowerCase()) ? q : `${q} ${subject}`;
};

async function call(f: Fetch, key: string, query: string, freshness: string): Promise<WebHit[]> {
  const res = await f(YOU_URL, {
    method: "POST",
    headers: { "X-API-Key": key, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ query, count: 20, freshness, country: "US", safesearch: "moderate" }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`You.com search failed (HTTP ${res.status})`);
  return parseYou((await res.json()) as YouResponse);
}

/**
 * The past month first, then the past year.
 *
 * rvlt searches the past week first because it is answering "what happened lately" for a listed
 * company. This console answers research questions about a company whose filings run to June 30 and
 * whose news flow is a handful of items a month, so a week is usually empty and a month is the useful
 * floor. Four is the same threshold rvlt uses for "enough to be worth showing".
 */
export async function searchWeb(f: Fetch, query: string, key = youKey()): Promise<WebHit[]> {
  if (!key) throw new Error("YOU_API_KEY is not set");
  const month = await call(f, key, query, "month");
  return month.length >= 4 ? month : call(f, key, query, "year");
}
