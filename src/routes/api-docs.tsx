import { createFileRoute, Link } from "@tanstack/react-router";
import { Download, GitBranch } from "lucide-react";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { SiteLayout, meta } from "@/components/site/SiteLayout";
import { ApiKeyProfile, EndpointList } from "@/components/site/ApiPlayground";
import { saveKey, useSavedKey } from "@/components/site/api-key-store";

export const Route = createFileRoute("/api-docs")({
  head: () =>
    meta(
      "Canton Signals API — Open Canton Network Data and MCP Server",
      "Free Canton Open Intelligence API and MCP server: projects, sources, repositories, signals, activity and changes, with an instant free API key.",
    ),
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
    list.push(["GET", "/v2/signals?type=briefing&q=&project=&since=&until=&page=&limit=&format=json", "v2 only — lists the latest signals, newest first. Filter by type (articles, briefing, news, github, all), keyword, project, source host or date range; add format=csv to download."]);
    list.push(["GET", "/v2/signals/{signal_id}", "v2 only — returns one signal with its published article text when available."]);
    list.push(["GET", "/v2/export/data.{format}?silos=&q=&since=&page=&limit=", "v2 only — returns ready-to-republish or LLM-ready bundles in JSON Feed (.json), RSS 2.0 (.rss) or Markdown (.md) across any public dataset."]);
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
    history.replaceState(null, "", url.pathname + url.search + url.hash);
  }
  const Wrap = app
    ? ({ children }: { children: ReactNode }) => <div className="site intel-app-shell"><main>{children}</main></div>
    : SiteLayout;
  const isV2 = version === "v2";
  return (
    <Wrap>
      <section className="site-page-head">
        <div className="api-head">
          <div className="api-head-main">
            <div className="site-eyebrow">API</div>
            <h1 className="site-h1" style={{ textAlign: "left" }}>
              Ask the ecosystem.<br />
              <em>Programmatically.</em>
            </h1>
            <p className="site-p">
              Everything Canton Signals shows on screen is available to you as well — the registry,
              the Signal Feed, the analyst. The {version} API takes a free key you get instantly below — one form,
              once, and it never expires.
            </p>
          </div>
          <VersionSwitcher version={version} onChange={pickVersion} />
        </div>
      </section>

      {!app && <DocsJumpBar version={version} onVersionChange={pickVersion} />}
      <GetKey version={version} />
      <ApiKeyProfile />
      {isV2 && (
        <section className="site-sec !pt-5" id="data-exports">
          <div className="site-eyebrow">Data Exports · v2</div>
          <h2 className="site-h2">Your datasets. Three formats.</h2>
          <p className="site-p mt-3">Pick any public datasets and download them as Markdown, JSON Feed or RSS with your API key — unlimited export requests for now. Endpoint: <code className="site-inline">/api/public/v2/export/data.{"{md|json|rss}"}</code>. Existing endpoint quotas are unchanged.</p>
          <div className="mt-6">
            <Link to={app ? "/exports" : "/data-export"} onClick={() => pickVersion("v2")} className="site-btn primary inline-flex items-center gap-2">
              <Download size={16} />
              Open Data Exports
            </Link>
          </div>
        </section>
      )}

      <section className="site-sec" id="rest-api" style={{ paddingTop: 20 }}>
        <div className="site-eyebrow">REST API · {version}</div>
        <h2 className="site-h2">Canton Open Intelligence API.</h2>
        <p className="site-p">
          Base address: <code className="site-inline">https://canton.w3ai.io/api/public</code>. Send your key in
          the <code className="site-inline">x-api-key</code> header. Responses carry ETags (send{" "}
          <code className="site-inline">If-None-Match</code> for free 304s) and remaining-quota headers. Full spec:{" "}
          <a className="site-inline" href={`/api/public/${version}/openapi.json`}>OpenAPI 3.1 ({version})</a>.
        </p>
        <EndpointList key={version} docs={versionedEndpoints(version)} version={version} />
        <div className="site-code">
          {`curl -s https://canton.w3ai.io/api/public/${version}/projects?category=wallet \\
  -H 'x-api-key: csk_your_key_here'

curl -s https://canton.w3ai.io/api/public/${version}/projects/digital-asset/activity?period=90d \\
  -H 'x-api-key: csk_your_key_here'${isV2 ? `

curl -s 'https://canton.w3ai.io/api/public/v2/export/data.rss?silos=signals,registry&limit=25' \\
  -H 'x-api-key: csk_your_key_here'` : ""}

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
    </Wrap>
  );
}

function GetKey({ version }: { version: ApiVersion }) {
  const [state, setState] = useState<{ busy?: boolean; key?: string; err?: string }>({});
  const saved = useSavedKey();
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setState({ busy: true });
    try {
      const res = await fetch(`/api/public/${version}/keys`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: f.get("email"), label: f.get("label") || undefined, website: f.get("website") || "" }),
      });
      const j = await res.json();
      if (!res.ok) setState({ err: j?.error?.message ?? "Could not create a key." });
      else { setState({ key: j.api_key }); saveKey(j.api_key); }
    } catch {
      setState({ err: "Network error — try again." });
    }
  }
  return (
    <section className="site-sec" id="get-key" style={{ paddingTop: 20 }}>
      <div className="site-eyebrow">Get your API key</div>
      <h2 className="site-h2">Free, instant, never expires.</h2>
      <p className="site-p">Enter your email and we issue a key on the spot. Copy it once and keep it — there is no need to ask again.</p>
      {saved && !state.key && <p className="pg-note">A key is already saved in this browser — open the key icon in the corner to see it, or press <b>Try it</b> on any endpoint <a href="#rest-api">below</a>.</p>}
      {state.key ? (
        <div className="site-keyout">
          <p className="site-p" style={{ margin: "0 0 10px" }}>Your key — copy it somewhere safe. It is also saved in this browser so you can press Try it on any endpoint below:</p>
          <code>{state.key}</code>
          <div className="site-ctas" style={{ justifyContent: "flex-start", marginTop: 14 }}>
            <button type="button" className="site-btn primary" onClick={() => navigator.clipboard?.writeText(state.key ?? "")}>Copy key</button>
          </div>
        </div>
      ) : (
        <form className="site-keyform" onSubmit={submit}>
          <input name="email" type="email" required maxLength={254} placeholder="you@company.com" aria-label="Email" />
          <input name="label" maxLength={80} placeholder="Project name (optional)" aria-label="Project name" />
          <input name="website" className="hp" tabIndex={-1} autoComplete="off" aria-hidden="true" />
          <button className="site-btn primary" disabled={state.busy}>{state.busy ? "Creating…" : "Get API key"}</button>
        </form>
      )}
      {state.err && <p className="site-keyerr" role="alert">{state.err}</p>}
    </section>
  );
}

/** Section jump bar: slides in under the header once the reader scrolls past the intro. */
function DocsJumpBar({ version, onVersionChange }: { version: ApiVersion; onVersionChange: (v: ApiVersion) => void }) {
  const isV2 = version === "v2";
  const jumps: [string, string][] = [
    ["get-key", "Get a key"],
    ...(isV2 ? ([["data-exports", "Data Exports"]] as [string, string][]) : []),
    ["rest-api", "REST API"],
    ["mcp", "MCP server"],
    ["open-endpoints", "Open endpoints"],
    ["ground-rules", "Ground rules"],
  ];
  const [shown, setShown] = useState(false);
  const [active, setActive] = useState("get-key");
  useEffect(() => {
    const onScroll = () => {
      const first = document.getElementById("get-key");
      setShown(!!first && first.getBoundingClientRect().top < 120);
      let cur = jumps[0]![0];
      for (const [id] of jumps) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top < 160) cur = id;
      }
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) cur = jumps[jumps.length - 1]![0];
      setActive(cur);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [isV2]);
  return (
    <nav className={`api-jump${shown ? " on" : ""}`} aria-label="API docs sections" aria-hidden={!shown}>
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
                  window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 130, behavior: "smooth" });
                  history.replaceState(null, "", `#${id}`);
                }}
              >
                {label}
              </a>
            ))}
          </div>
          <VersionSwitcher version={version} onChange={onVersionChange} compact tabbable={shown} />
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
          <button
            key={v}
            type="button"
            aria-pressed={version === v}
            tabIndex={tabbable ? 0 : -1}
            className={`api-ver-opt${version === v ? " on" : ""}`}
            onClick={() => onChange(v)}
          >
            {v}
            <small>{v === "v2" ? "Latest" : "Legacy"}</small>
          </button>
        ))}
      </div>
    </div>
  );
}
