import { useMemo, useState } from "react";
import { AlertTriangle, ArrowRight, Bot, Check, Download, ExternalLink, FileCheck2, Globe2, Search, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  filterWebAuditPages,
  HOMEPAGE_GEO_AUDIT,
  WEB_AUDIT,
  webAuditCategories,
  webAuditChecks,
  webAuditDate,
  webAuditIssues,
  webAuditPagePath,
} from "./web-audit-data";
import "./web-audit.css";

const VIEWS = ["Overview", "Pages", "Checks", "Issues"] as const;
type View = (typeof VIEWS)[number];

function ScoreRing({ score, label, small = false }: { score: number; label: string; small?: boolean }) {
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const value = Math.max(0, Math.min(100, score));
  return <div className={`wa-score-ring${small ? " small" : ""}`}>
    <svg viewBox="0 0 120 120" role="img" aria-label={`${label}: ${score} out of 100`}>
      <circle className="wa-score-track" cx="60" cy="60" r={radius} />
      <circle className="wa-score-value" cx="60" cy="60" r={radius} strokeDasharray={`${(value / 100) * circumference} ${circumference}`} />
    </svg>
    <div><strong>{score}</strong><span>{label}</span></div>
  </div>;
}

function Meter({ value }: { value: number }) {
  return <div className="wa-meter" aria-hidden="true"><i style={{ width: `${Math.max(0, Math.min(100, value))}%` }} /></div>;
}

