import { createFileRoute, Link } from "@tanstack/react-router";
import { Download, GitBranch } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { SiteLayout, meta } from "@/components/site/SiteLayout";
import { ApiKeyProfile, EndpointList } from "@/components/site/ApiPlayground";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/api-docs")({
  head: () => ({
    meta: meta(
      "Canton Signals Open Intelligence API & MCP Documentation",
      "Explore the Canton Signals REST API v1/v2, free instant API keys, on-the-fly data exports, and MCP server for projects, repos, activity and signals.",
    ).meta.filter(tag => !("property" in tag && tag.property === "og:image") && !("name" in tag && tag.name === "twitter:image")),
    links: [{ rel: "canonical", href: "https://canton.w3ai.io/api-docs" }],
  }),
  component: () => <ApiDocs />,
});

const TOOLS = [
  ["search_ecosystem", "Keyword search across registry companies, their scraped homepages and GitHub summaries, canton.network pages, the Infiniti Deep Dive white paper and news.", "query · kind · limit"],
  ["get_project", "Full profile for one company: description, categories, homepage content, GitHub organisations and top repositories, social links.", "project"],
  ["list_projects", "List registry companies (id, name, categories), optionally filtered by category text.", "category"],
  ["ecosystem_stats", "Headline counts for the snapshot: projects, GitHub coverage, Canton pages, news and category breakdown.", "—"],
  ["get_project_sources", "Evidence sources for one project (website, socials, GitHub), each with an evidence status.", "project_id"],
  ["get_project_repos", "Public GitHub accounts and top repositories for one project.", "project_id"],
  ["get_project_activity", "Visible GitHub activity over 7d / 30d / 90d / 365d. An indicator, not proof of deployment.", "project_id · period"],
  ["list_changes", "Signals ingested after a given time — the live change feed.", "since · limit"],
  ["dataset_metadata", "Snapshot time, record counts, categories, license and evidence statuses.", "—"],
];

type ApiVersion = "v1" | "v2";

function versionedEndpoints(v: ApiVersion): [string, string, string][] {
  const p = `/${v}`;
  const list: [string, string, string][] = [
    ["GET", `${p}/projects?category=&q=&page=&limit=`, "Returns a paginated list of Canton Registry companies (id, name, categories, summary, links) filtered by category or keyword."],
    ["GET", `${p}/projects/{project_id}`, "Returns the full profile for one company: description, categories, ecosystem roles, website, social links, snapshot time and evidence status."],
    ["GET", `${p}/projects/{project_id}/sources`, "Returns the verified and source-reported reference links (website, docs, socials, GitHub) backing a company's profile."],
    ["GET", `${p}/projects/{project_id}/repos`, "Returns a company's tracked public GitHub accounts, star counts, primary languages, last push date and top repositories."],
    ["GET", `${p}/projects/{project_id}/activity?period=30d`, "Returns visible public GitHub commit and repository activity over 7d, 30d, 90d or 365d."],
    ["GET", `${p}/changes?since=ISO-time&limit=`, "Returns newly ingested signals and updates after a timestamp (oldest first), with a next_since cursor for polling."],
    ["GET", `${p}/datasets/metadata`, "Returns snapshot freshness, total record counts, the full list of project categories, license and attribution rules."],
    ["GET", `${p}/health`, "Returns live API status and current server timestamp so you can check uptime. No API key needed."],
  ];
  if (v === "v2") {
    list.push(["GET", "/v2/export/data.{format}?silos=&q=&since=&page=&limit=", "v2 only — returns ready-to-republish or LLM-ready bundles in JSON Feed (.json), RSS 2.0 (.rss) or Markdown (.md) across any public dataset."]);
    list.push(["GET", "/v2/signals?q=&since=&page=&limit=", "v2 only — downloads the latest non-GitHub Signal articles as JSON Feed, newest first, with full available content, original-source links and timestamps. Filter titles with q or publication dates with since (ISO time). Defaults: page 1, limit 25 (maximum 100); follow next_page to retrieve all matches. Archived summary-only records are explicitly labelled. Uses your API key; unlimited export requests for now."]);
    list.push(["GET", "/v2/signals/download/data.{format}?q=&since=&page=&limit=", "v2 only — downloads the same filtered Signals as JSON Feed (.json), RSS (.rss) or Markdown (.md). Supports q, since, page and limit; no dataset selection needed. Source attribution and disclosures travel with each file. Uses your API key; unlimited export requests for now."]);
  }
  return list;
}

