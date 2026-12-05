import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import { KeyRound, Play, Copy, Eye, EyeOff, LogOut, X, Download, ChevronDown, Search, Check } from "lucide-react";
import { SILOS } from "@/lib/public-api/export";
import { isValidKey, maskKey, saveKey, useSavedKey } from "./api-key-store";

import { filterOptions, type ParamOption } from "./combobox-options";
import { Button } from "@/components/ui/button";
import { ApiKeyDialog } from "./ApiKeyDialog";

type Param = { name: string; label: string; placeholder?: string; options?: ParamOption[]; def?: string };
type Ep = { id: string; title: string; path: string; params: Param[]; open?: boolean };

const PROJECT_CATEGORIES: ParamOption[] = [
  { value: "", label: "All categories" },
  "AI & Agents", "Analytics", "Blockchain Explorers", "Bridge", "Bridges & Oracles",
  "Compliance", "Custody", "DEX", "Data & Analytics", "DeFi", "Developer Tools",
  "Exchange", "Exchanges (CEX)", "Financial Institution", "Forensics & Security",
  "Identity & KYC", "Infrastructure", "Interoperability", "Investor",
  "NFT & Marketplace", "NaaS (Node-as-a-Service)", "Node Operations", "Other",
  "Payments", "RWA", "Research & Indices", "Security", "Services", "Social",
  "Stablecoin", "Tokenized Assets", "Tools", "Trading", "Trading & Exchanges", "Wallet",
];

const EXPORT_SILO_OPTIONS: ParamOption[] = [
  { value: "signals,registry", label: "Signals + Project Registry" },
  ...SILOS.map(([id, label]) => ({ value: id, label: `${label} (${id})` })),
];

function endpointsFor(version: "v1" | "v2"): Ep[] {
  const p = `/${version}`;
  const base: Ep[] = [
    { id: "list", title: "List projects", path: `${p}/projects`, params: [
      { name: "q", label: "Search name", placeholder: "e.g. digital" },
      { name: "category", label: "Category", options: PROJECT_CATEGORIES, def: "" },
      { name: "limit", label: "Per page", def: "10" }, { name: "page", label: "Page", def: "1" } ] },
    { id: "one", title: "Project profile", path: `${p}/projects/{project_id}`, params: [{ name: "project_id", label: "Project ID", def: "digital-asset" }] },
    { id: "src", title: "Project sources", path: `${p}/projects/{project_id}/sources`, params: [{ name: "project_id", label: "Project ID", def: "digital-asset" }] },
    { id: "repo", title: "Project repositories", path: `${p}/projects/{project_id}/repos`, params: [{ name: "project_id", label: "Project ID", def: "digital-asset" }] },
    { id: "act", title: "Project activity", path: `${p}/projects/{project_id}/activity`, params: [
      { name: "project_id", label: "Project ID", def: "digital-asset" }, { name: "period", label: "Period", options: ["7d", "30d", "90d", "365d"], def: "30d" } ] },
    { id: "chg", title: "Recent changes", path: `${p}/changes`, params: [{ name: "since", label: "Since (ISO time)", placeholder: "2026-11-01T00:00:00Z" }, { name: "limit", label: "Limit", def: "10" }] },
    { id: "meta", title: "Dataset metadata", path: `${p}/datasets/metadata`, params: [] },
    { id: "health", title: "Service health", path: `${p}/health`, params: [], open: true },
  ];
  if (version === "v2") {
    base.push({
      id: "export",
      title: "Data exports (JSON / RSS / Markdown)",
      path: "/v2/export/data.{format}",
      params: [
        { name: "format", label: "Format", options: ["json", "rss", "md"], def: "json" },
        { name: "silos", label: "Dataset", options: EXPORT_SILO_OPTIONS, def: "signals,registry" },
        { name: "q", label: "Search", placeholder: "Company or topic" },
        { name: "limit", label: "Per dataset", def: "5" },
        { name: "page", label: "Page", def: "1" },
      ],
    });
    const signalParams: Param[] = [
      { name: "q", label: "Search titles", placeholder: "Company or topic" },
      { name: "since", label: "Published since (ISO time)", placeholder: "2026-11-01T00:00:00Z" },
      { name: "page", label: "Page", def: "1" },
      { name: "limit", label: "Per page (max 100)", def: "25" },
    ];
    base.push(
      { id: "signals", title: "Latest Signals", path: "/v2/signals", params: signalParams },
      { id: "signal-download", title: "Download Signals", path: "/v2/signals/download/data.{format}", params: [
        { name: "format", label: "Format", options: ["json", "rss", "md"], def: "json" },
        ...signalParams,
      ] },
    );
  }
  return base;
}

