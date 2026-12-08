import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, ExternalLink, Search, LayoutGrid, Code2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { SILOS, formatExport, type ExportRecord, type Silo } from "@/lib/public-api/export";
import { rowsFromFeed, toCsv } from "./v3/convert";
import { ExportPreview } from "./ExportPreview";

/** Searchable, paginated viewer for previewed export records, with per-dataset cards or the file format. */
export const PAGE_SIZE = 12;
const label = (s: string) => SILOS.find(([id]) => id === s)?.[1] ?? s;
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const str = (v: unknown) => (typeof v === "string" || typeof v === "number" ? String(v) : "");

export function filterRecords(records: ExportRecord[], silo: string, q: string) {
  const needle = q.trim().toLowerCase();
  return records.filter((r) => (silo === "all" || r.silo === silo) && (!needle || `${r.title} ${r.content_markdown} ${r.url}`.toLowerCase().includes(needle)));
}

function fmtDate(d: string | null) {
  if (!d) return null;
  const t = Date.parse(d);
  return Number.isFinite(t) ? new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : null;
}

function plain(md: string, n = 220) {
  const t = md.replace(/```[\s\S]*?```/g, "").replace(/[#>*_`[\]]/g, "").replace(/\(https?:[^)]+\)/g, "").replace(/\s+/g, " ").trim();
  return t.length > n ? t.slice(0, t.lastIndexOf(" ", n)) + "…" : t;
}

function facts(r: ExportRecord): [string, string][] {
  const d = obj(r.data);
  const pick = (pairs: [string, unknown][]) => pairs.filter(([, v]) => str(v)).map(([k, v]) => [k, str(v)] as [string, string]).slice(0, 4);
  switch (r.silo as Silo) {
    case "signals": return pick([["Source", d["host"] ?? d["source"]], ["Type", d["source_type"]]]);
    case "registry": case "showcase": case "sources": return pick([["Focus", d["focus"] ?? d["category"]], ["Role", d["role"]], ["Website", d["website"]]]);
    case "github": return pick([["Repos", d["repo_count"] ?? d["repos"]], ["Stars", d["stars"]], ["Language", d["language"]]]);
    case "developers": return pick([["Commits", d["commits"]], ["Repos", d["repos"]], ["Projects", Array.isArray(d["projects"]) ? (d["projects"] as unknown[]).length : ""]]);
    case "validators": return pick([["Sponsor", d["sponsor"]], ["Party", str(d["id"]).slice(0, 28)]]);
    case "calendar": return pick([["Starts", d["start"] ?? d["startsAt"]], ["Location", d["location"]], ["Status", d["status"]]]);
    case "relationships": return pick([["Kind", d["kind"]], ["From", d["a"]], ["To", d["b"]]]);
    default: return pick([["Captured", r.snapshot_at]]);
  }
}

function RecordCard({ r }: { r: ExportRecord }) {
  const date = fmtDate(r.published_at) ?? fmtDate(r.snapshot_at);
  const f = facts(r);
  return <article className="pb-card">
    <header className="pb-card-top"><span className="pb-tag">{label(r.silo)}</span>{date && <time className="pb-date">{date}</time>}</header>
    <h3 className="pb-title">{r.title}</h3>
    {r.content_markdown && !r.content_markdown.startsWith("{") && <p className="pb-sum">{plain(r.content_markdown)}</p>}
    {f.length > 0 && <dl className="pb-facts">{f.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
    {r.url && <a className="pb-link" href={r.url} target="_blank" rel="noreferrer">Open <ExternalLink size={12} /></a>}
  </article>;
}

function asFile(format: string, records: ExportRecord[]) {
  if (format === "csv") return toCsv(records.flatMap((r) => rowsFromFeed(r.silo, { items: [{ id: `${r.silo}:${r.id}`, url: r.url, title: r.title, content_text: r.content_markdown, date_published: r.published_at, tags: [r.silo], _canton: r }] })));
  return formatExport(format as "md" | "json" | "rss", records, { preview: true, records: records.length }, "Full disclosures are included in the downloaded file.");
}

export function PreviewBrowser({ records, format }: { records: ExportRecord[]; format: string }) {
  const [q, setQ] = useState("");
  const [silo, setSilo] = useState("all");
  const [page, setPage] = useState(1);
  const [view, setView] = useState<"cards" | "file">("cards");
  const counts = useMemo(() => records.reduce<Record<string, number>>((a, r) => ((a[r.silo] = (a[r.silo] ?? 0) + 1), a), {}), [records]);
  const hits = useMemo(() => filterRecords(records, silo, q), [records, silo, q]);
  const pages = Math.max(1, Math.ceil(hits.length / PAGE_SIZE));
  const cur = Math.min(page, pages);
  const slice = hits.slice((cur - 1) * PAGE_SIZE, cur * PAGE_SIZE);
  const file = useMemo(() => (view === "file" ? asFile(format, slice) : ""), [view, format, slice]);
  return <div className="pb">
    <div className="pb-bar">
      <label className="pb-search"><Search size={15} aria-hidden="true" /><Input aria-label="Search preview" placeholder="Search titles, text and links…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} /></label>
      <div className="pb-views" role="group" aria-label="View">
        <button type="button" aria-pressed={view === "cards"} onClick={() => setView("cards")}><LayoutGrid size={14} />Cards</button>
        <button type="button" aria-pressed={view === "file"} onClick={() => setView("file")}><Code2 size={14} />{format.toUpperCase()}</button>
      </div>
    </div>
    {Object.keys(counts).length > 1 && <div className="pb-tabs" role="tablist">
      {[["all", records.length] as const, ...Object.entries(counts)].map(([id, n]) => <button key={id} role="tab" aria-selected={silo === id} onClick={() => { setSilo(id); setPage(1); }}>{id === "all" ? "All" : label(id)} <span>{n}</span></button>)}
    </div>}
    <p className="pb-meta">{hits.length ? `Showing ${(cur - 1) * PAGE_SIZE + 1}–${(cur - 1) * PAGE_SIZE + slice.length} of ${hits.length} records` : q ? `No records match “${q}”.` : "No records in this selection."}</p>
    {slice.length > 0 && (view === "cards" ? <div className="pb-grid">{slice.map((r) => <RecordCard key={`${r.silo}:${r.id}`} r={r} />)}</div> : <ExportPreview body={file} format={format} />)}
    {pages > 1 && <nav className="pb-pager" aria-label="Preview pages">
      <Button variant="outline" size="sm" className="dx-btn-quiet" disabled={cur <= 1} onClick={() => setPage(cur - 1)}><ChevronLeft />Previous</Button>
      <span>Page {cur} of {pages}</span>
      <Button variant="outline" size="sm" className="dx-btn-quiet" disabled={cur >= pages} onClick={() => setPage(cur + 1)}>Next<ChevronRight /></Button>
    </nav>}
  </div>;
}
