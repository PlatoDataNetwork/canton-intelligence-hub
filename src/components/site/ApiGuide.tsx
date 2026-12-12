import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { BookOpen, FileText, Rocket, ExternalLink, Copy, Check, Code2, ChevronRight } from "lucide-react";
import { Sheet, SheetContent, SheetTitle, SheetDescription, SheetTrigger } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import "./api-guide.css";
import { API_SITE, LANGS, SAMPLE_SECTIONS, codeSamples, type Lang } from "./api-code-samples";

const BASE = API_SITE.base;
const IMG = "/media/api-guide/";

function Code({ children }: { children: string }) {
  const [done, setDone] = useState(false);
  return <div className="ag-code"><button type="button" aria-label="Copy code" onClick={() => { void navigator.clipboard.writeText(children); setDone(true); setTimeout(() => setDone(false), 1500); }}>{done ? <Check size={14} /> : <Copy size={14} />}</button><pre><code>{children}</code></pre></div>;
}
// Real sizes reserve each screenshot's space while it loads (the slow preview server otherwise shows a thin bar).
const SHOT_SIZE: Record<string, [number, number]> = { "1-overview": [1280, 900], "step-1": [659, 196], "step-2": [659, 255], "step-3": [659, 582], "step-4": [659, 105] };
function Shot({ src, alt, eager }: { src: string; alt: string; eager?: boolean }) {
  const name = src.replace(/\.png$/, ""), [w, h] = SHOT_SIZE[name] ?? [1280, 720];
  return <figure className="ag-shot"><picture><source srcSet={`${IMG}${name}.webp`} type="image/webp" /><img src={IMG + src} alt={alt} width={w} height={h} loading={eager ? "eager" : "lazy"} decoding="async" /></picture><figcaption>{alt}</figcaption></figure>;
}
function H({ id, children }: { id: string; children: ReactNode }) { return <h2 id={id}><a href={`#${id}`}>{children}</a></h2>; }

const TABS = [["guide", "Getting started", BookOpen], ["code", "Code examples", Code2], ["reference", "Endpoint reference", FileText], ["deploy", "Deployment guide", Rocket]] as const;
export type Tab = (typeof TABS)[number][0];
const TOC: Record<Tab, [string, string][]> = {
  guide: [["overview", "Overview"], ["key", "1. Get an API key"], ["format", "2. Choose a format"], ["datasets", "3. Pick datasets"], ["preview", "4. Preview & download"], ["code", "5. Call it from code"]],
  code: SAMPLE_SECTIONS.map(([id, label]) => [`code-${id}`, label] as [string, string]),
  reference: [["auth", "Authentication"], ["endpoints", "Endpoints"], ["params", "Parameters"], ["errors", "Errors & limits"]],
  deploy: [["deploy-overview", "Overview"], ["env", "Environment"], ["cron", "Scheduled sync"], ["vercel", "Vercel / Node"], ["worker", "Cloudflare Worker"], ["checklist", "Go-live checklist"]],
};

type DocsTarget = { tab?: Tab; lang?: Lang };
const OPEN_EVENT = "api-docs:open";
/** Opens the documentation overlay from anywhere on the page, optionally on a tab and language. */
export function openApiDocs(target: DocsTarget = {}) {
  window.dispatchEvent(new CustomEvent<DocsTarget>(OPEN_EVENT, { detail: target }));
}

const LANG_STORE = "api-code-lang";
function initialLang(): Lang {
  try { const v = localStorage.getItem(LANG_STORE); if (LANGS.some(([id]) => id === v)) return v as Lang; } catch { /* storage blocked */ }
  return "curl";
}