const ENDPOINTS: [string, string, string][] = [
  ["GET", "/api/public/feed-items", "The whole Signal Feed as JSON: id, url, title, description, host, source_type, project_ids, published_at, fetched_at, meta — plus the projects with GitHub coverage. Cached for 30 seconds, open to any origin."],
  ["POST", "/api/public/analyst-chat", "Ask the research analyst. Body: { messages: [{ role, content }], page? }. Streams back a cited answer."],
  ["POST", "/api/public/canton-article", "Rewritten version of one signal, in our own words, facts and figures intact. Body: { url } — any HTTPS article address. Saved after the first rewrite, so later reads are instant."],
  ["POST", "/api/public/canton-feed", "Scan a batch of company websites for new signals. Body: { cursor, sites: [{ id, name, website }] }. This is what the dashboard's Refresh feed button calls."],
  ["POST", "/api/public/research-search", "Live web search with sources. Body: { question }."],
  ["POST", "/api/public/research", "Streamed research on one project, with sources. Body: { projectId, … }. Same-origin only."],
  ["POST", "/api/public/research-suggest", "Three suggested research prompts for a project. Body: { projectId, project }. Same-origin only."],
];

function TerminalDocsLayout({ children }: { children: ReactNode }) {
  return <div className="site intel-app-shell"><main>{children}</main></div>;
}

