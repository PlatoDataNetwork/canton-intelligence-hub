import { describe, expect, it } from "vitest";
import web from "./web-audit.json";
import geo from "./web-audit-geo.json";
import { buildWebAudit, webAuditPagePath } from "./web-audit-data";

const { filterWebAuditPages, HOMEPAGE_GEO_AUDIT, WEB_AUDIT, webAuditCategories, webAuditChecks, webAuditIssues } = buildWebAudit({ web, geo });

describe("imported Web Audit snapshot", () => {
  it("preserves the supplied December 14 report totals", () => {
    expect(WEB_AUDIT.meta.generated_at).toBe("2026-12-14T17:57:03.166570");
    expect(WEB_AUDIT.meta.pages_analyzed).toBe(16);
    expect(WEB_AUDIT.summary.avg_score).toBe(98);
    expect(WEB_AUDIT.summary.grade).toBe("A");
    expect(WEB_AUDIT.summary.total_issues).toBe(9);
    expect(WEB_AUDIT.summary.total_critical_issues).toBe(0);
    expect(WEB_AUDIT.coverage.urls_declared).toBe(9935);
  });

  it("imports all ten scored categories, forty checks and nine recommendations", () => {
    expect(webAuditCategories).toHaveLength(10);
    expect(webAuditChecks).toHaveLength(40);
    expect(webAuditIssues).toHaveLength(9);
    expect(webAuditCategories.find((category) => category.key === "indexability")?.score).toBe(92);
    expect(webAuditIssues.filter((issue) => issue.priority === "medium")).toHaveLength(1);
    expect(webAuditIssues.filter((issue) => issue.priority === "advisory")).toHaveLength(8);
    expect(webAuditIssues.find((issue) => issue.check_id === "ix.chain")?.pages_affected).toBe(8);
  });

  it("filters and sorts real audited pages without inventing results", () => {
    expect(filterWebAuditPages("", "all")).toHaveLength(16);
    expect(filterWebAuditPages("", "perfect")).toHaveLength(8);
    expect(filterWebAuditPages("", "below")).toHaveLength(8);
    expect(filterWebAuditPages("api-docs", "all")[0]).toMatchObject({ score: 94, redirected_url: "https://canton.w3ai.io/api" });
    expect(filterWebAuditPages("not-a-page", "all")).toHaveLength(0);
    expect(filterWebAuditPages("", "below", "score-asc").every((page) => page.score === 94)).toBe(true);
  });

  it("keeps the separate December 6 GEO score distinct from the web score", () => {
    expect(HOMEPAGE_GEO_AUDIT.timestamp).toBe("2026-12-06T08:44:33.291824+00:00");
    expect(HOMEPAGE_GEO_AUDIT.score).toBe(88);
    expect(HOMEPAGE_GEO_AUDIT.citability.total_score).toBe(61);
    expect(HOMEPAGE_GEO_AUDIT.recommendations).toHaveLength(3);
    expect(HOMEPAGE_GEO_AUDIT.score).not.toBe(WEB_AUDIT.summary.avg_score);
  });

  it("formats root and nested audited paths", () => {
    expect(webAuditPagePath("https://canton.w3ai.io")).toBe("/");
    expect(webAuditPagePath("https://canton.w3ai.io/app/whitepapers")).toBe("/app/whitepapers");
  });
});
