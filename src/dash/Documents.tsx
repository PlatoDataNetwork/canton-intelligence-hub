import { Fragment, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Footer } from "./Campaign";
import type { CloudState, Row } from "./cloud";
import { collectionCounts, documentTitle, searchDocuments } from "./documents-data";

const PAGE_SIZE = 20;

/** Read-only shared document browser; counts are from loaded rows, never a company constant. */
export function DocumentsView({ rows, source }: { rows: Row[]; source: CloudState }) {
  const [collection, setCollection] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [expanded, setExpanded] = useState<string | null>(null);
  const counts = useMemo(() => collectionCounts(rows), [rows]);
  const filtered = useMemo(() => searchDocuments(rows, collection, query), [rows, collection, query]);
  const lastPage = Math.max(0, Math.ceil(filtered.length / PAGE_SIZE) - 1);
  const currentPage = Math.min(page, lastPage);
  const start = currentPage * PAGE_SIZE;
  const visible = filtered.slice(start, start + PAGE_SIZE);
  const select = (value: string) => { setCollection(value); setPage(0); setExpanded(null); };

  return <div className="wrap documents" id="documents">
    <section aria-labelledby="documents-title" data-module="documents">
      <div className="sec-head"><div><span className="eyebrow">Document register</span><h1 id="documents-title">Documents</h1></div><span className="status"><i />{source === "live" ? "Lovable Cloud · live" : "Bundled snapshot"}</span></div>
      <div className="kpis documents-kpis">
        <div className="kpi"><span className="s">Total documents</span><strong className="v">{rows.length}</strong></div>
        <div className="kpi"><span className="s">Collections</span><strong className="v">{counts.length}</strong></div>
        <div className="kpi"><span className="s">Matching records</span><strong className="v" aria-live="polite">{filtered.length}</strong></div>
      </div>
    </section>
    <section id="d-records" aria-label="Document records">
      <div className="documents-layout">
        <aside aria-labelledby="collections-title">
          <div className="sec-head"><div><h2 id="collections-title">Collections</h2></div></div>
          <div className="documents-collections">
            <Button variant="dashboard-tab" aria-pressed={!collection} onClick={() => select("")}><span>All collections</span><b>{rows.length}</b></Button>
            {counts.map(([name, count]) => <Button key={name} variant="dashboard-tab" aria-pressed={collection === name} onClick={() => select(name)}><span>{name}</span><b>{count}</b></Button>)}
          </div>
        </aside>
        <div className="documents-results">
          <div className="sec-head"><div><h2>{collection || "All records"}</h2></div></div>
          <div className="documents-search"><Search size={18} aria-hidden="true" /><input type="search" aria-label="Search records" placeholder="Search records…" value={query} onChange={(e) => { setQuery(e.target.value); setPage(0); setExpanded(null); }} />{query ? <Button variant="dashboard-tab" size="icon" title="Clear search" aria-label="Clear search" onClick={() => { setQuery(""); setPage(0); }}><X /></Button> : null}</div>
          <div className="documents-count note" role="status">{filtered.length ? `${start + 1}–${Math.min(start + PAGE_SIZE, filtered.length)} of ${filtered.length} records` : "0 records"}</div>
          <div className="tablebox"><table aria-label="Documents"><thead><tr><th scope="col">Collection</th><th scope="col">Record</th><th scope="col">Details</th></tr></thead><tbody>
            {visible.map((row) => {
              const key = `${row.collection}/${row.id}`;
              const open = expanded === key;
              return <Fragment key={key}><tr><td><span className="plat">{row.collection}</span></td><td className="documents-record"><strong className="acct">{documentTitle(row)}</strong><small className="note">{row.id}</small></td><td><Button variant="dashboard-tab" className="btn-sm" aria-expanded={open} aria-controls={`record-${key}`} onClick={() => setExpanded(open ? null : key)}>{open ? "Close" : "Inspect"}</Button></td></tr>{open ? <tr><td colSpan={3}><pre id={`record-${key}`} className="documents-json" aria-label={`Record ${row.id}`}>{JSON.stringify(row, null, 2)}</pre></td></tr> : null}</Fragment>;
            })}
            {!filtered.length ? <tr><td colSpan={3}><div className="empty">No matching records.</div></td></tr> : null}
          </tbody></table></div>
          <div className="documents-pager"><span className="note">Page {currentPage + 1} of {lastPage + 1}</span><Button variant="dashboard-tab" className="btn-sm" size="icon" title="Previous page" aria-label="Previous page" disabled={currentPage === 0} onClick={() => { setPage(currentPage - 1); setExpanded(null); }}><ChevronLeft /></Button><Button variant="dashboard-tab" className="btn-sm" size="icon" title="Next page" aria-label="Next page" disabled={currentPage === lastPage} onClick={() => { setPage(currentPage + 1); setExpanded(null); }}><ChevronRight /></Button></div>
        </div>
      </div>
    </section>
    <Footer />
  </div>;
}