export function ApiDocsView({ page = false, initialTab = "guide", lang: langProp, exportPath }: { page?: boolean; initialTab?: Tab | undefined; lang?: Lang | undefined; exportPath?: string | undefined }) {
  const [tab, setTab] = useState<Tab>(initialTab ?? "guide");
  const [lang, setLangState] = useState<Lang>(() => {
    // A language picked from the page's buttons is remembered too, not only one picked in here.
    if (langProp) { try { localStorage.setItem(LANG_STORE, langProp); } catch { /* storage blocked */ } return langProp; }
    return initialLang();
  });
  const setLang = (l: Lang) => { setLangState(l); try { localStorage.setItem(LANG_STORE, l); } catch { /* storage blocked */ } };
  const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  return <div className={page ? "ag-page" : "ag-panel"}>
    <header className="ag-top">
      {!page && <div className="ag-crumb"><Link to="/api/documentation" className="ag-open">Open as page <ExternalLink size={13} /></Link></div>}
      <nav className="ag-tabs" role="tablist">{TABS.map(([id, label, Icon]) => <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? "on" : ""} onClick={() => setTab(id)}><Icon size={15} />{label}</button>)}</nav>
    </header>
    <div className="ag-body">
      <aside className="ag-toc"><p>On this page</p>{TOC[tab].map(([id, l]) => <button key={id} onClick={() => go(id)}>{l}</button>)}
        <Link to="/api" className="ag-full">Full API Docs <ExternalLink size={13} /></Link></aside>
      <article className="ag-md">{tab === "guide" ? <Guide onCode={() => setTab("code")} /> : tab === "code" ? <CodeExamples lang={lang} setLang={setLang} exportPath={exportPath} /> : tab === "reference" ? <Reference /> : <Deploy />}</article>
    </div>
  </div>;
}

export function ApiGuide({ exportPath }: { exportPath?: string }) {
  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState<DocsTarget>({});
  useEffect(() => {
    const onOpen = (e: Event) => { setTarget({ ...(e as CustomEvent<DocsTarget>).detail }); setOpen(true); };
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
  }, []);
  return <div className="ag-actions">
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild><Button variant="outline" size="sm" onClick={() => setTarget({})}><BookOpen />Documentation</Button></SheetTrigger>
      <SheetContent side="right" className="ag-sheet">
        <SheetTitle className="sr-only">Canton Signals API documentation</SheetTitle>
        <SheetDescription className="sr-only">Instructions, endpoint reference and deployment guide.</SheetDescription>
        <ApiDocsView key={`${target.tab ?? "guide"}-${target.lang ?? ""}`} initialTab={target.tab} lang={target.lang} exportPath={exportPath} />
      </SheetContent>
    </Sheet>
    <Button variant="ghost" size="sm" onClick={() => { setTarget({ tab: "reference" }); setOpen(true); }}><FileText />API Docs</Button>
  </div>;
}

