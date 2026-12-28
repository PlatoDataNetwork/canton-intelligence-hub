import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getWebAudit } from "./botric.functions";
import { buildWebAudit, webAuditPagePath, type WebAuditIssue, type WebAuditModel } from "./web-audit-data";
import "./web-audit.css";

const TABS = ["Overview", "Technical audit", "Priority fixes", "Page reports"] as const;
type Tab = (typeof TABS)[number];

const day = (value: string) => new Date(/(?:Z|[+-]\d\d:\d\d)$/.test(value) ? value : `${value}Z`)
  .toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

function Ring({ value, size = 44 }: { value: number; size?: number }) {
  const c = 2 * Math.PI * 16;
  return <span className="ring" style={{ "--s": `${size}px` } as React.CSSProperties}>
    <svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="16" className="t" /><circle cx="20" cy="20" r="16" className="v" strokeDasharray={`${(value / 100) * c} ${c}`} /></svg>{value}
  </span>;
}

function Gauge({ value }: { value: number }) {
  const len = Math.PI * 90;
  return <div className="gauge"><svg viewBox="0 0 220 130" role="img" aria-label={`Site audit score ${value} of 100`}>
    <path d="M20 115 A90 90 0 0 1 200 115" className="t" /><path d="M20 115 A90 90 0 0 1 200 115" className="v" strokeDasharray={`${(value / 100) * len} ${len}`} />
    <text x="110" y="108" textAnchor="middle" className="n">{value}</text></svg></div>;
}