export function ApiDocs({ app = false }: { app?: boolean }) {
  const [version, setVersion] = useState<ApiVersion>("v2");
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("v");
    if (q === "v1" || q === "v2") setVersion(q);
  }, []);
  function pickVersion(next: ApiVersion) {
    setVersion(next);
    const url = new URL(window.location.href);
    url.searchParams.set("v", next);
    history.replaceState(history.state, "", url.pathname + url.search + url.hash);
  }
  const Wrap = app ? TerminalDocsLayout : SiteLayout;
  const isV2 = version === "v2";
  return (
    <Wrap>
      <div className="api-docs-content">
      <section className="site-page-head">
        <div className="api-head">
          <div className="api-head-main">
            <div className="site-eyebrow">API</div>
            <h1 className="site-h1 api-title" style={{ textAlign: "left" }}>
              Canton Open Intelligence API.
              <em>Ask the ecosystem. Programmatically.</em>
            </h1>
            <p className="site-p">
              Everything Canton Signals shows on screen is available to you as well — the registry,
              the Signal Feed, the analyst. Browse the {version} requests below. Use your existing API key or generate a free one when you try a request.
            </p>
          </div>
          <div className="api-toolbar"><VersionSwitcher version={version} onChange={pickVersion} /><ExportAction app={app} onSelect={() => pickVersion("v2")} /></div>
        </div>
        <dl className="api-connection-details">
          <div><dt>Base address</dt><dd><code>https://canton.w3ai.io/api/public</code></dd></div>
          <div><dt>Authentication</dt><dd>Send your key in the <code>x-api-key</code> header.</dd></div>
          <div><dt>Specification</dt><dd><a href={`/api/public/${version}/openapi.json`}>OpenAPI 3.1 · {version}</a></dd></div>
        </dl>
        <p className="api-response-note">Standard JSON responses include ETags and remaining-quota headers. Send <code>If-None-Match</code> to reuse unchanged responses with a 304. Export files use separate download headers.</p>
      </section>

      <DocsJumpBar version={version} onVersionChange={pickVersion} app={app} />
      <ApiKeyProfile version={version} />

      <section className="site-sec" id="rest-api" style={{ paddingTop: 20 }}>
        <div className="site-eyebrow">REST API · {version}</div>
        <EndpointList key={version} docs={versionedEndpoints(version)} version={version} />
        <div className="site-code">
          {`curl -s https://canton.w3ai.io/api/public/${version}/projects?category=wallet \\
  -H 'x-api-key: csk_your_key_here'

curl -s https://canton.w3ai.io/api/public/${version}/projects/digital-asset/activity?period=90d \\
  -H 'x-api-key: csk_your_key_here'${isV2 ? `

curl -s 'https://canton.w3ai.io/api/public/v2/export/data.rss?silos=signals,registry&limit=25' \\
  -H 'x-api-key: csk_your_key_here'

curl -s 'https://canton.w3ai.io/api/public/v2/signals?limit=25' \\
  -H 'x-api-key: csk_your_key_here' -o signals.json

curl -s 'https://canton.w3ai.io/api/public/v2/signals/download/data.rss?q=Canton&since=2026-11-01T00:00:00Z' \\
  -H 'x-api-key: csk_your_key_here' -o signals.rss` : ""}

// JavaScript
const res = await fetch("https://canton.w3ai.io/api/public/${version}/changes?since=2026-11-01T00:00:00Z", {
  headers: { "x-api-key": process.env.CANTON_API_KEY },
});`}
        </div>
        <div className="site-grid" style={{ marginTop: 32 }}>
          <div className="site-card"><span className="site-num">60/min</span><h3>Fair-use limits</h3><p>Each key gets 60 requests a minute and 5,000 a day. Over the limit you get a 429 with a Retry-After header.</p></div>
          <div className="site-card"><span className="site-num">401</span><h3>Errors are typed</h3><p>Every error is JSON: {"{ error: { code, message } }"} — missing_api_key, invalid_api_key, not_found, bad_period, rate_limited_minute.</p></div>
          <div className="site-card"><span className="site-num">KEY</span><h3>Keep it server-side</h3><p>Treat the key like a password: keep it in an environment variable, not in public web pages. Lost or leaked? Email Infiniiti@w3ai.io and we revoke it.</p></div>
        </div>
      </section>

      <section className="site-sec" id="mcp" style={{ paddingTop: 20 }}>
        <div className="site-eyebrow">MCP server</div>
        <h2 className="site-h2">Nine tools, one address.</h2>
        <p className="site-p">
          Point any MCP client at{" "}
          <code className="site-inline">https://canton.w3ai.io/mcp</code> and your
          agent can search the Canton ecosystem the way our analyst does.
        </p>
        <div className="site-grid">
          {TOOLS.map(([name, desc, args], i) => (
            <div className="site-card" key={name}>
              <span className="site-num">0{i + 1}</span>
              <h3 className="site-tool">{name}</h3>
              <p>{desc}</p>
              <div className="site-args">{args}</div>
            </div>
          ))}
        </div>
      </section>

      <section className="site-sec" id="open-endpoints" style={{ paddingTop: 20 }}>
        <div className="site-eyebrow">Open endpoints</div>
        <h2 className="site-h2">No key needed for these.</h2>
        <p className="site-p">
          Base address: <code className="site-inline">https://canton.w3ai.io</code>.
          Every one of these is public by design — they only ever return information we already publish.
        </p>
        <div className="site-list">
          {ENDPOINTS.map(([method, path, desc]) => (
            <div className="site-endpoint" key={method + path}>
              <div>
                <span className={`site-method ${method.toLowerCase()}`}>{method}</span>
                <code className="site-inline">{path}</code>
              </div>
              <p>{desc}</p>
            </div>
          ))}
        </div>
        <div className="site-code">
          {`curl -s https://canton.w3ai.io/api/public/feed-items | head -c 400

curl -s -X POST https://canton.w3ai.io/api/public/analyst-chat \\
  -H 'content-type: application/json' \\
  -d '{"messages":[{"role":"user","content":"Who is building custody on Canton?"}]}'`}
        </div>
      </section>

      <section className="site-sec" id="ground-rules" style={{ paddingTop: 20 }}>
        <div className="site-eyebrow">Ground rules</div>
        <div className="site-grid">
          <div className="site-card">
            <span className="site-num">01</span>
            <h3>Keys for v1 &amp; v2</h3>
            <p>
              The v1 and v2 APIs share the same free key; the open endpoints above do not. The two scheduled jobs that keep the feed fresh, and the AI proxy the
              dashboard uses, are not for public use — they check for an internal secret.
            </p>
          </div>
          <div className="site-card">
            <span className="site-num">02</span>
            <h3>It is a snapshot</h3>
            <p>
              Registry, GitHub and homepage data are refreshed on a schedule, so counts move during the day.
              The feed itself updates every five minutes.
            </p>
          </div>
          <div className="site-card">
            <span className="site-num">03</span>
            <h3>Cite, don't launder</h3>
            <p>
              Signals are rewritten in our own words and link back to the publisher. If you republish, keep
              the original source address with it.
            </p>
          </div>
        </div>
        <div className="site-ctas" style={{ justifyContent: "flex-start", marginTop: 56 }}>
          {!app && <a href="/overview" className="site-btn primary">100% Free Access →</a>}
          <a href="/disclaimer" className="site-btn ghost">Read the disclaimer</a>
        </div>
      </section>
      </div>
    </Wrap>
  );
}