function Guide({ onCode }: { onCode: () => void }) {
  return <>
    <h1>Canton Signals Data API</h1>
    <p className="ag-lead">Export Canton ecosystem data — Signals, Registry, Research, GitHub, Validators and more — as JSON Feed, Markdown, CSV or RSS. This guide walks through the Data Exports page step by step.</p>
    <H id="overview">Overview</H>
    <Shot src="1-overview.png" eager alt="The Data Exports page: steps on the left, export summary and API request on the right" />
    <p>The page has four numbered steps. The right column always shows your current selection and the exact <code>curl</code> request that reproduces it.</p>
    <H id="key">1. Get an API key</H>
    <ol><li>Enter your email and press <strong>Generate API key</strong>.</li><li>Copy the <code>csk_…</code> key immediately — it is shown only once. We store only a hash.</li><li>Paste it into the key field and press <strong>Connect key</strong>.</li></ol>
    <Shot src="step-1.png" alt="Step 1 — connect or generate an API key" />
    <blockquote><strong>Note:</strong> keys are saved in this browser only. Use <em>Disconnect</em> on shared computers.</blockquote>
    <H id="format">2. Choose a format</H>
    <table><thead><tr><th>Format</th><th>Extension</th><th>Best for</th></tr></thead><tbody>
      <tr><td>JSON Feed</td><td><code>.json</code></td><td>Apps and pipelines</td></tr><tr><td>Markdown</td><td><code>.md</code></td><td>Readable reports, LLM context</td></tr>
      <tr><td>CSV</td><td><code>.csv</code></td><td>Spreadsheets & Excel</td></tr><tr><td>RSS</td><td><code>.rss</code></td><td>Feed readers</td></tr></tbody></table>
    <Shot src="step-2.png" alt="Step 2 — file format cards" />
    <H id="datasets">3. Pick datasets</H>
    <p>Select one or more datasets. Each becomes a <code>silos</code> value in the request (for example <code>signals,registry</code>).</p>
    <Shot src="step-3.png" alt="Step 3 — dataset selection" />
    <H id="preview">4. Preview & download</H>
    <p>Once connected, the live preview shows the first records. Press <strong>Generate export</strong> and then <strong>Download</strong>. Every file carries source attribution and the Infiniti Markets LLC disclosure.</p>
    <Shot src="step-4.png" alt="Step 4 — live preview panel" />
    <H id="code">5. Call it from code</H>
    <Code>{`curl '${BASE}/export/data.json?silos=signals,registry&page=1&limit=100' \\
  -H 'x-api-key: YOUR_CANTON_API_KEY' -o canton-signals.json`}</Code>
    <Code>{`const res = await fetch("${BASE}/export/data.csv?silos=validators", {
  headers: { "x-api-key": process.env.CANTON_API_KEY! },
});
const csv = await res.text();`}</Code>
    <p><button type="button" className="ag-more" onClick={onCode}>The same calls in Node.js, Python, PHP, C# and Go <ChevronRight size={14} /></button></p>
  </>;
}

function CodeExamples({ lang, setLang, exportPath }: { lang: Lang; setLang: (l: Lang) => void; exportPath?: string | undefined }) {
  const samples = codeSamples(lang, exportPath);
  const bar = useRef<HTMLDivElement>(null);
  // On a phone the bar scrolls sideways: keep the chosen language in view.
  useEffect(() => {
    const el = bar.current, on = el?.querySelector<HTMLElement>("button.on");
    if (el && on && el.scrollWidth > el.clientWidth) el.scrollLeft = on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2;
  }, [lang]);
  const label = LANGS.find(([id]) => id === lang)?.[1] ?? lang;
  return <>
    <h1>Code examples</h1>
    <p className="ag-lead">Complete, copy-ready calls for every common task. Pick a language; your choice is remembered. Set <code>{API_SITE.keyEnv}</code> to your <code>{API_SITE.keyPrefix}…</code> key first.</p>
    <div ref={bar} className="ag-langs" role="tablist" aria-label="Language">{LANGS.map(([id, l]) => <button key={id} type="button" role="tab" aria-selected={lang === id} className={lang === id ? "on" : ""} onClick={() => setLang(id)}>{l}</button>)}</div>
    {SAMPLE_SECTIONS.map(([id, title, note]) => <section key={id} aria-label={`${title} in ${label}`}>
      <H id={`code-${id}`}>{title}</H>
      <p>{note}</p>
      <Code>{samples[id]}</Code>
    </section>)}
  </>;
}

