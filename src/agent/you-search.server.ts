// you.com Web Search API client for the Canton Agent's you_search tool.
// Server-only: reads YOU_API_KEY inside the call (workerd injects env per request).

const ENDPOINT = "https://api.ydc-index.io/v1/search";

export type YouFreshness = "day" | "week" | "month" | "year" | "any";
export type YouExtraction = "snippets" | "highlights" | "full_page";

export type YouResult = {
  title: string;
  url: string;
  snippet: string;
  published: string | null;
  content?: string; // livecrawl markdown, present for highlights / full_page
};

const FRESHNESS: Record<Exclude<YouFreshness, "any">, string> = {
  day: "pd",
  week: "pw",
  month: "pm",
  year: "py",
};

export async function youSearch(opts: {
  query: string;
  count?: number | undefined;
  freshness?: YouFreshness | undefined;
  includeDomains?: string[] | undefined;
  extraction?: YouExtraction | undefined;
}): Promise<YouResult[]> {
  const key = process.env["YOU_API_KEY"];
  if (!key) throw new Error("you.com search is not configured.");

  const p = new URLSearchParams({
    query: opts.query,
    count: String(Math.min(100, Math.max(1, Math.round(opts.count ?? 10)))),
    safesearch: "moderate",
  });
  if (opts.freshness && opts.freshness !== "any") p.set("freshness", FRESHNESS[opts.freshness]);
  for (const d of (opts.includeDomains ?? []).slice(0, 20)) {
    const host = d.trim().toLowerCase();
    if (/^[a-z0-9.-]+\.[a-z]{2,}$/.test(host)) p.append("include_domains", host);
  }
  // extraction_mode maps to how deep the analyst reads before citing:
  // snippets = fast grounding, highlights = preferred livecrawl, full_page = deep read.
  if (opts.extraction === "highlights") {
    p.set("livecrawl", "preferred");
    p.set("livecrawl_formats", "markdown");
  } else if (opts.extraction === "full_page") {
    p.set("livecrawl", "max");
    p.set("livecrawl_formats", "markdown");
  }

  const res = await fetch(`${ENDPOINT}?${p.toString()}`, {
    headers: { "X-API-Key": key, Accept: "application/json" },
    signal: AbortSignal.timeout(25000),
  });
  if (!res.ok) throw new Error(`you.com search failed (${res.status}).`);
  const data = (await res.json()) as {
    results?: { web?: Record<string, unknown>[]; news?: Record<string, unknown>[] };
  };
  const rows = [
    ...(Array.isArray(data.results?.web) ? data.results.web : []),
    ...(Array.isArray(data.results?.news) ? data.results.news : []),
  ];
  return rows
    .map((r) => {
      const url = String(r["url"] ?? "");
      const snippet = [r["description"], ...(Array.isArray(r["snippets"]) ? (r["snippets"] as unknown[]) : [])]
        .filter(Boolean)
        .map(String)
        .join(" ")
        .slice(0, 600);
      const markdown = typeof r["markdown"] === "string" ? (r["markdown"] as string) : "";
      return {
        title: String(r["title"] ?? url),
        url,
        snippet,
        published: (r["page_age"] ?? r["published"] ?? null) as string | null,
        ...(markdown ? { content: markdown.slice(0, 6000) } : {}),
      };
    })
    .filter((r) => /^https:\/\//.test(r.url));
}
