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
  return <Wrap><div className="api-docs-content">
    <section className="site-page-head">
      <div className="site-eyebrow">Canton Open Intelligence API · v2 · Data Exports</div>
      <h1 className="site-h1 text-left">Canton Signals.<br /><em>Your data, your format.</em></h1>
      <div className="flex flex-wrap items-center gap-4 mt-6 text-muted-foreground">
        <span className="flex items-center gap-2"><Database size={17} /> Public network data</span>
        <span>Unlimited requests for now</span>
        <Button variant="link" asChild><Link to={app ? "/api" : "/api-docs"}>API documentation</Link></Button>
      </div>
    </section>
    <section className="site-sec !pt-5">
      <div className="border-y border-border py-6 mb-10">
        <div className="flex items-center justify-between gap-3 mb-4"><h2 className="site-h2 !text-2xl !m-0 flex items-center gap-3"><KeyRound size={22} /> API key access</h2>{connected && <Button variant="ghost" onClick={() => { setConnected(false); setKey(""); saveKey(null); setResult(null); }}><LogOut />Disconnect</Button>}</div>
        {connected ? <p className="text-primary">Connected · Unlimited export requests</p> : <form onSubmit={connect} className="flex flex-wrap items-center gap-3 max-w-3xl">
          <div className="flex-1 min-w-48"><Input type="password" aria-label="API key" placeholder="csk_…" value={key} onChange={e => setKey(e.target.value)} autoComplete="off" /></div>
          <Button type="submit" className="dx-btn-primary" disabled={busy}>{busy ? <LoaderCircle className="animate-spin" /> : <KeyRound />}Connect key</Button>
          <Button variant="link" asChild><Link to={app ? "/api" : "/api-docs"} hash="get-key">Get a free key</Link></Button>
        </form>}
      </div>
      <div className="flex flex-wrap justify-between items-center gap-4 mb-6"><div><div className="site-eyebrow">01 · Datasets</div><h2 className="site-h2 !m-0">Choose your data.</h2></div><Button variant="outline" className="dx-btn-quiet" onClick={() => { setSelection(selection.length === SILOS.length ? [] : SILOS.map(([id]) => id)); setPage(1); setResult(null); }}>{selection.length === SILOS.length ? "Clear selection" : "Select all"}</Button></div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {SILOS.map(([id, label, desc]) => <label key={id} className={`flex gap-3 p-4 border rounded-md cursor-pointer ${selection.includes(id) ? "dx-card-on" : "border-border"}`}>
          <input type="checkbox" className="mt-1 dx-check size-4 shrink-0" checked={selection.includes(id)} onChange={e => { setSelection(e.target.checked ? [...selection, id] : selection.filter(x => x !== id)); setPage(1); setResult(null); }} />
          <span><span className="block font-medium text-foreground">{label}</span><span className="block text-sm text-muted-foreground mt-1">{desc}</span></span>
        </label>)}
      </div>
      <div className="border-y border-border py-8 mt-9">
        <div className="site-eyebrow">02 · File format</div>
        <div className="flex flex-wrap gap-2 mb-6" role="group" aria-label="File format">{([ ["json", FileJson, "JSON Feed"], ["rss", Rss, "RSS"], ["md", FileText, "Markdown"] ] as const).map(([id, Icon, name]) => <Button key={id} variant={format === id ? "default" : "outline"} className={format === id ? "dx-btn-primary" : "dx-btn-quiet"} aria-pressed={format === id} onClick={() => { setFormat(id); setResult(null); }}><Icon />{name} <span className="opacity-70">.{id}</span></Button>)}</div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <label className="text-sm">Search<Input type="search" placeholder="Company or topic" value={query} onChange={e => { setQuery(e.target.value); setPage(1); setResult(null); }} maxLength={200} /></label>
          <label className="text-sm">Published since (UTC)<Input type="date" value={since} onChange={e => { setSince(e.target.value); setPage(1); setResult(null); }} /></label>
          <label className="text-sm">Records per dataset<Input aria-label="Records per dataset" type="number" min={1} max={100} value={limit} onChange={e => { setLimit(Math.min(100, Math.max(1, Number(e.target.value) || 1))); setResult(null); }} /></label>
          <div className="text-sm">Page<div className="flex gap-2 items-center h-10"><Button variant="outline" size="icon" className="dx-btn-quiet" aria-label="Previous page" disabled={page === 1} onClick={() => { setPage(page - 1); setResult(null); }}><ChevronLeft /></Button><span className="min-w-8 text-center">{page}</span><Button variant="outline" size="icon" className="dx-btn-quiet" aria-label="Next page" onClick={() => { setPage(page + 1); setResult(null); }}><ChevronRight /></Button></div></div>
        </div>
        <p className="text-sm text-muted-foreground mt-4">Publication-date filters exclude undated records. Snapshots keep their original observation dates. Each file includes source attribution and disclosures. If the live Signal archive is empty, archived summaries are identified as summary-only, not full articles.</p>
      </div>
      {error && <p role="alert" className="text-destructive mt-5">{error}</p>}
      <div className="flex flex-wrap items-center gap-3 mt-6"><Button size="lg" className="dx-btn-primary" disabled={!connected || busy || !selection.length} onClick={generate}>{busy ? <LoaderCircle className="animate-spin" /> : <Database />} {busy ? "Generating…" : "Generate export"}</Button><span className="text-sm text-muted-foreground">{selection.length} datasets · .{format}</span></div>
      {result && <div className="mt-8"><div className="flex justify-between flex-wrap gap-3 mb-3"><h3 className="text-lg font-medium">canton-signals.{result.format}</h3><div className="flex gap-2"><Button variant="outline" className="dx-btn-quiet" onClick={async () => { try { await navigator.clipboard.writeText(result.body); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { setError("Clipboard unavailable. Download the file instead."); } }}><Copy />{copied ? "Copied" : "Copy"}</Button><Button className="dx-btn-primary" onClick={download}><Download />Download</Button></div></div><pre className="border border-border bg-muted text-foreground p-4 rounded-md overflow-auto max-h-96 text-xs whitespace-pre-wrap break-words">{result.body.slice(0, 18000)}{result.body.length > 18000 ? "\n… preview shortened; the download includes the full file." : ""}</pre></div>}
      <div className="mt-12"><div className="site-eyebrow">API request</div><pre className="site-code overflow-x-auto whitespace-pre-wrap break-words">{`curl 'https://canton.w3ai.io${path}' \\\n  -H 'x-api-key: YOUR_CANTON_API_KEY' \\\n  -o canton-signals.${format}`}</pre><p className="text-sm text-muted-foreground mt-4">RSS readers must support an authentication header. API keys are never placed in subscription URLs. Pagination details are included in each file.</p></div>
    </section>
  </div></Wrap>;
}