function download(name: string, body: string, type: string) {
  const url = URL.createObjectURL(new Blob([body], { type }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

function exportPagesCsv() {
  const quote = (value: unknown) => `"${String(value ?? "").replaceAll('"', '""')}"`;
  const rows = [
    ["URL", "Final URL", "HTTP status", "Score", "Grade", ...Object.keys(WEB_AUDIT.pages[0]?.scores ?? {})],
    ...WEB_AUDIT.pages.map((page) => [page.url, page.redirected_url, page.status, page.score, page.grade, ...Object.values(page.scores)]),
  ];
  download("canton-signals-web-audit-pages-2026-12-14.csv", rows.map((row) => row.map(quote).join(",")).join("\n"), "text/csv;charset=utf-8");
}

export function WebAudit() {
  const [view, setView] = useState<View>("Overview");
  const [pageQuery, setPageQuery] = useState("");
  const [pageScore, setPageScore] = useState("all");
  const [pageSort, setPageSort] = useState("path");
  const [selectedUrl, setSelectedUrl] = useState<string | null>(null);
  const [checkCategory, setCheckCategory] = useState("all");
  const [checkState, setCheckState] = useState("all");
  const [issueFilter, setIssueFilter] = useState("all");

  const pages = useMemo(() => filterWebAuditPages(pageQuery, pageScore, pageSort), [pageQuery, pageScore, pageSort]);
  const checks = webAuditChecks.filter((check) =>
    (checkCategory === "all" || check.categoryKey === checkCategory) && (checkState === "all" || check.state === checkState));
  const issues = webAuditIssues.filter((issue) =>
    issueFilter === "all" || (issueFilter === "advisory" ? issue.priority === "advisory" : issue.priority !== "advisory"));
  const selectedPage = WEB_AUDIT.pages.find((page) => page.url === selectedUrl);
  const fixesAvailable = Object.values(WEB_AUDIT.summary.fixes_by_priority).reduce((sum, count) => sum + count, 0);
  const generated = webAuditDate(WEB_AUDIT.meta.generated_at);
  const geoGenerated = webAuditDate(HOMEPAGE_GEO_AUDIT.timestamp);

  const openChecks = (category: string) => {
    setCheckCategory(category);
    setCheckState("all");
    setView("Checks");
  };

  return <div className="web-audit">
    <section className="wa-hero" aria-labelledby="web-audit-title">
      <div className="wa-hero-copy">
        <span className="wa-eyebrow">Technical & on-page intelligence</span>
        <h2 id="web-audit-title">Web Audit.</h2>
        <p>A detailed crawl of Canton Signals covering indexability, metadata, structured data, security and AI readiness.</p>
        <div className="wa-report-meta"><Globe2 /><span>{WEB_AUDIT.meta.domain}</span><span>·</span><span>{generated}</span></div>
      </div>
      <ScoreRing score={WEB_AUDIT.summary.avg_score} label={`Grade ${WEB_AUDIT.summary.grade}`} />
      <div className="wa-hero-kpis">
        <div><span>Pages analysed</span><strong>{WEB_AUDIT.meta.pages_analyzed}</strong><small>{WEB_AUDIT.coverage.urls_declared.toLocaleString("en-US")} sitemap URLs declared</small></div>
        <div><span>Total issues</span><strong>{WEB_AUDIT.summary.total_issues}</strong><small>{WEB_AUDIT.summary.total_critical_issues} critical</small></div>
        <div><span>Fixes available</span><strong>{fixesAvailable}</strong><small>Across scored and advisory items</small></div>
        <div><span>Score range</span><strong>{WEB_AUDIT.summary.score_range.min}–{WEB_AUDIT.summary.score_range.max}</strong><small>All pages received grade A</small></div>
      </div>
    </section>

    <div className="wa-report-bar">
      <p><FileCheck2 /> Imported report · {generated}. This is a dated audit snapshot, not a live rescan.</p>
      <div><Button variant="outline" size="sm" onClick={() => download("canton-signals-web-audit-2026-12-14.json", JSON.stringify(WEB_AUDIT, null, 2), "application/json")}><Download /> Report JSON</Button><Button variant="outline" size="sm" onClick={exportPagesCsv}><Download /> Pages CSV</Button></div>
    </div>

    <nav className="wa-views" role="tablist" aria-label="Web Audit views">
      {VIEWS.map((item) => <Button key={item} variant="ghost" role="tab" id={`web-audit-view-${item}`} aria-selected={view === item} aria-controls="web-audit-view-panel" onClick={() => setView(item)}>{item}{item === "Pages" && <span>{WEB_AUDIT.pages.length}</span>}{item === "Checks" && <span>{webAuditChecks.length}</span>}{item === "Issues" && <span>{webAuditIssues.length}</span>}</Button>)}
    </nav>

    <div id="web-audit-view-panel" role="tabpanel" aria-labelledby={`web-audit-view-${view}`}>
      {view === "Overview" && <div className="wa-view-stack">
        <div className="wa-two-col">
          <section className="wa-panel">
            <div className="wa-panel-head"><div><span className="wa-kicker">Score breakdown</span><h3>Category performance</h3></div><span>{webAuditCategories.length} categories</span></div>
            <div className="wa-category-list">{webAuditCategories.map((category) => <button key={category.key} onClick={() => openChecks(category.key)} className="wa-category-row">
              <div><strong>{category.name}</strong><small>{category.covers}</small></div>
              <div className="wa-category-score"><Meter value={category.score} /><b>{category.score}</b></div>
              <span className="wa-category-pages">{category.pagesWithIssues ? `${category.pagesWithIssues} with issues` : category.pagesOk == null ? "Domain-wide" : "All pages OK"}</span>
              <ArrowRight />
            </button>)}</div>
          </section>
          <div className="wa-side-stack">
            <section className="wa-panel">
              <div className="wa-panel-head"><div><span className="wa-kicker">Domain health</span><h3>Crawl foundation</h3></div><ShieldCheck /></div>
              <div className="wa-health-grid">
                <div><span>HTTPS & security</span><strong>{WEB_AUDIT.domain.security.score}/100</strong><small>{Object.keys(WEB_AUDIT.domain.security.headers.present).length} protective headers found</small></div>
                <div><span>Healthy pages</span><strong>{WEB_AUDIT.domain.site_health.healthy}/{WEB_AUDIT.domain.site_health.total_urls}</strong><small>{WEB_AUDIT.domain.site_health.errors} crawl errors</small></div>
                <div><span>AI crawlers allowed</span><strong>{WEB_AUDIT.domain.ai_crawlability.allowed}/{WEB_AUDIT.domain.ai_crawlability.total_checked}</strong><small>{WEB_AUDIT.domain.ai_crawlability.blocked} blocked</small></div>
                <div><span>robots.txt</span><strong>{WEB_AUDIT.domain.robots_txt.score}/100</strong><small>Sitemap declared · no crawl delay</small></div>
              </div>
            </section>
            <section className="wa-panel">
              <div className="wa-panel-head"><div><span className="wa-kicker">Potential score</span><h3>Path to 100</h3></div><strong className="wa-cap">Cap {WEB_AUDIT.summary.cap.value}</strong></div>
              <div className="wa-ladder">{WEB_AUDIT.summary.ladder.map((step, index) => <div key={step.step}><span>{step.step}</span><Meter value={step.score} /><strong>{step.score}</strong>{index === WEB_AUDIT.summary.ladder.length - 1 && <small>+{step.score - WEB_AUDIT.summary.avg_score}</small>}</div>)}</div>
              <p className="wa-note">Current cap: {WEB_AUDIT.summary.cap.reason}.</p>
            </section>
          </div>
        </div>

        <section className="wa-panel">
          <div className="wa-panel-head"><div><span className="wa-kicker">Next actions</span><h3>Priority recommendations</h3></div><Button variant="link" size="sm" onClick={() => setView("Issues")}>View all {webAuditIssues.length}<ArrowRight /></Button></div>
          <div className="wa-recommendation-grid">{webAuditIssues.slice(0, 3).map((issue) => <article key={issue.issue} className="wa-recommendation"><div><span className={`wa-priority ${issue.priority}`}>{issue.priority}</span><span>{issue.pages_affected} pages</span></div><h4>{issue.issue}</h4><p>{issue.how_to_fix[0]}</p></article>)}</div>
        </section>

        <section className="wa-panel wa-geo-panel">
          <div className="wa-geo-summary"><div><span className="wa-kicker">Separate homepage report</span><h3>GEO audit snapshot</h3><p>Generative Engine Optimization measures how readily AI systems can discover, understand and cite the homepage. It is separate from the 98/100 technical Web Audit.</p><div className="wa-report-meta"><Bot /><span>{geoGenerated}</span></div></div><ScoreRing small score={HOMEPAGE_GEO_AUDIT.score} label={HOMEPAGE_GEO_AUDIT.band} /></div>
          <div className="wa-geo-details"><div className="wa-geo-stat"><span>Citability</span><strong>{HOMEPAGE_GEO_AUDIT.citability.total_score}/100</strong><small>Grade {HOMEPAGE_GEO_AUDIT.citability.grade}</small></div><div className="wa-geo-stat"><span>Content words</span><strong>{HOMEPAGE_GEO_AUDIT.content.word_count.toLocaleString("en-US")}</strong><small>{HOMEPAGE_GEO_AUDIT.content.heading_count} headings</small></div><div className="wa-geo-stat"><span>AI crawler access</span><strong>{HOMEPAGE_GEO_AUDIT.robots.bots_allowed.length} allowed</strong><small>{HOMEPAGE_GEO_AUDIT.robots.bots_blocked.length} blocked</small></div></div>
          <div className="wa-geo-recs"><h4>Report recommendations</h4><ul>{HOMEPAGE_GEO_AUDIT.recommendations.map((recommendation) => <li key={recommendation}>{recommendation}</li>)}</ul></div>
        </section>
      </div>}

      {view === "Pages" && <div className="wa-view-stack">
        <div className="wa-toolbar">
          <label className="wa-search"><Search /><input type="search" value={pageQuery} onChange={(event) => setPageQuery(event.target.value)} placeholder="Search audited URLs" aria-label="Search audited URLs" /></label>
          <label><span>Score</span><select value={pageScore} onChange={(event) => setPageScore(event.target.value)}><option value="all">All scores</option><option value="perfect">100 only</option><option value="below">Below 100</option></select></label>
          <label><span>Sort</span><select value={pageSort} onChange={(event) => setPageSort(event.target.value)}><option value="path">Page path</option><option value="score-asc">Lowest score</option><option value="score-desc">Highest score</option></select></label>
          <span className="wa-result-count">{pages.length} of {WEB_AUDIT.pages.length} pages</span>
        </div>
        <section className="wa-panel wa-table-panel"><div className="wa-table-scroll"><table className="wa-table"><thead><tr><th>Audited page</th><th>Final address</th><th>Status</th><th>Grade</th><th className="r">Score</th><th><span className="sr-only">Open</span></th></tr></thead><tbody>{pages.map((page) => <tr key={page.url} className={selectedUrl === page.url ? "selected" : ""}><td><button className="wa-page-button" onClick={() => setSelectedUrl(selectedUrl === page.url ? null : page.url)}>{webAuditPagePath(page.url)}</button></td><td>{page.redirected_url === page.url ? <span className="wa-muted">Same address</span> : <span className="wa-final-url">{webAuditPagePath(page.redirected_url)}</span>}</td><td>{page.status}</td><td><span className="wa-grade">{page.grade}</span></td><td className="r"><strong>{page.score}</strong></td><td className="r"><a href={page.redirected_url} target="_blank" rel="noreferrer" aria-label={`Open ${webAuditPagePath(page.redirected_url)}`}><ExternalLink /></a></td></tr>)}</tbody></table>{!pages.length && <div className="wa-empty">No audited pages match these filters.</div>}</div></section>
        {selectedPage && <section className="wa-panel wa-page-detail"><div className="wa-panel-head"><div><span className="wa-kicker">Page detail</span><h3>{webAuditPagePath(selectedPage.url)}</h3></div><Button variant="ghost" size="sm" onClick={() => setSelectedUrl(null)}>Close</Button></div><p className="wa-note">{selectedPage.url}{selectedPage.redirected_url !== selectedPage.url && <> · final address {selectedPage.redirected_url}</>}</p><div className="wa-page-scores">{Object.entries(selectedPage.scores).map(([key, score]) => <div key={key}><span>{webAuditCategories.find((category) => category.key === key)?.name ?? key}</span><Meter value={score ?? 0} /><strong>{score ?? "—"}</strong></div>)}</div></section>}
      </div>}

      {view === "Checks" && <div className="wa-view-stack">
        <div className="wa-toolbar"><label><span>Category</span><select value={checkCategory} onChange={(event) => setCheckCategory(event.target.value)}><option value="all">All categories</option>{webAuditCategories.map((category) => <option key={category.key} value={category.key}>{category.name}</option>)}</select></label><label><span>Result</span><select value={checkState} onChange={(event) => setCheckState(event.target.value)}><option value="all">All results</option><option value="pass">Passed</option><option value="fail">Needs attention</option><option value="na">Not applicable</option></select></label><span className="wa-result-count">{checks.length} of {webAuditChecks.length} checks</span></div>
        <div className="wa-check-grid">{checks.map((check) => <article className="wa-check" key={`${check.categoryKey}-${check.check_id}`}><div className="wa-check-head"><span className={`wa-check-state ${check.state}`}>{check.state === "pass" ? <Check /> : check.state === "fail" ? <AlertTriangle /> : "—"}{check.state === "pass" ? "Passed" : check.state === "fail" ? "Needs attention" : "Not applicable"}</span><span>{check.category}</span></div><h3>{check.label}</h3><p>{check.how}</p><div className="wa-check-foot"><span>{check.applicable ?? 0} applicable</span><span>{check.pages_affected} affected</span><span>{check.severity}</span></div>{check.state === "fail" && <p className="wa-fix"><strong>Fix:</strong> {check.fix}</p>}</article>)}</div>
        {!checks.length && <div className="wa-empty">No checks match these filters.</div>}
      </div>}

      {view === "Issues" && <div className="wa-view-stack">
        <div className="wa-toolbar"><div className="wa-segmented" role="group" aria-label="Filter recommendations">{[["all", "All"], ["scored", "Scored"], ["advisory", "Advisory"]].map(([key, label]) => <button key={key} aria-pressed={issueFilter === key} onClick={() => setIssueFilter(key ?? "all")}>{label}</button>)}</div><span className="wa-result-count">{issues.length} recommendations</span></div>
        <div className="wa-issue-list">{issues.map((issue, index) => <details className="wa-issue" key={`${issue.priority}-${issue.issue}`} open={index === 0 && issueFilter !== "all"}><summary><div><span className={`wa-priority ${issue.priority}`}>{issue.priority}</span><span className="wa-issue-category">{issue.category.replaceAll("_", " ")}</span><h3>{issue.issue}</h3><p>{issue.issue_description ?? issue.where}</p></div><span className="wa-affected">{issue.pages_affected}<small>pages</small></span></summary><div className="wa-issue-body"><div><h4>Recommended action</h4><ul>{issue.how_to_fix.map((fix) => <li key={fix}>{fix}</li>)}</ul>{issue.impact && <p>{issue.impact}</p>}{issue.where && <p>{issue.where}</p>}</div><div><h4>Affected URLs</h4><ul className="wa-url-list">{issue.pages.map((url) => <li key={url}><a href={url} target="_blank" rel="noreferrer">{webAuditPagePath(url)}<ExternalLink /></a></li>)}</ul></div></div></details>)}</div>
      </div>}
    </div>
  </div>;
}
