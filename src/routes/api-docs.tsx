import { createFileRoute } from "@tanstack/react-router";
import { SiteLayout, meta } from "@/components/site/SiteLayout";
import { PageHead, DocLayout, CopyCode } from "@/components/site/SiteKit";

export const Route = createFileRoute("/api-docs")({
  head: () =>
    meta(
      "API — Canton Open Intelligence",
      "Public API and MCP server for Canton Open Intelligence: search the registry, pull the Signal Feed, ask the analyst.",
    ),
  component: ApiDocs,
});

const TOOLS = [
  ["search_ecosystem", "Keyword search across registry companies, their scraped homepages and GitHub summaries, canton.network pages, the Canton Deep Dive white paper and news.", "query · kind · limit"],
  ["get_project", "Full profile for one company: description, categories, homepage content, GitHub organisations and top repositories, social links.", "project"],
  ["list_projects", "List registry companies (id, name, categories), optionally filtered by category text.", "category"],
  ["ecosystem_stats", "Headline counts for the snapshot: projects, GitHub coverage, Canton pages, news and category breakdown.", "—"],
];

const ENDPOINTS: [string, string, string][] = [
  ["GET", "/api/public/feed-items", "The whole Signal Feed as JSON: id, url, title, description, host, source_type, project_ids, published_at, fetched_at, meta — plus the projects with GitHub coverage. Cached for 30 seconds, open to any origin."],
  ["POST", "/api/public/analyst-chat", "Ask the research analyst. Body: { messages: [{ role, content }], page? }. Streams back a cited answer."],
  ["POST", "/api/public/canton-article", "Rewritten version of one story, in our own words, facts and figures intact. Body: { url } — any HTTPS article address. Saved after the first rewrite, so later reads are instant."],
  ["POST", "/api/public/canton-feed", "Scan a batch of company websites for new stories. Body: { cursor, sites: [{ id, name, website }] }. This is what the dashboard's Refresh feed button calls."],
  ["POST", "/api/public/research-search", "Live web search with sources. Body: { question }."],
  ["POST", "/api/public/research", "Streamed research on one project, with sources. Body: { projectId, … }. Same-origin only."],
  ["POST", "/api/public/research-suggest", "Three suggested research prompts for a project. Body: { projectId, project }. Same-origin only."],
];

function ApiDocs() {
  return (
    <SiteLayout>
      <PageHead eyebrow="API" title={<>Ask the ecosystem.<br />
          <em>Programmatically.</em></>}>
        <p className="site-p">
          Everything Canton Open Intelligence shows on screen is available to you as well — the registry,
          the Signal Feed, the analyst. No key, no signup, no rate-limit games. Just ask politely and cite
          the source when you publish.
        </p>
            </PageHead>

      <DocLayout sections={[["mcp", "MCP server"], ["endpoints", "Endpoints"], ["examples", "Examples"], ["rules", "Ground rules"]]}>
      <section id="mcp" className="site-sec">
        <div className="site-eyebrow">MCP server</div>
        <h2 className="site-h2">Four tools, one address.</h2>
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

      <section id="endpoints" className="site-sec">
        <div className="site-eyebrow">Endpoints</div>
        <h2 className="site-h2">Plain HTTP, plain JSON.</h2>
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
      </section>
      <section id="examples" className="site-sec">
        <div className="site-eyebrow">Examples</div>
        <CopyCode label="curl" code={`curl -s https://canton.w3ai.io/api/public/feed-items | head -c 400

curl -s -X POST https://canton.w3ai.io/api/public/analyst-chat \\
  -H 'content-type: application/json' \\
  -d '{"messages":[{"role":"user","content":"Who is building custody on Canton?"}]}'`} />
      </section>

      <section id="rules" className="site-sec">
        <div className="site-eyebrow">Ground rules</div>
        <div className="site-grid">
          <div className="site-card">
            <span className="site-num">01</span>
            <h3>No key needed</h3>
            <p>
              These reads are open. The two scheduled jobs that keep the feed fresh, and the AI proxy the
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
              Stories are rewritten in our own words and link back to the publisher. If you republish, keep
              the original source address with it.
            </p>
          </div>
        </div>
        <div className="site-ctas" style={{ justifyContent: "flex-start", marginTop: 56 }}>
          <a href="/app" className="site-btn primary">100% Free Access →</a>
          <a href="/disclaimer" className="site-btn ghost">Read the disclaimer</a>
        </div>
      </section>
      </DocLayout>
    </SiteLayout>
  );
}
