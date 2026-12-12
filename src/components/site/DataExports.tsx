import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Database, Download, KeyRound, LoaderCircle, Copy, ChevronLeft, ChevronRight, LogOut, FileJson, FileText, Rss } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SiteLayout } from "./SiteLayout";
import { getSavedKey, saveKey, useSavedKey } from "./api-key-store";
import { SILOS, type Silo, type ExportRecord } from "@/lib/public-api/export";
import { PreviewBrowser } from "./PreviewBrowser";
import { EXPORT_DISCLOSURE } from "@/lib/public-api/export-disclosure";
import { ApiKeyPanel } from "./ApiPlayground";
import { ApiGuide, openApiDocs } from "./ApiGuide";
import { LANGS } from "./api-code-samples";
import { rowsFromFeed, toCsv } from "./v3/convert";
import { Check, Sheet } from "lucide-react";

function TerminalExportsLayout({ children }: { children: ReactNode }) {
  return <div className="site intel-app-shell"><main>{children}</main></div>;
}

export function DataExports({ app = false }: { app?: boolean }) {
  const [key, setKey] = useState("");
  const [connected, setConnected] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [selection, setSelection] = useState<Silo[]>(["signals"]);
  const [format, setFormat] = useState<"md" | "json" | "rss" | "csv">("json");
  const page = 1, limit = 100;
  const setPage = (_: number) => {};
  const [preview, setPreview] = useState<{ body: string; busy: boolean; err: string }>({ body: "", busy: false, err: "" });
  const [result, setResult] = useState<{ body: string; format: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const params = new URLSearchParams({ silos: selection.join(","), page: String(page), limit: String(limit) });
  const path = `/api/public/v2/export/data.${format === "csv" ? "json" : format}?${params}`;
  const silosKey = selection.join(",");
  // Preview loads only when asked; changing the selection clears stale results and errors.
  const [records, setRecords] = useState<ExportRecord[] | null>(null);
  useEffect(() => { setRecords(null); setPreview({ body: "", busy: false, err: "" }); setError(""); }, [connected, silosKey, format]);
  const savedKey = useSavedKey();
  const [checking, setChecking] = useState(false);
  // The key saved in this browser connects the page on its own; forgetting it disconnects again.
  useEffect(() => {
    if (!savedKey) { setConnected(false); setKey(""); return; }
    if (connected && key === savedKey) return;
    let alive = true;
    setChecking(true);
    fetch("/api/public/v2/export/data.json?silos=registry&limit=1", { headers: { "x-api-key": savedKey } })
      .then((res) => {
        if (!alive) return;
        if (res.ok) { setKey(savedKey); setConnected(true); }
        else if (res.status === 401 || res.status === 403) saveKey(null);
      })
      .catch(() => { /* offline: stay disconnected, the saved key is kept */ })
      .finally(() => { if (alive) setChecking(false); });
    return () => { alive = false; };
  }, [savedKey, connected, key]);
  async function loadPreview() {
    setPreview({ body: "", busy: true, err: "" }); setError("");
    try {
      const feed = JSON.parse(await fetchFile(`/api/public/v2/export/data.json?${params}`, key)) as { items?: { _canton?: ExportRecord }[] };
      setRecords((feed.items ?? []).map(i => i._canton).filter((r): r is ExportRecord => Boolean(r)));
      setPreview({ body: "", busy: false, err: "" });
    } catch (e) { setPreview({ body: "", busy: false, err: e instanceof Error ? e.message : "Preview unavailable." }); }
  }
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
  async function buildBody(pathname: string, credential: string, fmt: string) {
    const body = await fetchFile(pathname, credential);
    if (fmt === "csv") {
      const feed = JSON.parse(body) as { items?: { tags?: string[] }[] };
      const rows = (feed.items ?? []).flatMap(it => rowsFromFeed(it.tags?.[0] ?? "", { items: [it] }));
      return toCsv(rows, EXPORT_DISCLOSURE);
    }
    if (fmt === "json") { try { return JSON.stringify(JSON.parse(body), null, 2); } catch { return body; } }
    return body;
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
    try {
      setResult({ body: await buildBody(path, key, format), format });
    }
    catch (e) { setError(e instanceof Error ? e.message : "Unable to generate export."); }
    finally { setBusy(false); }
  }
  function download() {
    if (!result) return;
    const blob = new Blob([result.body], { type: result.format === "rss" ? "application/rss+xml" : result.format === "csv" ? "text/csv;charset=utf-8" : result.format === "md" ? "text/markdown" : "application/feed+json" });
    const url = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = url; a.download = `canton-signals.${result.format}`; a.click(); URL.revokeObjectURL(url);
  }
  const reset = () => setResult(null);
  const FORMATS = [["json", FileJson, "JSON Feed", "Structured, machine-readable"], ["md", FileText, "Markdown", "Readable reports"], ["csv", Sheet, "CSV", "Spreadsheets & Excel"], ["rss", Rss, "RSS", "For feed readers"]] as const;
  return <Wrap><div className="api-docs-content dx">
    <section className="site-page-head">
      <div className="site-eyebrow">Canton Open Intelligence API · v2 · Data Exports</div>
      <h1 className="site-h1 text-left"><span className="page-heading-primary">Canton Signals.</span><br /><span className="page-heading-secondary">Our Data. Your Edge.</span></h1>
      <p className="dx-lede">Pick datasets, choose a format, preview it live and download. Every file carries source attribution and disclosures.</p>
      <ApiGuide exportPath={path} />
    </section>
    <section className="site-sec !pt-2">
      <div className="dx-grid">
        <div className="dx-steps">
          <div className="dx-panel">
            <div className="dx-panel-head"><span className="dx-num">1</span><div><h2>Connect your API key</h2><p>Free key, unlimited export requests for now. No key yet? Generate one below.</p></div>{connected && <Button variant="ghost" size="sm" onClick={() => { setConnected(false); setKey(""); saveKey(null); setResult(null); }}><LogOut />Disconnect</Button>}</div>
            {connected ? <p className="dx-ok"><KeyRound size={16} /> Connected · Unlimited export requests</p> : <form onSubmit={connect} className="dx-row">
              <Input type="password" aria-label="API key" placeholder="csk_…" value={key} onChange={e => { setKey(e.target.value); setError(""); }} autoComplete="off" className="flex-1 min-w-48" />
              <Button type="submit" className="dx-btn-primary" disabled={busy}>{busy ? <LoaderCircle className="animate-spin" /> : <KeyRound />}Connect key</Button>
            </form>}
            {!connected && <IssueKey onKey={(k) => setKey(k)} />}
          </div>
          <div className="dx-panel">
            <div className="dx-panel-head"><span className="dx-num">2</span><div><h2>File format</h2><p>Same data, four shapes.</p></div></div>
            <div className="dx-formats" role="group" aria-label="File format">{FORMATS.map(([id, Icon, name, hint]) => <button type="button" key={id} aria-pressed={format === id} className={`dx-format ${format === id ? "dx-card-on" : ""}`} onClick={() => { setFormat(id); reset(); }}>{format === id && <span className="dx-tick" aria-hidden="true"><Check size={12} /></span>}<Icon size={20} /><span className="dx-card-t">{name} <span className="dx-ext">.{id}</span></span><span className="dx-card-d">{hint}</span></button>)}</div>
            <p className="dx-note"><Rss size={14} className="inline -mt-0.5 mr-1" />Public RSS feed: <a href="/rss" className="underline">canton.w3ai.io/rss</a></p>
          </div>
          <div className="dx-panel">
            <div className="dx-panel-head"><span className="dx-num">3</span><div><h2>Choose datasets</h2><p>{selection.length} of {SILOS.length} selected</p></div><Button variant="outline" size="sm" className="dx-btn-quiet" onClick={() => { setSelection(selection.length === SILOS.length ? [] : SILOS.map(([id]) => id)); setPage(1); reset(); }}>{selection.length === SILOS.length ? "Clear all" : "Select all"}</Button></div>
            <div className="dx-cards">
              {SILOS.map(([id, label, desc]) => <label key={id} className={`dx-card ${selection.includes(id) ? "dx-card-on" : ""}`}>
                <input type="checkbox" className="dx-check size-4 shrink-0 mt-0.5" checked={selection.includes(id)} onChange={e => { setSelection(e.target.checked ? [...selection, id] : selection.filter(x => x !== id)); setPage(1); reset(); }} />
                <span><span className="dx-card-t">{label}</span><span className="dx-card-d">{desc}</span></span>
              </label>)}
            </div>
          </div>
          <div className="dx-panel">
            <div className="dx-panel-head"><span className="dx-num">4</span><div><h2>Live preview</h2><p>{connected ? "Load your selection to browse, search and page through the records before downloading." : "Connect a key in step 1 to preview your data."}</p></div>{records && <Button variant="outline" size="sm" className="dx-btn-quiet" disabled={preview.busy} onClick={loadPreview}>Refresh</Button>}</div>
            {preview.err && <div role="alert" className="dx-err">{preview.err} <Button variant="outline" size="sm" className="dx-btn-quiet ml-2" onClick={loadPreview}>Try again</Button></div>}
            {records ? <PreviewBrowser key={silosKey + format} records={records} format={format} /> : connected && <div className="pb-empty">
              <p className="dx-note !m-0">{selection.length ? `${selection.length} dataset${selection.length === 1 ? "" : "s"} selected · up to ${limit} records each` : "Choose at least one dataset."}</p>
              <Button className="dx-btn-primary" disabled={!selection.length || preview.busy} onClick={loadPreview}>{preview.busy ? <LoaderCircle className="animate-spin" /> : <Database />}{preview.busy ? "Loading preview…" : "Preview data"}</Button>
            </div>}
          </div>
        </div>
        <aside className="dx-side">
          <div className="dx-panel dx-keycard" data-no-count>
            <ApiKeyPanel version="v2" onTryEndpoints={() => document.getElementById("dx-request")?.scrollIntoView({ behavior: "smooth", block: "start" })} />
          </div>
          <div className="dx-panel">
            <div className="site-eyebrow !mb-3">Your export</div>
            <dl className="dx-sum">
              <div><dt>Key</dt><dd>{checking ? "Checking…" : connected ? "Connected" : "Not connected"}</dd></div>
              <div><dt>Datasets</dt><dd>{selection.length ? selection.length : "None"}</dd></div>
              <div><dt>Format</dt><dd>.{format}</dd></div>
              <div><dt>Records</dt><dd>{limit} / dataset</dd></div>
            </dl>
            <Button size="lg" className="dx-btn-primary w-full mt-4" disabled={!connected || busy || !selection.length} onClick={generate}>{busy ? <LoaderCircle className="animate-spin" /> : <Database />} {busy ? "Generating…" : "Generate export"}</Button>
            {!connected && <p className="dx-note">Connect a key in step 1 to generate.</p>}
            {error && <p role="alert" className="text-destructive text-sm mt-3">{error}</p>}
          </div>
          <div className="dx-panel" id="dx-request">
            <div className="site-eyebrow !mb-3">API request</div>
            <p className="dx-req"><span>GET</span><code title={path}>{path.replace("/api/public/v2", "")}</code></p>
            <p className="dx-note">Run this request from code. Each language opens the documentation with setup, paging, sync and error handling.</p>
            <div className="dx-langs">{LANGS.map(([id, label]) => <button type="button" key={id} onClick={() => openApiDocs({ tab: "code", lang: id })}>{label}<ChevronRight size={14} aria-hidden="true" /></button>)}</div>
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
      <p className="dx-note">Your new key (shown only once — copy and save it). It is saved in this browser and connected.</p>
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
