import { useState, type ReactNode } from "react";
import { KeyRound, Play, Copy, Eye, EyeOff, LogOut, X } from "lucide-react";
import { isValidKey, maskKey, saveKey, useSavedKey } from "./api-key-store";

type Param = { name: string; label: string; placeholder?: string; options?: string[]; def?: string };
type Ep = { id: string; title: string; path: string; params: Param[]; open?: boolean };

const EPS: Ep[] = [
  { id: "list", title: "List projects", path: "/v1/projects", params: [
    { name: "q", label: "Search name", placeholder: "e.g. digital" },
    { name: "category", label: "Category", placeholder: "e.g. Infrastructure" },
    { name: "limit", label: "Per page", def: "10" }, { name: "page", label: "Page", def: "1" } ] },
  { id: "one", title: "Project profile", path: "/v1/projects/{project_id}", params: [{ name: "project_id", label: "Project ID", def: "digital-asset" }] },
  { id: "src", title: "Project sources", path: "/v1/projects/{project_id}/sources", params: [{ name: "project_id", label: "Project ID", def: "digital-asset" }] },
  { id: "repo", title: "Project repositories", path: "/v1/projects/{project_id}/repos", params: [{ name: "project_id", label: "Project ID", def: "digital-asset" }] },
  { id: "act", title: "Project activity", path: "/v1/projects/{project_id}/activity", params: [
    { name: "project_id", label: "Project ID", def: "digital-asset" }, { name: "period", label: "Period", options: ["7d", "30d", "90d", "365d"], def: "30d" } ] },
  { id: "chg", title: "Recent changes", path: "/v1/changes", params: [{ name: "since", label: "Since (ISO time)", placeholder: "2026-11-01T00:00:00Z" }, { name: "limit", label: "Limit", def: "10" }] },
  { id: "meta", title: "Dataset metadata", path: "/v1/datasets/metadata", params: [] },
  { id: "health", title: "Service health", path: "/v1/health", params: [], open: true },
];

type Result = { status: number; ms: number; remaining?: string | null; body: unknown; url: string };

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
  const cols = Object.keys(rows[0]!).filter((k) => rows.some((r) => r[k] == null || typeof r[k] !== "object" || (Array.isArray(r[k]) && (r[k] as unknown[]).every((x) => typeof x !== "object")))).slice(0, 6);
  return (
    <div className="pg-tablewrap"><table className="pg-table">
      <thead><tr>{cols.map((c) => <th key={c}>{label(c)}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i}>{cols.map((c) => <td key={c}>{fmt(r[c])}</td>)}</tr>)}</tbody>
    </table></div>
  );
}

/** REST endpoint list where each card can be run in place; the reply opens as an accordion inside the card. */
export function EndpointList({ docs }: { docs: [string, string, string][] }) {
  const [openId, setOpenId] = useState<string | null>(null);
  return (
    <div className="site-list">
      {EPS.map((ep, i) => {
        const d = docs[i] ?? ["GET", ep.path, ""];
        const open = openId === ep.id;
        return (
          <div className={`site-endpoint${open ? " pg-open" : ""}`} key={ep.id}>
            <div>
              <span className={`site-method ${d[0].toLowerCase()}`}>{d[0]}</span>
              <code className="site-inline">{d[1]}</code>
              <button className="pg-try" aria-expanded={open} onClick={() => setOpenId(open ? null : ep.id)}>
                {open ? <><X size={13} /> Close</> : <><Play size={13} /> Try it</>}
              </button>
            </div>
            <p>{d[2]}</p>
            {open && <EndpointRunner ep={ep} />}
          </div>
        );
      })}
    </div>
  );
}