function Reference() {
  const rows: [string, string][] = [
    ["GET /health", "Service status (no key needed)"], ["GET /export/data.{json|md|csv|rss}", "Multi-dataset export"],
    ["GET /signals", "Signals as JSON Feed"], ["GET /signals/{id}", "One Signal"], ["GET /signals/download/data.{format}", "Fixed Signals export"],
    ["GET /signals/sync", "Cursor-based mirror of the Signals feed"], ["GET /projects", "Project Registry (q, category, page, limit)"],
    ["GET /projects/{id}", "One project"], ["GET /projects/{id}/activity", "GitHub activity (period=30d)"], ["GET /changes", "Changes since a timestamp (since, limit ≤ 200)"],
    ["GET /datasets/metadata", "Dataset descriptions"], ["GET /openapi.json", "OpenAPI specification"],
  ];
  return <>
    <h1>Endpoint reference</h1>
    <p className="ag-lead">Base URL: <code>{BASE}</code>. V1 (<code>/api/public/v1</code>) remains available for legacy clients.</p>
    <H id="auth">Authentication</H>
    <p>Send your key in either header:</p>
    <Code>{`x-api-key: csk_...
# or
Authorization: Bearer csk_...`}</Code>
    <H id="endpoints">Endpoints</H>
    <table><thead><tr><th>Route</th><th>Description</th></tr></thead><tbody>{rows.map(([r, d]) => <tr key={r}><td><code>{r}</code></td><td>{d}</td></tr>)}</tbody></table>
    <H id="params">Parameters</H>
    <ul><li><code>silos</code> — comma list: signals, registry, showcase, research, github, developers, sources, relationships, validators, network, calendar</li><li><code>page</code>, <code>limit</code> — pagination (default limit 100 for exports)</li><li><code>since</code> — ISO timestamp for <code>/changes</code></li></ul>
    <H id="errors">Errors & limits</H>
    <table><thead><tr><th>Status</th><th>Meaning</th></tr></thead><tbody><tr><td>401</td><td>Missing or invalid key</td></tr><tr><td>403</td><td>Key revoked</td></tr><tr><td>429</td><td>Quota exceeded — retry after the reset</td></tr><tr><td>400</td><td>Invalid parameter</td></tr></tbody></table>
  </>;
}

function Deploy() {
  return <>
    <h1>Deployment guide</h1>
    <p className="ag-lead">How to run a service that consumes the Canton Signals API in production and keeps a local copy in sync.</p>
    <H id="deploy-overview">Overview</H>
    <ol><li>Generate a dedicated production key (one per environment).</li><li>Store it as a server-side secret — never in browser code.</li><li>Do an initial full export, then poll <code>/signals/sync</code> or <code>/changes</code> with a cursor.</li></ol>
    <H id="env">Environment</H>
    <Code>{`# .env (server only)
CANTON_API_KEY=csk_your_production_key
CANTON_API_BASE=${BASE}`}</Code>
    <H id="cron">Scheduled sync</H>
    <Code>{`const cursor = await db.get("canton_cursor"); // { since, after } or null
const url = new URL(process.env.CANTON_API_BASE + "/signals/sync");
if (cursor) { url.searchParams.set("since", cursor.since); url.searchParams.set("after", cursor.after); }
url.searchParams.set("limit", "500");
const res = await fetch(url, { headers: { "x-api-key": process.env.CANTON_API_KEY } });
if (res.status === 429) return; // back off until next run
const body = await res.json();      // { data, has_more, next_cursor }
await db.upsertMany(body.data);
if (body.next_cursor) await db.set("canton_cursor", body.next_cursor);
// repeat while body.has_more is true`}</Code>
    <p>Run every 5–15 minutes. Data refreshes on roughly a 5-minute cadence, so faster polling adds no value.</p>
    <H id="vercel">Vercel / Node</H>
    <ol><li>Add <code>CANTON_API_KEY</code> under Project → Settings → Environment Variables.</li><li>Put the sync code in <code>api/canton-sync.ts</code>.</li><li>Schedule it in <code>vercel.json</code>:</li></ol>
    <Code>{`{ "crons": [{ "path": "/api/canton-sync", "schedule": "*/10 * * * *" }] }`}</Code>
    <H id="worker">Cloudflare Worker</H>
    <Code>{`npx wrangler secret put CANTON_API_KEY
# wrangler.toml
[triggers]
crons = ["*/10 * * * *"]`}</Code>
    <Code>{`export default {
  async scheduled(_e, env) {
    const r = await fetch("${BASE}/changes", { headers: { "x-api-key": env.CANTON_API_KEY } });
    // store r.json() in KV / D1
  },
};`}</Code>
    <H id="checklist">Go-live checklist</H>
    <ul className="ag-check"><li>Key stored only as a server secret</li><li>Handles 401/403 by alerting, 429 by backing off</li><li>Cursor persisted between runs</li><li>Attribution and disclosure kept when republishing data</li><li>Health check: <code>GET {BASE}/health</code></li></ul>
  </>;
}