type Result = { status: number; ms: number; remaining?: string | null; body: unknown; text?: string; url: string };

function buildUrl(ep: Ep, vals: Record<string, string>) {
  let path = ep.path;
  const qs = new URLSearchParams();
  for (const p of ep.params) {
    const v = (vals[p.name] ?? p.def ?? "").trim();
    if (path.includes(`{${p.name}}`)) path = path.replace(`{${p.name}}`, encodeURIComponent(v));
    else if (v) qs.set(p.name, v);
  }
  return `/api/public${path}${qs.size ? "?" + qs : ""}`;
}

function csvCell(v: unknown): string {
  if (v === null || v === undefined) return "";
  const s = typeof v === "object" ? JSON.stringify(v) : String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function rowsFromBody(body: unknown): Record<string, unknown>[] {
  if (Array.isArray(body)) return body.map((x) => (x && typeof x === "object" ? (x as Record<string, unknown>) : { value: x }));
  if (!body || typeof body !== "object") return [{ value: body }];
  const obj = body as Record<string, unknown>;
  for (const key of ["items", "data", "projects", "records", "changes", "sources", "repos", "repositories"]) {
    const list = obj[key];
    if (Array.isArray(list) && list.length > 0 && typeof list[0] === "object" && list[0] !== null) {
      return list as Record<string, unknown>[];
    }
  }
  return [obj];
}

function toCsv(body: unknown): string {
  const rows = rowsFromBody(body);
  const cols = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  return [cols.map(csvCell).join(","), ...rows.map((r) => cols.map((c) => csvCell(r[c])).join(","))].join("\r\n");
}

function downloadFile(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

const label = (k: string) => k.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
const isIso = (v: string) => /^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(v);
function fmt(v: unknown): ReactNode {
  if (v === null || v === undefined || v === "") return <span className="pg-mute">—</span>;
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (typeof v === "number") return v.toLocaleString("en-US");
  if (typeof v === "string") {
    if (/^https?:\/\//.test(v)) return <a href={v} target="_blank" rel="noopener noreferrer">{v.replace(/^https?:\/\/(www\.)?/, "").slice(0, 60)}</a>;
    if (isIso(v)) return new Date(v).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });
    return v;
  }
  if (Array.isArray(v)) {
    if (v.every((x) => typeof x !== "object" || x === null)) return v.length ? v.map(String).join(", ") : <span className="pg-mute">None</span>;
    return <Table rows={v as Record<string, unknown>[]} />;
  }
  return <Fields obj={v as Record<string, unknown>} />;
}
function Fields({ obj }: { obj: Record<string, unknown> }) {
  const block = (v: unknown) => Array.isArray(v) && v.some((x) => typeof x === "object" && x !== null);
  return <dl className="pg-fields">{Object.entries(obj).map(([k, v]) => <div key={k} className={block(v) ? "pg-block" : undefined}><dt>{label(k)}</dt><dd>{fmt(v)}</dd></div>)}</dl>;
}
function Table({ rows }: { rows: Record<string, unknown>[] }) {
  if (!rows.length) return <p className="pg-mute">No records.</p>;
  const cols = Object.keys(rows[0] ?? {}).filter((k) => rows.some((r) => r[k] == null || typeof r[k] !== "object" || (Array.isArray(r[k]) && (r[k] as unknown[]).every((x) => typeof x !== "object")))).slice(0, 6);
  return (
    <div className="pg-tablewrap"><table className="pg-table">
      <thead><tr>{cols.map((c) => <th key={c}>{label(c)}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i}>{cols.map((c) => <td key={c}>{fmt(r[c])}</td>)}</tr>)}</tbody>
    </table></div>
  );
}

/** Bold the part of an option name the reader typed. */
function Hit({ text, q }: { text: string; q: string }) {
  const t = q.trim();
  if (!t) return <>{text}</>;
  const i = text.toLowerCase().indexOf(t.toLowerCase());
  if (i < 0) return <>{text}</>;
  return <>{text.slice(0, i)}<mark className="pg-cb-hit">{text.slice(i, i + t.length)}</mark>{text.slice(i + t.length)}</>;
}

