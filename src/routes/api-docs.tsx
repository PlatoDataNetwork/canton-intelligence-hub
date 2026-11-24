import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { SiteLayout, meta } from "@/components/site/SiteLayout";
import { ApiKeyProfile, ApiPlayground } from "@/components/site/ApiPlayground";
import { saveKey, useSavedKey } from "@/components/site/api-key-store";

export const Route = createFileRoute("/api-docs")({
  head: () =>
    meta(
      "API — Canton Signals",
      "Canton Open Intelligence API and MCP server: projects, sources, repos, activity and changes. Free API key, instant.",
    ),
  component: ApiDocs,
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

const V1: [string, string, string][] = [
  ["GET", "/v1/projects?category=&q=&page=&limit=", "Paginated project list (max 100 per page), filter by category or name."],
  ["GET", "/v1/projects/{project_id}", "One project record: description, categories, roles, links, snapshot time, evidence status."],
  ["GET", "/v1/projects/{project_id}/sources", "Evidence sources with status: verified-source / source-reported."],
  ["GET", "/v1/projects/{project_id}/repos", "Public GitHub accounts, stars, languages, last push and top repositories."],
  ["GET", "/v1/projects/{project_id}/activity?period=30d", "Visible development activity for 7d, 30d, 90d or 365d."],
  ["GET", "/v1/changes?since=ISO-time&limit=", "Signals ingested after a time, oldest first; pass next_since to page forward."],
  ["GET", "/v1/datasets/metadata", "Record counts, categories, license and snapshot time."],
  ["GET", "/v1/health", "Service health. No key needed."],
];

const ENDPOINTS: [string, string, string][] = [
  ["GET", "/api/public/feed-items", "The whole Signal Feed as JSON: id, url, title, description, host, source_type, project_ids, published_at, fetched_at, meta — plus the projects with GitHub coverage. Cached for 30 seconds, open to any origin."],
  ["POST", "/api/public/analyst-chat", "Ask the research analyst. Body: { messages: [{ role, content }], page? }. Streams back a cited answer."],
  ["POST", "/api/public/canton-article", "Rewritten version of one signal, in our own words, facts and figures intact. Body: { url } — any HTTPS article address. Saved after the first rewrite, so later reads are instant."],
  ["POST", "/api/public/canton-feed", "Scan a batch of company websites for new signals. Body: { cursor, sites: [{ id, name, website }] }. This is what the dashboard's Refresh feed button calls."],
  ["POST", "/api/public/research-search", "Live web search with sources. Body: { question }."],
  ["POST", "/api/public/research", "Streamed research on one project, with sources. Body: { projectId, … }. Same-origin only."],
  ["POST", "/api/public/research-suggest", "Three suggested research prompts for a project. Body: { projectId, project }. Same-origin only."],
];

function ApiDocs() {
  return (
    <SiteLayout>
      <section className="site-page-head">
        <div className="site-eyebrow">API</div>
        <h1 className="site-h1" style={{ textAlign: "left" }}>
          Ask the ecosystem.<br />
          <em>Programmatically.</em>
        </h1>
        <p className="site-p">
          Everything Canton Signals shows on screen is available to you as well — the registry,
          the Signal Feed, the analyst. The v1 API takes a free key you get instantly below — one form,
          once, and it never expires.
        </p>
      </section>

      <DocsJumpBar />
      <GetKey />
      <ApiPlayground />
      <ApiKeyProfile />

      <section className="site-sec" id="rest-api" style={{ paddingTop: 20 }}>
        <div className="site-eyebrow">REST API · v1</div>
        <h2 className="site-h2">Canton Open Intelligence API.</h2>
        <p className="site-p">
          Base address: <code className="site-inline">https://canton.w3ai.io/api/public</code>. Send your key in
          the <code className="site-inline">x-api-key</code> header. Responses carry ETags (send{" "}
          <code className="site-inline">If-None-Match</code> for free 304s) and remaining-quota headers. Full spec:{" "}
          <a className="site-inline" href="/api/public/v1/openapi.json">OpenAPI 3.1</a>.
        </p>
        <div className="site-list">
          {V1.map(([method, path, desc]) => (
            <div className="site-endpoint" key={path}>
              <div>
                <span className={`site-method ${method.toLowerCase()}`}>{method}</span>
                <code className="site-inline">{path}</code>
              </div>
              <p>{desc}</p>
            </div>
          ))}
        </div>
        <div className="site-code">
          {`curl -s https://canton.w3ai.io/api/public/v1/projects?category=wallet \
  -H 'x-api-key: csk_your_key_here'

curl -s https://canton.w3ai.io/api/public/v1/projects/digital-asset/activity?period=90d \
  -H 'x-api-key: csk_your_key_here'

// JavaScript
const res = await fetch("https://canton.w3ai.io/api/public/v1/changes?since=2026-11-01T00:00:00Z", {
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
            <h3>Keys for v1 only</h3>
            <p>
              The v1 API needs a free key; the open endpoints above do not. The two scheduled jobs that keep the feed fresh, and the AI proxy the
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
          <a href="/app" className="site-btn primary">100% Free Access →</a>
          <a href="/disclaimer" className="site-btn ghost">Read the disclaimer</a>
        </div>
      </section>
    </SiteLayout>
  );
}

function GetKey() {
  const [state, setState] = useState<{ busy?: boolean; key?: string; err?: string }>({});
  const saved = useSavedKey();
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setState({ busy: true });
    try {
      const res = await fetch("/api/public/v1/keys", {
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
      {saved && !state.key && <p className="pg-note">A key is already saved in this browser — open the key icon in the corner to see it, or jump to the <a href="#playground">playground</a>.</p>}
      {state.key ? (
        <div className="site-keyout">
          <p className="site-p" style={{ margin: "0 0 10px" }}>Your key — copy it somewhere safe. It is also saved in this browser so the playground below is ready to use:</p>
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

const JUMPS: [string, string][] = [
  ["get-key", "Get a key"],
  ["playground", "Playground"],
  ["rest-api", "REST API"],
  ["mcp", "MCP server"],
  ["open-endpoints", "Open endpoints"],
  ["ground-rules", "Ground rules"],
];

/** Section jump bar: slides in under the header once the reader scrolls past the intro. */
function DocsJumpBar() {
  const [shown, setShown] = useState(false);
  const [active, setActive] = useState("get-key");
  useEffect(() => {
    const onScroll = () => {
      const first = document.getElementById("get-key");
      setShown(!!first && first.getBoundingClientRect().top < 120);
      let cur = JUMPS[0]![0];
      for (const [id] of JUMPS) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top < 160) cur = id;
      }
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) cur = JUMPS[JUMPS.length - 1]![0];
      setActive(cur);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <nav className={`api-jump${shown ? " on" : ""}`} aria-label="API docs sections" aria-hidden={!shown}>
      <div className="api-jump-in">
        {JUMPS.map(([id, label]) => (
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
    </nav>
  );
}