function ExportAction({ app, onSelect, tabbable = true }: { app: boolean; onSelect: () => void; tabbable?: boolean }) {
  return <Button asChild className="api-export-action api-export-toolbar">
    <Link to={app ? "/exports" : "/data-export"} onClick={onSelect} tabIndex={tabbable ? 0 : -1}>
      <Download size={16} aria-hidden="true" />Data Exports
    </Link>
  </Button>;
}

/** Section jump bar: slides in under the header once the reader scrolls past the intro. */
function DocsJumpBar({ version, onVersionChange, app }: { version: ApiVersion; onVersionChange: (v: ApiVersion) => void; app: boolean }) {
  const jumps: [string, string][] = [
    ["rest-api", "REST API"],
    ["mcp", "MCP server"],
    ["open-endpoints", "Open endpoints"],
    ["ground-rules", "Ground rules"],
  ];
  const [shown, setShown] = useState(false);
  const [active, setActive] = useState("rest-api");
  useEffect(() => {
    const container = app ? document.getElementById("rest-api")?.closest<HTMLElement>(".ci-page") : null;
    const target = container ?? window;
    const onScroll = () => {
      const top = container?.getBoundingClientRect().top ?? 0;
      const first = document.getElementById("rest-api");
      setShown(!!first && first.getBoundingClientRect().top - top < 120);
      let cur = jumps[0]?.[0] ?? "rest-api";
      for (const [id] of jumps) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top - top < 160) cur = id;
      }
      const atBottom = container ? container.clientHeight + container.scrollTop >= container.scrollHeight - 4 : window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      if (atBottom) cur = jumps.at(-1)?.[0] ?? cur;
      setActive(cur);
    };
    onScroll();
    target.addEventListener("scroll", onScroll, { passive: true });
    return () => target.removeEventListener("scroll", onScroll);
  }, [app]);
  return (
    <nav className={`api-jump${shown ? " on" : ""}${app ? " api-jump--app" : ""}`} aria-label="API docs sections" aria-hidden={!shown}>
      <div className="api-jump-in">
        <div className="api-jump-wrap">
          <div className="api-jump-links">
            {jumps.map(([id, label]) => (
              <a
                key={id}
                href={`#${id}`}
                tabIndex={shown ? 0 : -1}
                className={active === id ? "on" : undefined}
                aria-current={active === id ? "true" : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  const el = document.getElementById(id);
                  if (!el) return;
                  const container = app ? el.closest<HTMLElement>(".ci-page") : null;
                  if (container) container.scrollTo({ top: el.getBoundingClientRect().top - container.getBoundingClientRect().top + container.scrollTop - 110, behavior: "smooth" });
                  else window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 130, behavior: "smooth" });
                  const url = new URL(window.location.href);
                  url.hash = id;
                  history.replaceState(history.state, "", url.pathname + url.search + url.hash);
                }}
              >
                {label}
              </a>
            ))}
          </div>
          <div className="api-toolbar api-toolbar--compact"><VersionSwitcher version={version} onChange={onVersionChange} compact tabbable={shown} /><ExportAction app={app} onSelect={() => onVersionChange("v2")} tabbable={shown} /></div>
        </div>
      </div>
    </nav>
  );
}

/** v1 / v2 toggle: a segmented pill, visually set apart from body text and links. */
function VersionSwitcher({
  version,
  onChange,
  compact = false,
  tabbable = true,
}: {
  version: ApiVersion;
  onChange: (v: ApiVersion) => void;
  compact?: boolean;
  tabbable?: boolean;
}) {
  return (
    <div className={`api-ver${compact ? " api-ver--compact" : ""}`}>
      <span className="api-ver-label">
        <GitBranch size={12} aria-hidden="true" />
        API version
      </span>
      <div className="api-ver-seg" role="group" aria-label="Switch API version">
        {(["v2", "v1"] as ApiVersion[]).map((v) => (
          <Button
            variant="ghost"
            key={v}
            type="button"
            aria-pressed={version === v}
            tabIndex={tabbable ? 0 : -1}
            className={`api-ver-opt${version === v ? " on" : ""}`}
            onClick={() => onChange(v)}
          >
            {v}
            <small>{v === "v2" ? "Latest" : "Legacy"}</small>
          </Button>
        ))}
      </div>
    </div>
  );
}