/**
 * Custom option picker that replaces the native <select>: the list opens as a panel
 * with its own search box, so a long list (35 categories) can be filtered by typing.
 * Search only appears when the list is long enough to need it.
 */
function Combobox({
  value,
  options,
  labelText,
  onChange,
}: {
  value: string;
  options: ParamOption[];
  labelText: string;
  onChange: (v: string) => void;
}) {
  const norm = useMemo(
    () => options.map((o) => (typeof o === "string" ? { value: o, label: o } : o)),
    [options],
  );
  const searchable = norm.length > 6;
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const wrap = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);

  const shown = useMemo(() => filterOptions(options, q), [options, q]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    if (searchable) search.current?.focus();
    else list.current?.focus();
  }, [open, searchable]);

  useEffect(() => { setActive(0); }, [q, open]);

  useEffect(() => {
    if (!open) return;
    list.current?.querySelector<HTMLElement>(`[data-i="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  const current = norm.find((o) => o.value === value);

  function pick(v: string) {
    onChange(v);
    setOpen(false);
    setQ("");
    trigger.current?.focus();
  }

  function onKey(e: ReactKeyboardEvent<HTMLDivElement>) {
    if (!open) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); setOpen(true); }
      return;
    }
    if (e.key === "Escape") { e.preventDefault(); setOpen(false); trigger.current?.focus(); }
    else if (e.key === "ArrowDown") { e.preventDefault(); setActive((i) => Math.min(i + 1, shown.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((i) => Math.max(i - 1, 0)); }
    else if (e.key === "Home") { e.preventDefault(); setActive(0); }
    else if (e.key === "End") { e.preventDefault(); setActive(Math.max(shown.length - 1, 0)); }
    else if (e.key === "Enter") { e.preventDefault(); const o = shown[active]; if (o) pick(o.value); }
    else if (e.key === "Tab") { setOpen(false); }
  }

  return (
    <div className="pg-cb" ref={wrap} onKeyDown={onKey}>
      <Button variant="ghost"
        ref={trigger}
        type="button"
        className="pg-cb-btn"
        aria-label={labelText}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => { setOpen(!open); setQ(""); }}
      >
        <span className="pg-cb-val">{current?.label ?? labelText}</span>
        <ChevronDown size={14} className="pg-cb-chev" aria-hidden="true" />
      </Button>
      {open && (
        <div className="pg-cb-pop">
          {searchable && (
            <div className="pg-cb-search">
              <Search size={13} aria-hidden="true" />
              <input
                ref={search}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={`Search ${labelText.toLowerCase()}`}
                aria-label={`Search ${labelText}`}
              />
              {q && (
                <Button variant="ghost" type="button" className="pg-cb-clear" aria-label="Clear search" onClick={() => { setQ(""); search.current?.focus(); }}>
                  <X size={12} />
                </Button>
              )}
            </div>
          )}
          <div className="pg-cb-list" ref={list} role="listbox" aria-label={labelText} tabIndex={-1}>
            {shown.length === 0 ? (
              <p className="pg-cb-none">Nothing matches “{q.trim()}”.</p>
            ) : (
              shown.map((o, i) => (
                <Button variant="ghost"
                  key={o.value || "__any"}
                  type="button"
                  role="option"
                  aria-selected={o.value === value}
                  data-i={i}
                  className={`pg-cb-opt${o.value === value ? " on" : ""}${i === active ? " act" : ""}`}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => pick(o.value)}
                >
                  <span className="pg-cb-opt-lbl"><Hit text={o.label} q={q} /></span>
                  {o.value === value && <Check size={13} aria-hidden="true" />}
                </Button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/** REST endpoint list where each card can be run in place; the reply opens as an accordion inside the card. */
export function EndpointList({ docs, version = "v1" }: { docs: [string, string, string][]; version?: "v1" | "v2" }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [keyPrompt, setKeyPrompt] = useState(false);
  const key = useSavedKey();
  const eps = endpointsFor(version);
  return (
    <div className="site-list">
      {eps.map((ep, i) => {
        const d = docs[i] ?? ["GET", ep.path, ""];
        const open = openId === ep.id;
        return (
          <div className={`site-endpoint${open ? " pg-open" : ""}`} key={ep.id}>
            <Button
              variant="ghost"
              className="pg-card-toggle"
              aria-label={`${open ? "Close" : "Try"} ${ep.title}`}
              aria-expanded={open}
              aria-controls={`pg-panel-${version}-${ep.id}`}
              onClick={() => { setOpenId(open ? null : ep.id); if (!open && !ep.open && !key) setKeyPrompt(true); }}
            >
            <span className="pg-card-heading">
              <span className={`site-method ${d[0].toLowerCase()}`}>{d[0]}</span>
              <code className="site-inline">{d[1]}</code>
              <span className="pg-try">
                {open ? <><X size={13} /> Close</> : <><Play size={13} /> Try it</>}
              </span>
            </span>
            <span className="pg-card-description">{d[2]}</span>
            </Button>
            <div id={`pg-panel-${version}-${ep.id}`} hidden={!open}>
              {open && <EndpointRunner ep={ep} onRequireKey={() => setKeyPrompt(true)} />}
            </div>
          </div>
        );
      })}
      <ApiKeyDialog open={keyPrompt} onOpenChange={setKeyPrompt} version={version} />
    </div>
  );
}

function EndpointRunner({ ep, onRequireKey }: { ep: Ep; onRequireKey: () => void }) {
  const key = useSavedKey();
  const [vals, setVals] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<Result | null>(null);
  const [raw, setRaw] = useState(false);
  const url = buildUrl(ep, vals);
  const needsKey = !key && !ep.open;

  async function run() {
    if (needsKey) return;
    setBusy(true);
    const t = performance.now();
    try {
      const r = await fetch(url, { headers: key ? { "x-api-key": key } : {} });
      const ct = r.headers.get("content-type") ?? "";
      if (ct.includes("json")) {
        const body = await r.json().catch(() => ({ error: { message: "Response was not JSON." } }));
        setRes({ status: r.status, ms: Math.round(performance.now() - t), remaining: r.headers.get("x-ratelimit-remaining-minute"), body, url });
      } else {
        const text = await r.text();
        setRes({ status: r.status, ms: Math.round(performance.now() - t), remaining: r.headers.get("x-ratelimit-remaining-minute"), body: null, text, url });
      }
    } catch {
      setRes({ status: 0, ms: 0, body: { error: { message: "Network error — try again." } }, url });
    } finally { setBusy(false); }
  }

  const body = res?.body as Record<string, unknown> | undefined;
  const err = body && typeof body["error"] === "object" ? (body["error"] as { message?: string }).message : null;

  return (
    <div className="pg-acc" data-no-count>
      <div className="pg-url"><code>{url}</code></div>
      {ep.params.length > 0 && (
        <div className="pg-params">
          {ep.params.map((p) => (
            <label key={p.name}>
              <span>{p.label}</span>
              {p.options ? (
                <Combobox
                  value={vals[p.name] ?? p.def ?? ""}
                  options={p.options}
                  labelText={p.label}
                  onChange={(v) => setVals({ ...vals, [p.name]: v })}
                />
              ) : (
                <input value={vals[p.name] ?? p.def ?? ""} placeholder={p.placeholder} onChange={(e) => setVals({ ...vals, [p.name]: e.target.value })} />
              )}
            </label>
          ))}
        </div>
      )}
      {needsKey ? (
        <Button variant="outline" className="mt-3" onClick={onRequireKey}><KeyRound size={15} />Use or generate an API key</Button>
      ) : (
        <Button variant="ghost" className="site-btn primary pg-run" onClick={run} disabled={busy} aria-busy={busy}>
          <Play size={15} /> {busy ? "Running…" : "Run request"}
        </Button>
      )}
      {res && (
        <div className="pg-out" aria-live="polite">
          <div className="pg-status">
            <b className={res.status >= 200 && res.status < 300 ? "ok" : "bad"}>{res.status || "Error"}</b>
            <span>{res.ms} ms</span>
            {res.remaining && <span>{res.remaining} requests left this minute</span>}
            <div className="pg-actions">
              {res.text === undefined ? (
                <>
                  <Button variant="ghost" className="pg-toggle" onClick={() => setRaw(!raw)}>{raw ? "Formatted view" : "Raw JSON"}</Button>
                  <Button variant="ghost" className="pg-toggle" onClick={() => downloadFile(JSON.stringify(res.body, null, 2), `canton-${ep.id}.json`, "application/json")}>
                    <Download size={12} aria-hidden="true" /> JSON
                  </Button>
                  <Button variant="ghost" className="pg-toggle" onClick={() => downloadFile(toCsv(res.body), `canton-${ep.id}.csv`, "text/csv;charset=utf-8")}>
                    <Download size={12} aria-hidden="true" /> CSV
                  </Button>
                </>
              ) : (
                <Button variant="ghost"
                  className="pg-toggle"
                  onClick={() => {
                    const ext = vals["format"] === "rss" ? "rss" : vals["format"] === "md" ? "md" : "txt";
                    downloadFile(res.text ?? "", `canton-${ep.id}.${ext}`, "text/plain;charset=utf-8");
                  }}
                >
                  <Download size={12} aria-hidden="true" /> Download
                </Button>
              )}
            </div>
          </div>
          {res.text !== undefined ? <pre className="pg-raw">{res.text.slice(0, 12000)}{res.text.length > 12000 ? "\n… output shortened" : ""}</pre>
            : raw ? <pre className="pg-raw">{JSON.stringify(res.body, null, 2)}</pre>
            : err ? <p className="pg-err">{err}</p>
            : <div className="pg-report">{fmt(res.body)}</div>}
        </div>
      )}
    </div>
  );
}

/** Corner profile button: shows, copies, adds or forgets the key saved in this browser. */
export function ApiKeyProfile({ version = "v2" }: { version?: "v1" | "v2" }) {
  const key = useSavedKey();
  const [open, setOpen] = useState(false);
  const [show, setShow] = useState(false);
  const [draft, setDraft] = useState("");
  const [msg, setMsg] = useState("");
  const [keyPrompt, setKeyPrompt] = useState(false);
  return (
    <div className="pg-prof" data-no-count>
      {open && (
        <div className="pg-pop" role="dialog" aria-label="Your API key">
          <div className="pg-pop-head"><b>Your API key</b><Button variant="ghost" aria-label="Close" onClick={() => setOpen(false)}><X size={16} /></Button></div>
          {key ? (
            <>
              <code className="pg-key">{show ? key : maskKey(key)}</code>
              <div className="pg-pop-acts">
                <Button variant="ghost" onClick={() => setShow(!show)}>{show ? <EyeOff size={14} /> : <Eye size={14} />}{show ? "Hide" : "Reveal"}</Button>
                <Button variant="ghost" onClick={() => { navigator.clipboard?.writeText(key); setMsg("Copied."); }}><Copy size={14} />Copy</Button>
                <Button variant="ghost" onClick={() => { document.getElementById("rest-api")?.scrollIntoView({ behavior: "smooth" }); setOpen(false); }}><Play size={14} />Try endpoints</Button>
                <Button variant="ghost" onClick={() => { saveKey(null); setShow(false); setMsg("Key removed from this browser."); }}><LogOut size={14} />Forget</Button>
              </div>
              <p className="pg-mute">Saved in this browser only. It is never shown to anyone else.</p>
            </>
          ) : (
            <form onSubmit={(e) => { e.preventDefault(); if (isValidKey(draft)) { saveKey(draft.trim()); setDraft(""); setMsg("Key saved."); } else setMsg("That doesn't look like a Canton Signals key (csk_…)."); }}>
              <p className="pg-mute">Paste a key you already have.</p>
              <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="csk_…" aria-label="API key" />
              <Button variant="ghost" className="site-btn primary" type="submit">Save key</Button>
              <Button variant="outline" type="button" onClick={() => { setOpen(false); setKeyPrompt(true); }}>Generate new key</Button>
            </form>
          )}
          {msg && <p className="pg-mute" role="status">{msg}</p>}
        </div>
      )}
      <Button variant="ghost" className={`pg-prof-btn${key ? " has" : ""}`} title="Your API key" aria-label="Your API key" aria-expanded={open} onClick={() => { setOpen(!open); setMsg(""); }}>
        <KeyRound size={20} />
      </Button>
      <ApiKeyDialog open={keyPrompt} onOpenChange={setKeyPrompt} version={version} />
    </div>
  );
}
