import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ViewToggle } from "@/components/foundation/controls";

export type ListCard = { id: string; kind: string; title: string; desc: string; cat: string; q: string };

/** Searchable, category-filtered research card grid shared by Research and Spotlight. */
export function CardList({ eyebrow, title, lede, items, label }: { eyebrow: string; title: string; lede: string; items: ListCard[]; label: string }) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [mode, setMode] = useState<"grid" | "list">("grid");
  const cats = useMemo(() => [...new Set(items.map((x) => x.cat))].sort(), [items]);
  const t = q.trim().toLowerCase();
  const shown = items.filter((x) => (!t || x.q.includes(t)) && (!cat || x.cat === cat));
  return (
    <main className="catalog-modern">
      <div className="eyebrow">{eyebrow}</div>
      <h1>{title}</h1>
      <p className="lede">{lede}</p>
      <div className="ci-filter">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${label}`} aria-label={`Search ${label}`} />
        <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Filter by category">
          <option value="">All categories</option>
          {cats.map((c) => <option key={c}>{c}</option>)}
        </select>
        <span className="pill">{shown.length.toLocaleString()} results</span>
        <ViewToggle value={mode} onValueChange={setMode} />
      </div>
      <div className={`rs-grid${mode === "list" ? " rs-list" : ""}`}>
        {shown.map((x) => (
          <Link key={x.id} className="rs-card" to="/app/$" params={{ _splat: `research/${x.id}` }}>
            <span className="rs-kind">{x.kind}</span>
            <h2>{x.title}</h2>
            <p>{x.desc}</p>
            <span className="rs-read">Read →</span>
          </Link>
        ))}
      </div>
      {!shown.length && <p className="lede">Nothing matched. Try a shorter word or another category.</p>}
    </main>
  );
}
