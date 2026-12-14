import webAuditJson from "./web-audit.json";
import geoAuditJson from "./web-audit-geo.json";

export const WEB_AUDIT = webAuditJson;
export const HOMEPAGE_GEO_AUDIT = geoAuditJson;

export const AUDIT_PRIORITIES = ["critical", "high", "medium", "low", "advisory"] as const;
export type AuditPriority = (typeof AUDIT_PRIORITIES)[number];

export type WebAuditIssue = {
  check_id: string | null;
  category: string;
  issue: string;
  issue_description?: string;
  how_to_fix: string[];
  impact?: string;
  effort?: string;
  severity?: string;
  pages_affected: number;
  pages: string[];
  where?: string;
  details?: unknown;
  gain?: { site_health?: number; uncapped?: number };
  priority: AuditPriority;
};

export const webAuditCategories = Object.entries(WEB_AUDIT.categories)
  .filter(([key]) => key !== "advisory")
  .map(([key, category]) => ({
    key,
    name: category.name,
    score: category.avg_score ?? 0,
    rawScore: category.avg_score_raw ?? 0,
    covers: category.covers,
    weight: category.weight,
    pagesOk: "pages_ok" in category ? category.pages_ok : null,
    pagesWithIssues: "pages_with_issues" in category ? category.pages_with_issues : null,
    checks: category.checks.map((check) => ({
      ...check,
      applicable: "applicable" in check && typeof check.applicable === "number" ? check.applicable : 0,
    })),
  }));

export const webAuditChecks = webAuditCategories.flatMap((category) =>
  category.checks.map((check) => ({ ...check, categoryKey: category.key, category: category.name })),
);

export const webAuditIssues: WebAuditIssue[] = AUDIT_PRIORITIES.flatMap((priority) =>
  (WEB_AUDIT.priorities[priority] as unknown as Omit<WebAuditIssue, "priority">[])
    .map((issue) => ({ ...issue, priority })),
);

export function webAuditPagePath(url: string): string {
  const parsed = new URL(url);
  return parsed.pathname === "/" ? "/" : parsed.pathname.replace(/\/$/, "");
}

export function filterWebAuditPages(query: string, score: string, sort = "path") {
  const q = query.trim().toLowerCase();
  const rows = WEB_AUDIT.pages.filter((page) => {
    const matchesQuery = !q || `${page.url} ${page.redirected_url}`.toLowerCase().includes(q);
    const matchesScore = score === "all" || (score === "perfect" ? page.score === 100 : page.score < 100);
    return matchesQuery && matchesScore;
  });
  return rows.sort((a, b) => {
    if (sort === "score-asc") return a.score - b.score || a.url.localeCompare(b.url);
    if (sort === "score-desc") return b.score - a.score || a.url.localeCompare(b.url);
    return webAuditPagePath(a.url).localeCompare(webAuditPagePath(b.url));
  });
}

export function webAuditDate(value: string): string {
  const normalized = /(?:Z|[+-]\d\d:\d\d)$/.test(value) ? value : `${value}Z`;
  return new Date(normalized).toLocaleString("en-US", {
    month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC",
  }) + " UTC";
}
