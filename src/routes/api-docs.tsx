import { createFileRoute, Link } from "@tanstack/react-router";
import { Download, Copy, GitBranch } from "lucide-react";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { SiteLayout, meta } from "@/components/site/SiteLayout";
import { ApiKeyProfile, EndpointList } from "@/components/site/ApiPlayground";
import { isValidKey, maskKey, saveKey, useSavedKey } from "@/components/site/api-key-store";
import { apiOperations } from "@/lib/public-api/openapi";
import { SnapshotFreshness } from "@/components/site/SnapshotFreshness";
import { API_ERRORS } from "@/lib/public-api/errors";
import { Button } from "@/components/ui/button";
import { SimpleApi } from "@/components/site/v3/SimpleApi";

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

type ApiVersion = "v1" | "v2" | "v3";

function versionedEndpoints(v: "v1" | "v2"): [string, string, string][] {
  return apiOperations(v).map(operation => [operation.method, operation.path, operation.description ?? operation.summary]);
}

const ENDPOINTS: [string, string, string][] = [
  ["GET", "/api/public/feed-items", "Bounded Signal Feed pages: limit defaults to 50 (max 100), page defaults to 1; follow next_page. Pages scan source rows then withhold unfinished articles, so may contain fewer than limit. Includes GitHub activity. ETag/304 and shared 30-second caching. Existing archive consumers explicitly use all=1; updates=1 is the legacy recent-update batch. These opt-ins retain the old unpaginated items/githubProjects shape. No IP throttle is currently configured."],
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
  const Wrap = app ? TerminalDocsLayout : SiteLayout;
  return (
    <Wrap>
      <div className="api-docs-content">
        <section className="site-page-head">
          <div className="site-eyebrow">API &amp; Data Export</div>
          <h1 className="site-h1 api-title" style={{ textAlign: "left" }}>
            Canton data, on demand.
            <em>Get a key. Pick datasets. Download.</em>
          </h1>
          <p className="site-p">Everything Canton Signals shows on screen — Signals, the Project Registry, research, GitHub, validators and more — in one place. Free key, no sign-up, export as JSON, Markdown or CSV.</p>
        </section>
        <SimpleApi />
      </div>
    </Wrap>
  );
}

/** First steps: get a free key, then send it with your first request. */
function FirstSteps({ version }: { version: "v1" | "v2" }) {
  const saved = useSavedKey();
  const [state, setState] = useState<{ busy?: boolean; key?: string; err?: string }>({});
  const [show, setShow] = useState(false);
  const [copied, setCopied] = useState(false);
  const [askNew, setAskNew] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setState({ busy: true });
    setCopied(false);
    try {
      const res = await fetch(`/api/public/${version}/keys`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: f.get("email"), label: f.get("label") || undefined, website: f.get("website") || "" }),
      });
      const j = await res.json();
      if (!res.ok || typeof j?.api_key !== "string" || !isValidKey(j.api_key)) setState({ err: j?.error?.message ?? "Could not create a key." });
      else { saveKey(j.api_key); setState({ key: j.api_key }); }
    } catch {
      setState({ err: "Network error — try again." });
    }
  }

  const issued = state.key;
  const existing = askNew ? null : saved;

  return (
    <section className="site-sec" id="first-steps" style={{ paddingTop: 20 }}>
      <div className="site-eyebrow">First steps</div>
      <h2 className="site-h2">Get your API key, then make your first call.</h2>
      <p className="site-p">
        Keys are free, issued on the spot and never expire. Enter your email and we hand you a key right here — no sign-up, no approval wait.
      </p>
      <div className="site-grid">
        <div className="site-card">
          <span className="site-num">01</span>
          <h3>Ask for a key</h3>
          <p>Drop your email below and we create one immediately. A project name is optional and only helps you tell your keys apart.</p>
        </div>
        <div className="site-card">
          <span className="site-num">02</span>
          <h3>Copy it once</h3>
          <p>The full key is shown one time and never again — we keep only a hash. Store it in a password manager or an environment variable.</p>
        </div>
        <div className="site-card">
          <span className="site-num">03</span>
          <h3>Send it with every request</h3>
          <p>Add it as <code className="site-inline">x-api-key: csk_…</code> or <code className="site-inline">Authorization: Bearer csk_…</code> and the API answers with your quota left in the headers.</p>
        </div>
      </div>

      {issued ? (
        <div className="site-keyout">
          <p className="site-p" style={{ margin: "0 0 10px" }}>Your key (shown only once — copy it now):</p>
          <code>{issued}</code>
          <div className="site-ctas" style={{ justifyContent: "flex-start", marginTop: 14 }}>
            <button type="button" className="site-btn primary" onClick={() => { navigator.clipboard?.writeText(issued); setCopied(true); }}>
              <Copy size={14} aria-hidden="true" />{copied ? "Copied" : "Copy key"}
            </button>
            <a href="#rest-api" className="site-btn ghost">Try an endpoint</a>
          </div>
        </div>
      ) : existing ? (
        <div className="site-keyout">
          <p className="site-p" style={{ margin: "0 0 10px" }}>Key saved in this browser:</p>
          <code>{show ? existing : maskKey(existing)}</code>
          <div className="site-ctas" style={{ justifyContent: "flex-start", marginTop: 14 }}>
            <button type="button" className="site-btn ghost" onClick={() => setShow(!show)}>{show ? "Hide" : "Reveal"}</button>
            <button type="button" className="site-btn ghost" onClick={() => { navigator.clipboard?.writeText(existing); setCopied(true); }}>
              <Copy size={14} aria-hidden="true" />{copied ? "Copied" : "Copy key"}
            </button>
            <button type="button" className="site-btn ghost" onClick={() => { setAskNew(true); setCopied(false); }}>Get another key</button>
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
    ["first-steps", "First steps"],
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
        {(["v3", "v2", "v1"] as ApiVersion[]).map((v) => (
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
            <small>{v === "v3" ? "Simple" : v === "v2" ? "Latest" : "Legacy"}</small>
          </Button>
        ))}
      </div>
    </div>
  );
}