function download(name: string, body: string, type: string) {
  const url = URL.createObjectURL(new Blob([body], { type }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.appendChild(a); a.click(); a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

function exportPagesCsv(WEB_AUDIT: WebAuditModel["WEB_AUDIT"]) {
  const q = (v: unknown) => `"${String(v ?? "").replaceAll('"', '""')}"`;
  const rows = [["URL", "Final URL", "HTTP status", "Score", "Grade", ...Object.keys(WEB_AUDIT.pages[0]?.scores ?? {})],
    ...WEB_AUDIT.pages.map((p) => [p.url, p.redirected_url, p.status, p.score, p.grade, ...Object.values(p.scores)])];
  download("canton-signals-web-audit-pages-2026-12-14.csv", rows.map((r) => r.map(q).join(",")).join("\n"), "text/csv;charset=utf-8");
}

function countByPage(issues: WebAuditIssue[]) {
  const m = new Map<string, number>();
  for (const i of issues) for (const u of i.pages) m.set(u, (m.get(u) ?? 0) + 1);
  return m;
}

const BOT_LABEL: Record<string, string> = {
  "OAI-SearchBot": "ChatGPT", "ChatGPT-User": "ChatGPT", GPTBot: "ChatGPT", "Claude-SearchBot": "Claude", "Claude-User": "Claude",
  ClaudeBot: "Claude", PerplexityBot: "Perplexity", "Perplexity-User": "Perplexity", bingbot: "Copilot", CCBot: "Common Crawl",
  "Google-Extended": "Gemini", "Applebot-Extended": "Apple", "meta-externalagent": "Meta AI", Bytespider: "ByteDance",
};
const group = (o: Record<string, boolean>) => ({ names: Object.keys(o).map((k) => BOT_LABEL[k] ?? k), ok: Object.values(o).filter(Boolean).length, all: Object.keys(o).length });

function IssueRow({ issue, n }: { issue: WebAuditIssue; n?: number }) {
  return <details className="issue">
    <summary>{n != null && <span className="count">{n}</span>}<i className={`dot ${issue.priority}`} /><b>{issue.issue}</b><span className="cat">{issue.category.replaceAll("_", " ")}</span>
      <span className="n"><span className={`chip ${issue.priority}`}>{issue.priority[0]!.toUpperCase() + issue.priority.slice(1)}</span><span className="chip">{issue.pages_affected} pages</span></span></summary>
    <div className="in">
      <div className="why">
        <div><p className="h4">What it is</p><p>{issue.issue_description ?? issue.where ?? "Reported by the audit."}</p></div>
        <div><p className="h4">How to fix</p><p>{issue.how_to_fix.join(" ")}</p></div>
        <div><p className="h4">Why it matters</p><p>{issue.impact ?? (issue.priority === "advisory" ? "Advisory; does not move the score." : "Counts toward the site audit score.")}</p></div>
      </div>
      {issue.pages.length > 0 && <div><p className="h4">Affected pages</p><div className="paths">{issue.pages.map((u) => <a className="path" key={u} href={u} target="_blank" rel="noreferrer" title={u}>{webAuditPagePath(u)}</a>)}</div></div>}
    </div>
  </details>;
}

/** The Audit tab: loads the imported report for administrators, then shows it. */
export function WebAudit() {
  const read = useServerFn(getWebAudit);
  const q = useQuery({ queryKey: ["web-audit"], queryFn: () => read(), staleTime: Infinity });
  const model = useMemo(() => (q.data ? buildWebAudit(q.data) : null), [q.data]);
  if (model) return <WebAuditView model={model} />;
  return q.error ? <p className="seo-mut" role="alert">The audit could not be loaded. Reload the page to try again.</p> : <p className="seo-mut" role="status">Loading audit…</p>;
}

function WebAuditView({ model }: { model: WebAuditModel }) {
  const { WEB_AUDIT, HOMEPAGE_GEO_AUDIT, webAuditCategories, webAuditChecks, webAuditIssues, filterWebAuditPages } = model;
  const issuesByPage = useMemo(() => countByPage(webAuditIssues), [webAuditIssues]);
  const [tab, setTab] = useState<Tab>("Overview");
  const [query, setQuery] = useState("");
  const [score, setScore] = useState("all");
  const [sort, setSort] = useState("score-asc");
  const [sev, setSev] = useState("all");

  const S = WEB_AUDIT.summary, D = WEB_AUDIT.domain, host = new URL(WEB_AUDIT.meta.domain).host;
  const run = day(WEB_AUDIT.meta.generated_at);
  const scored = webAuditIssues.filter((i) => i.priority !== "advisory");
  const advisory = webAuditIssues.length - scored.length;
  const ix = webAuditCategories.find((c) => c.key === "indexability");
  const ai = webAuditCategories.find((c) => c.key === "ai_readiness");
  const aiCrawlCat = webAuditCategories.find((c) => c.key === "ai_crawlability");
  const pages = useMemo(() => filterWebAuditPages(query, score, sort), [filterWebAuditPages, query, score, sort]);
  const lowest = useMemo(() => filterWebAuditPages("", "all", "score-asc").slice(0, 5), [filterWebAuditPages]);
  const shownIssues = webAuditIssues.filter((i) => sev === "all" || i.priority === sev);
  const searchG = group(D.ai_access.search_bots), fetchG = group(D.ai_access.user_fetchers), trainG = group(D.ai_access.training_bots);
  const cloak = D.ai_access.cloaking;

  const pageTable = (rows: typeof pages) => <div className="scroll"><table><thead><tr><th>Grade</th><th>URL</th><th>Final address</th><th className="num">Status</th><th className="num">Score</th><th className="num">Issues</th></tr></thead>
    <tbody>{rows.map((p) => <tr key={p.url}><td><span className={`grade ${p.grade}`}>{p.grade}</span></td>
      <td className="p"><a href={p.url} target="_blank" rel="noreferrer" title={p.url}>{webAuditPagePath(p.url)}</a></td>
      <td className="t">{p.redirected_url === p.url ? "—" : webAuditPagePath(p.redirected_url)}</td>
      <td className="num">{p.status}</td><td className="num"><Ring value={p.score} size={34} /></td><td className="num">{issuesByPage.get(p.url) ?? 0}</td></tr>)}</tbody></table>
    {!rows.length && <p className="note pad">No audited pages match these filters.</p>}</div>;

  const categories = <div>{webAuditCategories.map((c) => <div className="cat" key={c.key}>
    <div><b>{c.name}</b><small>{c.weight}% of the score{c.pagesOk == null ? " · whole site" : ` · ${c.pagesOk} passed, ${c.pagesWithIssues ?? 0} need fixes`}</small></div>
    <div className="track"><i style={{ width: `${c.score}%` }} /></div><div className="v">{c.score}</div></div>)}</div>;

  return <div className="web-audit">
    <div className="hero">
      <div className="eyebrow">Web Audit <span className="pill">Run {run}</span></div>
      <h2 className="wa-title">{host}, audited.<em>What search engines and AI assistants can read on every page.</em></h2>
      <p>A technical audit of the {WEB_AUDIT.meta.pages_analyzed} pages the crawl reached from {host}: indexability, AI access, page-level issues and the fixes in priority order. Figures are the tool's; this is an imported report, not a live rescan.</p>
    </div>

    <div className="kpis">
      <div className="kpi"><small>Site audit score</small><b>{S.avg_score}</b><span>Of 100 · grade {S.grade}</span></div>
      <div className="kpi"><small>Pages audited</small><b>{WEB_AUDIT.meta.pages_analyzed}</b><span>{WEB_AUDIT.coverage.urls_declared.toLocaleString("en-US")} sitemap URLs declared</span></div>
      <div className="kpi"><small>Issue types</small><b>{S.total_issues}</b><span>{scored.length} scored, {advisory} advisory</span></div>
      <div className="kpi"><small>Critical</small><b>{S.total_critical_issues}</b><span>{S.total_critical_issues ? "Needs attention" : "None found"}</span></div>
    </div>

    <div className="tabs" role="tablist" aria-label="Web Audit views">{TABS.map((t) => <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)}>{t}
      {t === "Technical audit" && <span className={`count${S.total_critical_issues ? " hot" : ""}`}>{S.total_issues}</span>}
      {t === "Page reports" && <span className="count">{WEB_AUDIT.pages.length}</span>}</button>)}</div>

    {tab === "Overview" && <>
      <section className="panel"><header><div><h3>Audit overview</h3></div><div className="meta">{run}
        <button type="button" className="path" onClick={() => download("canton-signals-web-audit-2026-12-14.json", JSON.stringify(WEB_AUDIT, null, 2), "application/json")}>Report JSON</button>
        <button type="button" className="path" onClick={() => exportPagesCsv(WEB_AUDIT)}>Pages CSV</button></div></header>
        <div className="cols">
          <div><p className="lab">Site audit</p><Gauge value={S.avg_score} /><p className="dim">Excellent. Held at {S.cap.value} because of {S.cap.reason}. Fixing every scored item takes the site to {S.ladder.at(-1)?.score ?? 100}.</p></div>
          <div><p className="lab">Domain health</p><div className="kv">
            <div><span>HTTPS &amp; security<small>Protocol, headers, mixed content</small></span><b>{D.security.score}/100</b></div>
            <div><span>robots.txt<small>Sitemap declared, no crawl delay</small></span><b>{D.robots_txt.score}/100</b></div>
            <div><span>AI crawlers allowed<small>Bots checked against robots.txt</small></span><b>{D.ai_crawlability.allowed}/{D.ai_crawlability.total_checked}</b></div>
            <div><span>llms.txt / llms-full.txt<small>Declared for AI</small></span><b>{D.site_files.llms_txt.found ? "Found" : "Missing"} / {D.site_files.llms_full_txt.found ? "Found" : "Missing"}</b></div></div></div>
          <div><p className="lab">This audit</p><div className="kv">
            <div><span>Total URLs</span><b>{D.site_health.total_urls}</b></div><div><span>Healthy URLs</span><b>{D.site_health.healthy}</b></div>
            <div><span>Error pages</span><b>{D.site_health.errors}</b></div><div><span>Redirects</span><b>{D.site_health.redirects}</b></div>
            <div><span>Total issues</span><b className={S.total_issues ? "bad" : ""}>{S.total_issues}</b></div><div><span>Critical issues</span><b className={S.total_critical_issues ? "bad" : ""}>{S.total_critical_issues}</b></div></div></div>
        </div></section>

      {ix && <section className="panel"><header><div><h3>Indexability</h3><p>Can Google open, accept and keep each page? A page that fails here cannot rank or be cited by AI.</p></div><div className="meta"><Ring value={ix.score} /> {ix.weight}% of the site audit score</div></header>
        <div className="body"><p className="lab">{ix.checks.filter((c) => c.state === "pass").length}/{ix.checks.filter((c) => c.state !== "na").length} checks pass</p>
          <div className="checks">{ix.checks.map((c) => <div key={c.check_id} className={c.state}><i className={`dot ${c.state}`} />{c.label}{c.state === "fail" && <span>{c.pages_affected} pages</span>}{c.state === "na" && <span>Not measured</span>}</div>)}</div>
          <div className="split"><i className="pass" style={{ flex: ix.pagesOk ?? 0 }} /><i className="fail" style={{ flex: ix.pagesWithIssues ?? 0 }} /></div>
          <p className="note">{ix.pagesOk} clean · {ix.pagesWithIssues} need fixes</p></div></section>}

      <section className="panel"><header><div><h3>AI readiness</h3><p>Can ChatGPT, Claude, Perplexity and Copilot get in, and read your pages once they do?</p></div>
        <div className="meta"><span><Ring value={aiCrawlCat?.score ?? D.robots_txt.score} /> AI crawlability, {aiCrawlCat?.weight ?? 16}%</span>{ai && <span><Ring value={ai.score} /> AI readiness, {ai.weight}%</span>}</div></header>
        <div className="body stack">
          <div><p className="lab">Who can get in · {searchG.ok === searchG.all ? `All ${searchG.all} AI search engines can find you` : `${searchG.ok} of ${searchG.all} AI search engines can find you`}</p>
            <div className="grid">
              {[["Scored", "ok", "Finds you in search", "The AI searches the web to answer a question.", searchG, "can find you"],
                ["Not scored", "advisory", "Opens a shared link", "A user pastes your URL into the chat.", fetchG, "can open links"],
                ["Not scored · your call", "advisory", "Learns from your site", "Used to train future models. Does not affect answers.", trainG, "allowed to learn"]].map(([chip, cls, h, p, g, tail]) => {
                const gg = g as typeof searchG;
                return <div className="card" key={h as string}><span className={`chip ${cls}`}>{chip as string}</span><h4>{h as string}</h4><p>{p as string}</p><div className="who">{gg.names.map((n) => <span key={n}>{n}</span>)}</div><p>{gg.ok} of {gg.all} {tail as string}</p></div>;
              })}
            </div></div>
          <div className="two">
            <div className="card"><p className="lab">What AI sees on the pages · homepage comparison</p><div className="equal"><div><div className="big">{cloak.browser_words.toLocaleString("en-US")} words</div><small>a person sees</small></div><div className="good">Bot gets {Math.round(cloak.ratio * 100)}% of the text</div><div><div className="big">{cloak.bot_words.toLocaleString("en-US")} words</div><small>an AI bot sees</small></div></div>
              <p>Declared for AI, not scored: {D.site_files.llms_txt.found ? "llms.txt found" : "No llms.txt"}, {D.site_files.llms_full_txt.found ? "llms-full.txt found" : "No llms-full.txt"}.</p></div>
            <div className="card"><div className="kv">{(ai?.checks ?? []).map((c) => <div key={c.check_id}><span>{c.label}<small>{c.state === "na" ? "Not applicable" : "All pages"}</small></span><b>{c.state === "na" ? "n/a" : `${(c.applicable ?? 0) - c.pages_affected}/${c.applicable ?? 0}`}</b></div>)}</div></div>
          </div>
          <div className="card"><div className="crawlhd"><Ring value={D.robots_txt.score} /><div><h4>Crawl readiness</h4><p>What robots.txt allows every crawler, search and AI alike.</p></div></div>
            <div className="checks">{[["Site crawlable", !D.robots_txt.flags.blocks_entire_site], ["Resources accessible", !D.robots_txt.flags.blocks_resources], ["No crawl delay", !D.robots_txt.flags.has_crawl_delay], ["Sitemap found", D.robots_txt.flags.sitemap_found]].map(([l, ok]) => <div key={l as string} className={ok ? "pass" : "fail"}><i className={`dot ${ok ? "pass" : "fail"}`} />{l as string}</div>)}</div></div>
        </div></section>

      <section className="panel"><header><div><h3>Top priority fixes</h3><p>Start here: the most score for the least work.</p></div><div className="meta"><button type="button" className="path" onClick={() => setTab("Priority fixes")}>View all</button></div></header>
        <div>{webAuditIssues.slice(0, 3).map((i, n) => <div className="cat fix" key={i.issue}><span className="count">{n + 1}</span><div><b>{i.issue}</b> <span className={`chip ${i.priority}`}>{i.priority[0]!.toUpperCase() + i.priority.slice(1)}</span><small>{i.category.replaceAll("_", " ")} · {i.pages_affected} pages affected</small></div>
          <span className={`chip ${i.priority === "advisory" ? "advisory" : "ok"}`}>{i.priority === "advisory" ? "No score change" : "Moves the score"}</span></div>)}</div>
        <p className="note pad">{scored.length} scored · {advisory} advisory · {Math.max(0, webAuditIssues.length - 3)} more behind these</p></section>

      <section className="panel"><header><div><h3>Page reports</h3><p>Lowest-scoring pages first</p></div><div className="meta"><button type="button" className="path" onClick={() => setTab("Page reports")}>View all {WEB_AUDIT.pages.length}</button></div></header>{pageTable(lowest)}</section>

      <section className="panel"><header><div><h3>Category scores</h3><p>The categories and the share of the site audit score each one carries.</p></div><div className="meta"><button type="button" className="path" onClick={() => setTab("Technical audit")}>View all issues</button></div></header>{categories}</section>

      <div className="two mt">
        <div className="card"><h4>Grade distribution</h4><div className="bars">{Object.entries(S.grade_distribution).map(([g, n]) => <div className="bar" key={g}><span>Grade {g}</span><i style={{ width: `${(n / S.pages_scored) * 100}%` }} /><span>{n}</span></div>)}</div><p>{S.pages_scored} pages graded.</p></div>
        <div className="card"><h4>Homepage GEO snapshot</h4><div className="kv">
          <div><span>GEO score<small>Separate report · {day(HOMEPAGE_GEO_AUDIT.timestamp)}</small></span><b>{HOMEPAGE_GEO_AUDIT.score}/100</b></div>
          <div><span>Citability<small>Grade {HOMEPAGE_GEO_AUDIT.citability.grade}</small></span><b>{HOMEPAGE_GEO_AUDIT.citability.total_score}/100</b></div>
          <div><span>AI crawlers allowed<small>From the GEO report</small></span><b>{HOMEPAGE_GEO_AUDIT.robots.bots_allowed.length}</b></div></div></div>
      </div>
    </>}

    {tab === "Technical audit" && <>
      <section className="panel"><header><div><h3>Category scores</h3><p>Every scored category and its weight.</p></div><div className="meta">{webAuditChecks.length} checks</div></header>{categories}</section>
      {webAuditCategories.map((c) => <section className="panel" key={c.key}><header><div><h3>{c.name}</h3><p>{c.covers}</p></div><div className="meta"><Ring value={c.score} /> {c.weight}% of the score</div></header>
        <div className="body"><div className="checks">{c.checks.map((k) => <div key={k.check_id} className={k.state} title={k.state === "fail" ? k.fix : k.how}><i className={`dot ${k.state}`} />{k.label}{k.state === "fail" && <span>{k.pages_affected} pages</span>}{k.state === "na" && <span>Not applicable</span>}</div>)}</div></div></section>)}
    </>}

    {tab === "Priority fixes" && <section className="panel"><header><div><h3>All fixes</h3><p>Scored items first, then advisory.</p></div>
      <div className="filters">{["all", "critical", "high", "medium", "low", "advisory"].map((k) => <button key={k} type="button" aria-pressed={sev === k} onClick={() => setSev(k)}>{k !== "all" && <i className={`dot ${k}`} />}{k[0]!.toUpperCase() + k.slice(1)}</button>)}</div></header>
      <div>{shownIssues.map((i, n) => <IssueRow key={i.issue + i.priority} issue={i} n={n + 1} />)}</div>{!shownIssues.length && <p className="note pad">No fixes at this priority.</p>}</section>}

    {tab === "Page reports" && <section className="panel"><header><div><h3>Page reports</h3><p>{pages.length} of {WEB_AUDIT.pages.length} pages</p></div>
      <div className="filters"><select aria-label="Score filter" value={score} onChange={(e) => setScore(e.target.value)}><option value="all">All scores</option><option value="perfect">100 only</option><option value="below">Below 100</option></select>
        <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value)}><option value="score-asc">Lowest score</option><option value="score-desc">Highest score</option><option value="path">Page path</option></select>
        <input className="search" type="search" placeholder="Search URLs" aria-label="Search audited URLs" value={query} onChange={(e) => setQuery(e.target.value)} /></div></header>{pageTable(pages)}</section>}

    <footer className="src">Source: Botric site audit for {host}, run {run}. Scores, counts and issue wording are the tool's. The GEO snapshot is a separate homepage report and is not part of the {S.avg_score}/100 site audit score.</footer>
  </div>;
}