function EndpointRunner({ ep }: { ep: Ep }) {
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
      const body = await r.json().catch(() => ({ error: { message: "Response was not JSON." } }));
      setRes({ status: r.status, ms: Math.round(performance.now() - t), remaining: r.headers.get("x-ratelimit-remaining-minute"), body, url });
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
                <select value={vals[p.name] ?? p.def} onChange={(e) => setVals({ ...vals, [p.name]: e.target.value })}>{p.options.map((o) => <option key={o}>{o}</option>)}</select>
              ) : (
                <input value={vals[p.name] ?? p.def ?? ""} placeholder={p.placeholder} onChange={(e) => setVals({ ...vals, [p.name]: e.target.value })} />
              )}
            </label>
          ))}
        </div>
      )}
      {needsKey ? (
        <p className="pg-note">This endpoint needs a free key. <a className="site-inline" href="#get-key">Get one in seconds</a> and it's saved in this browser, so you can run it right here.</p>
      ) : (
        <button className="site-btn primary pg-run" onClick={run} aria-busy={busy}>
          <Play size={15} /> {busy ? "Running…" : "Run request"}
        </button>
      )}
      {res && (
        <div className="pg-out" aria-live="polite">
          <div className="pg-status">
            <b className={res.status >= 200 && res.status < 300 ? "ok" : "bad"}>{res.status || "Error"}</b>
            <span>{res.ms} ms</span>
            {res.remaining && <span>{res.remaining} requests left this minute</span>}
            <button className="pg-toggle" onClick={() => setRaw(!raw)}>{raw ? "Formatted view" : "Raw JSON"}</button>
          </div>
          {raw ? <pre className="pg-raw">{JSON.stringify(res.body, null, 2)}</pre>
            : err ? <p className="pg-err">{err}</p>
            : <div className="pg-report">{fmt(res.body)}</div>}
        </div>
      )}
    </div>
  );
}

/** Corner profile button: shows, copies, adds or forgets the key saved in this browser. */
export function ApiKeyProfile() {
  const key = useSavedKey();
  const [open, setOpen] = useState(false);
  const [show, setShow] = useState(false);
  const [draft, setDraft] = useState("");
  const [msg, setMsg] = useState("");
  return (
    <div className="pg-prof" data-no-count>
      {open && (
        <div className="pg-pop" role="dialog" aria-label="Your API key">
          <div className="pg-pop-head"><b>Your API key</b><button aria-label="Close" onClick={() => setOpen(false)}><X size={16} /></button></div>
          {key ? (
            <>
              <code className="pg-key">{show ? key : maskKey(key)}</code>
              <div className="pg-pop-acts">
                <button onClick={() => setShow(!show)}>{show ? <EyeOff size={14} /> : <Eye size={14} />}{show ? "Hide" : "Reveal"}</button>
                <button onClick={() => { navigator.clipboard?.writeText(key); setMsg("Copied."); }}><Copy size={14} />Copy</button>
                <button onClick={() => { document.getElementById("rest-api")?.scrollIntoView({ behavior: "smooth" }); setOpen(false); }}><Play size={14} />Try endpoints</button>
                <button onClick={() => { saveKey(null); setShow(false); setMsg("Key removed from this browser."); }}><LogOut size={14} />Forget</button>
              </div>
              <p className="pg-mute">Saved in this browser only. It is never shown to anyone else.</p>
            </>
          ) : (
            <form onSubmit={(e) => { e.preventDefault(); if (isValidKey(draft)) { saveKey(draft.trim()); setDraft(""); setMsg("Key saved."); } else setMsg("That doesn't look like a Canton Signals key (csk_…)."); }}>
              <p className="pg-mute">Paste a key you already have, or get a new one on this page.</p>
              <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="csk_…" aria-label="API key" />
              <button className="site-btn primary" type="submit">Save key</button>
            </form>
          )}
          {msg && <p className="pg-mute" role="status">{msg}</p>}
        </div>
      )}
      <button className={`pg-prof-btn${key ? " has" : ""}`} title="Your API key" aria-label="Your API key" aria-expanded={open} onClick={() => { setOpen(!open); setMsg(""); }}>
        <KeyRound size={20} />
      </button>
    </div>
  );
}
