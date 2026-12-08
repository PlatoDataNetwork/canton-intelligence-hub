import { useState, type FormEvent, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Database, Download, KeyRound, LoaderCircle, Copy, ChevronLeft, ChevronRight, LogOut, FileJson, FileText, Rss } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SiteLayout } from "./SiteLayout";
import { getSavedKey, saveKey } from "./api-key-store";
import { SILOS, type Silo } from "@/lib/public-api/export";

function TerminalExportsLayout({ children }: { children: ReactNode }) {
  return <div className="site intel-app-shell"><main>{children}</main></div>;
}

export function DataExports({ app = false }: { app?: boolean }) {
  const [key, setKey] = useState("");
  const [connected, setConnected] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [selection, setSelection] = useState<Silo[]>(["signals"]);
  const [format, setFormat] = useState<"md" | "json" | "rss">("json");
  const [query, setQuery] = useState("");
  const [since, setSince] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
  const [result, setResult] = useState<{ body: string; format: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const params = new URLSearchParams({ silos: selection.join(","), page: String(page), limit: String(limit) });
  if (query) params.set("q", query);
  if (since) params.set("since", new Date(since + "T00:00:00Z").toISOString());
  const path = `/api/public/v2/export/data.${format}?${params}`;
  const Wrap = app ? TerminalExportsLayout : SiteLayout;
  async function fetchFile(pathname: string, credential: string) {
    const res = await fetch(pathname, { headers: { "x-api-key": credential.trim() } });
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      if (res.status === 401) setConnected(false);
      throw new Error(data?.error?.message ?? "Export unavailable. Please try again.");
    }
    return res.text();
  }
  async function connect(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError("");
    const credential = key.trim() || getSavedKey() || "";
    try {
      await fetchFile("/api/public/v2/export/data.json?silos=registry&limit=1", credential);
      setKey(credential); saveKey(credential); setConnected(true);
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to connect."); }
    finally { setBusy(false); }
  }
  async function generate() {
    setBusy(true); setError(""); setResult(null);
    try { setResult({ body: await fetchFile(path, key), format }); }
    catch (e) { setError(e instanceof Error ? e.message : "Unable to generate export."); }
    finally { setBusy(false); }
  }
  function download() {
    if (!result) return;
    const blob = new Blob([result.body], { type: result.format === "rss" ? "application/rss+xml" : result.format === "md" ? "text/markdown" : "application/feed+json" });
    const url = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = url; a.download = `canton-signals.${result.format}`; a.click(); URL.revokeObjectURL(url);
  }
  const reset = () => setResult(null);
  const FORMATS = [["json", FileJson, "JSON Feed", "Structured, machine-readable"], ["rss", Rss, "RSS", "For feed readers"], ["md", FileText, "Markdown", "Readable reports"]] as const;
  return <Wrap><div className="api-docs-content dx">
    <section className="site-page-head">
      <div className="site-eyebrow">Canton Open Intelligence API · v2 · Data Exports</div>
      <h1 className="site-h1 text-left">Canton Signals.<br /><em>Your data, your format.</em></h1>
      <p className="dx-lede">Pick datasets, choose a format, refine the filters and download. Every file carries source attribution and disclosures.</p>
    </section>
    <section className="site-sec !pt-2">
      <div className="dx-grid">
        <div className="dx-steps">
          <div className="dx-panel">
            <div className="dx-panel-head"><span className="dx-num">1</span><div><h2>Connect your API key</h2><p>Free key, unlimited export requests for now. No key yet? Generate one below.</p></div>{connected && <Button variant="ghost" size="sm" onClick={() => { setConnected(false); setKey(""); saveKey(null); setResult(null); }}><LogOut />Disconnect</Button>}</div>
            {connected ? <p className="dx-ok"><KeyRound size={16} /> Connected · Unlimited export requests</p> : <form onSubmit={connect} className="dx-row">
              <Input type="password" aria-label="API key" placeholder="csk_…" value={key} onChange={e => setKey(e.target.value)} autoComplete="off" className="flex-1 min-w-48" />
              <Button type="submit" className="dx-btn-primary" disabled={busy}>{busy ? <LoaderCircle className="animate-spin" /> : <KeyRound />}Connect key</Button>
            </form>}
            {!connected && <IssueKey onKey={(k) => setKey(k)} />}
          </div>
          <div className="dx-panel">
            <div className="dx-panel-head"><span className="dx-num">2</span><div><h2>Choose datasets</h2><p>{selection.length} of {SILOS.length} selected</p></div><Button variant="outline" size="sm" className="dx-btn-quiet" onClick={() => { setSelection(selection.length === SILOS.length ? [] : SILOS.map(([id]) => id)); setPage(1); reset(); }}>{selection.length === SILOS.length ? "Clear all" : "Select all"}</Button></div>
            <div className="dx-cards">
              {SILOS.map(([id, label, desc]) => <label key={id} className={`dx-card ${selection.includes(id) ? "dx-card-on" : ""}`}>
                <input type="checkbox" className="dx-check size-4 shrink-0 mt-0.5" checked={selection.includes(id)} onChange={e => { setSelection(e.target.checked ? [...selection, id] : selection.filter(x => x !== id)); setPage(1); reset(); }} />
                <span><span className="dx-card-t">{label}</span><span className="dx-card-d">{desc}</span></span>
              </label>)}
            </div>
          </div>
          <div className="dx-panel">
            <div className="dx-panel-head"><span className="dx-num">3</span><div><h2>File format</h2><p>Same data, three shapes.</p></div></div>
            <div className="dx-formats" role="group" aria-label="File format">{FORMATS.map(([id, Icon, name, hint]) => <button type="button" key={id} aria-pressed={format === id} className={`dx-format ${format === id ? "dx-card-on" : ""}`} onClick={() => { setFormat(id); reset(); }}><Icon size={20} /><span className="dx-card-t">{name} <span className="dx-ext">.{id}</span></span><span className="dx-card-d">{hint}</span></button>)}</div>
          </div>
          <div className="dx-panel">
            <div className="dx-panel-head"><span className="dx-num">4</span><div><h2>Refine</h2><p>Optional filters.</p></div></div>
            <div className="dx-fields">
              <label>Search<Input type="search" placeholder="Company or topic" value={query} onChange={e => { setQuery(e.target.value); setPage(1); reset(); }} maxLength={200} /></label>
              <label>Published since (UTC)<Input type="date" value={since} onChange={e => { setSince(e.target.value); setPage(1); reset(); }} /></label>
              <label>Records per dataset<Input aria-label="Records per dataset" type="number" min={1} max={100} value={limit} onChange={e => { setLimit(Math.min(100, Math.max(1, Number(e.target.value) || 1))); reset(); }} /></label>
              <div className="dx-field">Page<div className="dx-pager"><Button variant="outline" size="icon" className="dx-btn-quiet" aria-label="Previous page" disabled={page === 1} onClick={() => { setPage(page - 1); reset(); }}><ChevronLeft /></Button><span>{page}</span><Button variant="outline" size="icon" className="dx-btn-quiet" aria-label="Next page" onClick={() => { setPage(page + 1); reset(); }}><ChevronRight /></Button></div></div>
            </div>
            <p className="dx-note">Publication-date filters exclude undated records. Snapshots keep their original observation dates. If the live Signal archive is empty, archived summaries are identified as summary-only, not full articles.</p>
          </div>
        </div>
        <aside className="dx-side">
          <div className="dx-panel">
            <div className="site-eyebrow !mb-3">Your export</div>
            <dl className="dx-sum">
              <div><dt>Key</dt><dd>{connected ? "Connected" : "Not connected"}</dd></div>
              <div><dt>Datasets</dt><dd>{selection.length ? selection.length : "None"}</dd></div>
              <div><dt>Format</dt><dd>.{format}</dd></div>
              <div><dt>Records</dt><dd>{limit} / dataset · page {page}</dd></div>
              {query && <div><dt>Search</dt><dd>{query}</dd></div>}
              {since && <div><dt>Since</dt><dd>{since}</dd></div>}
            </dl>
            <Button size="lg" className="dx-btn-primary w-full mt-4" disabled={!connected || busy || !selection.length} onClick={generate}>{busy ? <LoaderCircle className="animate-spin" /> : <Database />} {busy ? "Generating…" : "Generate export"}</Button>
            {!connected && <p className="dx-note">Connect a key in step 1 to generate.</p>}
            {error && <p role="alert" className="text-destructive text-sm mt-3">{error}</p>}
          </div>
          <div className="dx-panel">
            <div className="site-eyebrow !mb-3">API request</div>
            <pre className="dx-code">{`curl 'https://canton.w3ai.io${path}' \\\n  -H 'x-api-key: YOUR_CANTON_API_KEY' \\\n  -o canton-signals.${format}`}</pre>
            <p className="dx-note">RSS readers must support an authentication header. Keys are never placed in subscription URLs.</p>
          </div>
        </aside>
      </div>
      {result && <div className="dx-panel mt-6"><div className="flex justify-between items-center flex-wrap gap-3 mb-3"><h3 className="text-lg font-medium">canton-signals.{result.format}</h3><div className="flex gap-2"><Button variant="outline" className="dx-btn-quiet" onClick={async () => { try { await navigator.clipboard.writeText(result.body); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { setError("Clipboard unavailable. Download the file instead."); } }}><Copy />{copied ? "Copied" : "Copy"}</Button><Button className="dx-btn-primary" onClick={download}><Download />Download</Button></div></div><pre className="dx-code max-h-96">{result.body.slice(0, 18000)}{result.body.length > 18000 ? "\n… preview shortened; the download includes the full file." : ""}</pre></div>}
    </section>
  </div></Wrap>;
}


/** Generate a free key right on the export page; the full key is shown once, then filled in above. */
function IssueKey({ onKey }: { onKey: (key: string) => void }) {
  const [state, setState] = useState<{ busy?: boolean; key?: string; err?: string; copied?: boolean }>({});
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setState({ busy: true });
    try {
      const res = await fetch("/api/public/v2/keys", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: f.get("email"), label: "Data Export", website: f.get("website") || "" }) });
      const j = await res.json().catch(() => null);
      if (!res.ok || typeof j?.api_key !== "string") setState({ err: j?.error?.message ?? "Could not create a key." });
      else { saveKey(j.api_key); onKey(j.api_key); setState({ key: j.api_key }); }
    } catch { setState({ err: "Network error — try again." }); }
  }
  if (state.key) return (
    <div className="dx-issued">
      <p className="dx-note">Your new key (shown only once — copy and save it). It's filled in above; press Connect key.</p>
      <div className="dx-row">
        <code className="dx-keycode">{state.key}</code>
        <Button type="button" variant="outline" size="sm" className="dx-btn-quiet" onClick={() => { navigator.clipboard?.writeText(state.key!); setState(s => ({ ...s, copied: true })); }}>{state.copied ? "Copied" : "Copy"}</Button>
      </div>
    </div>
  );
  return (
    <form onSubmit={submit} className="dx-row dx-issue">
      <Input type="email" name="email" required aria-label="Email for a new API key" placeholder="Email for a free key" className="flex-1 min-w-48" />
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: "absolute", left: -9999 }} />
      <Button type="submit" variant="outline" className="dx-btn-quiet" disabled={state.busy}>{state.busy ? <LoaderCircle className="animate-spin" /> : <KeyRound />}Generate API key</Button>
      {state.err && <p className="dx-err w-full">{state.err}</p>}
    </form>
  );
}
