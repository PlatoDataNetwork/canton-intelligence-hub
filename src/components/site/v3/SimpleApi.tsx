import { useEffect, useRef, useState, type FormEvent } from "react";
import { Check, ChevronDown, Copy, Download, Play } from "lucide-react";
import { SILOS } from "@/lib/public-api/export";
import { EXPORT_DISCLOSURE } from "@/lib/public-api/export-disclosure";
import { isValidKey, saveKey, useSavedKey } from "@/components/site/api-key-store";
import { downloadText } from "./download";
import { rowsFromFeed, toCsv, toJson, toMarkdown, type V3Row } from "./convert";

type Status = "idle" | "running" | "done" | "error";

/** API v3: a five-step guided flow on top of the keyed v2 key and export endpoints. */
export function SimpleApi() {
  const saved = useSavedKey();
  const [issued, setIssued] = useState<string | null>(null);
  const [keyErr, setKeyErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [pasted, setPasted] = useState("");
  const [picked, setPicked] = useState<string[]>(["signals", "registry"]);
  const [open, setOpen] = useState(false);
  const [limit, setLimit] = useState(25);
  const [rows, setRows] = useState<V3Row[]>([]);
  const [status, setStatus] = useState<Status>("idle");
  const [progress, setProgress] = useState<Record<string, "wait" | "load" | "ok" | "err">>({});
  const [runErr, setRunErr] = useState("");
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => { if (saved && !pasted) setPasted(saved); }, [saved]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const close = (e: MouseEvent) => { if (menuRef.current && !menuRef.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  async function getKey(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true); setKeyErr("");
    try {
      const res = await fetch("/api/public/v2/keys", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: f.get("email"), label: "Simple API", website: f.get("website") || "" }) });
      const j = await res.json();
      if (!res.ok || typeof j?.api_key !== "string" || !isValidKey(j.api_key)) setKeyErr(j?.error?.message ?? "Could not create a key.");
      else { saveKey(j.api_key); setIssued(j.api_key); setCopied(false); }
    } catch { setKeyErr("Network error — try again."); }
    setBusy(false);
  }

  const keyOk = isValidKey(pasted);
  async function run() {
    if (!keyOk || !picked.length) return;
    setRows([]); setRunErr(""); setStatus("running");
    setProgress(Object.fromEntries(picked.map((p) => [p, "wait"])));
    let failed = 0;
    for (const silo of picked) {
      setProgress((p) => ({ ...p, [silo]: "load" }));
      try {
        const res = await fetch(`/api/public/v2/export/data.json?silos=${silo}&limit=${limit}`, { headers: { "x-api-key": pasted.trim() } });
        const j = await res.json().catch(() => null);
        if (!res.ok || !j) throw new Error(`${label(silo)}: ${j?.error?.message ?? `the server did not return data (${res.status}). Try again or pick fewer records.`}`);
        const next = rowsFromFeed(silo, j);
        // Reveal rows a few at a time so the table fills in as data arrives.
        for (let i = 0; i < next.length; i += 5) {
          setRows((r) => [...r, ...next.slice(i, i + 5)]);
          await new Promise((ok) => setTimeout(ok, 60));
        }
        setProgress((p) => ({ ...p, [silo]: "ok" }));
      } catch (e) {
        failed++;
        setRunErr(e instanceof Error ? e.message : "Request failed.");
        setProgress((p) => ({ ...p, [silo]: "err" }));
      }
    }
    setStatus(failed === picked.length ? "error" : "done");
  }

  const stamp = new Date().toISOString().slice(0, 10);
  const label = (id: string) => SILOS.find(([s]) => s === id)?.[1] ?? id;

  return (
    <section className="site-sec v3" id="simple-api" style={{ paddingTop: 20 }}>
      <div className="site-eyebrow">API v3 · Simple</div>
      <h2 className="site-h2">Five steps from zero to data.</h2>
      <p className="site-p">No code needed. Get a free key, paste it, pick your datasets and press Run — the results fill in below, ready to download.</p>

      <ol className="v3-steps">
        <li className="v3-step">
          <span className="v3-n">1</span>
          <div className="v3-body">
            <h3>Get a free API key</h3>
            <form className="v3-row" onSubmit={getKey}>
              <input className="v3-input" name="email" type="email" required placeholder="you@company.com" aria-label="Email" />
              <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: "absolute", left: -9999 }} />
              <button className="site-btn primary" disabled={busy}>{busy ? "Creating…" : "Get API key"}</button>
            </form>
            {keyErr && <p className="v3-err">{keyErr}</p>}
          </div>
        </li>
        <li className="v3-step">
          <span className="v3-n">2</span>
          <div className="v3-body">
            <h3>Copy &amp; save the key</h3>
            {issued ? (
              <div className="v3-row">
                <code className="v3-key">{issued}</code>
                <button type="button" className="site-btn ghost" onClick={() => { navigator.clipboard?.writeText(issued); setCopied(true); setPasted(issued); }}>
                  {copied ? <><Check size={14} /> Copied</> : <><Copy size={14} /> Copy</>}
                </button>
              </div>
            ) : <p className="v3-hint">Your key appears here once. Store it somewhere safe — we only keep a hash.</p>}
          </div>
        </li>
        <li className="v3-step">
          <span className="v3-n">3</span>
          <div className="v3-body">
            <h3>Paste the key</h3>
            <input className="v3-input v3-wide" value={pasted} onChange={(e) => setPasted(e.target.value)} placeholder="csk_…" aria-label="API key" spellCheck={false} />
            {pasted && !keyOk && <p className="v3-err">That doesn’t look like a Canton Signals key (starts with csk_).</p>}
          </div>
        </li>
        <li className="v3-step">
          <span className="v3-n">4</span>
          <div className="v3-body">
            <h3>Pick datasets &amp; run</h3>
            <div className="v3-row">
              <div className="v3-dd" ref={menuRef}>
                <button type="button" className="v3-dd-btn" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
                  {picked.length ? `${picked.length} dataset${picked.length > 1 ? "s" : ""}: ${picked.map(label).join(", ")}` : "Choose datasets"}
                  <ChevronDown size={15} />
                </button>
                {open && (
                  <div className="v3-dd-menu" role="listbox" aria-multiselectable="true">
                    {SILOS.map(([id, name, desc]) => {
                      const on = picked.includes(id);
                      return (
                        <label key={id} className={`v3-dd-opt${on ? " on" : ""}`}>
                          <input type="checkbox" checked={on} onChange={() => setPicked((p) => on ? p.filter((x) => x !== id) : [...p, id])} />
                          <span><b>{name}</b><small>{desc}</small></span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
              <select className="v3-input v3-limit" value={limit} onChange={(e) => setLimit(Number(e.target.value))} aria-label="Records per dataset">
                {[10, 25, 50, 100].map((n) => <option key={n} value={n}>{n} per dataset</option>)}
              </select>
              <button type="button" className="site-btn primary" disabled={!keyOk || !picked.length || status === "running"} onClick={run}>
                <Play size={14} /> {status === "running" ? "Running…" : "Run"}
              </button>
            </div>
            {!keyOk && <p className="v3-hint">Paste a key in step 3 to enable Run.</p>}
          </div>
        </li>
        <li className="v3-step">
          <span className="v3-n">5</span>
          <div className="v3-body">
            <h3>Export in the format you want</h3>
            <div className="v3-row">
              <button type="button" className="site-btn ghost" disabled={!rows.length} onClick={() => downloadText(toJson(rows, EXPORT_DISCLOSURE), `canton-signals-${stamp}.json`, "application/json")}><Download size={14} /> JSON</button>
              <button type="button" className="site-btn ghost" disabled={!rows.length} onClick={() => downloadText(toMarkdown(rows, EXPORT_DISCLOSURE), `canton-signals-${stamp}.md`, "text/markdown")}><Download size={14} /> .md</button>
              <button type="button" className="site-btn ghost" disabled={!rows.length} onClick={() => downloadText(toCsv(rows), `canton-signals-${stamp}.csv`, "text/csv")}><Download size={14} /> CSV</button>
            </div>
          </div>
        </li>
      </ol>

      <div className="v3-results" aria-live="polite">
        <div className="v3-results-head">
          <strong>Results</strong>
          <span>{rows.length} record{rows.length === 1 ? "" : "s"}</span>
          <div className="v3-chips">
            {Object.entries(progress).map(([s, st]) => <span key={s} className={`v3-chip ${st}`}>{label(s)}{st === "load" ? " …" : st === "ok" ? " ✓" : st === "err" ? " ✕" : ""}</span>)}
          </div>
        </div>
        {runErr && <p className="v3-err">{runErr}</p>}
        {rows.length ? (
          <div className="v3-table-wrap">
            <table className="v3-table">
              <thead><tr><th>Dataset</th><th>Title</th><th>Published</th><th>Summary</th></tr></thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={`${r.id}-${i}`} className="v3-in">
                    <td>{label(r.dataset)}</td>
                    <td>{r.url ? <a href={r.url} target="_blank" rel="noreferrer">{r.title || r.id}</a> : r.title || r.id}</td>
                    <td>{r.published ? r.published.slice(0, 10) : "—"}</td>
                    <td>{r.summary.slice(0, 160)}{r.summary.length > 160 ? "…" : ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="v3-hint v3-empty">{status === "running" ? "Fetching your data…" : "Run a request and your data appears here."}</p>}
      </div>
    </section>
  );
}
