import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { KitSelect } from "@/components/ui/kit-select";
import { Input } from "@/components/ui/input";

export type ListCard = { id: string; kind: string; title: string; desc: string; cat: string; q: string };

/** Searchable, category-filtered research card grid shared by Research and Showcase. */
export function CardList({ eyebrow, title, lede, items, label }: { eyebrow: string; title: string; lede: string; items: ListCard[]; label: string }) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const cats = useMemo(() => [...new Set(items.map((x) => x.cat))].sort(), [items]);
  const t = q.trim().toLowerCase();
  const shown = items.filter((x) => (!t || x.q.includes(t)) && (!cat || x.cat === cat));
  return (
    <main>
      <div className="eyebrow">{eyebrow}</div>
      <h1>{title}</h1>
      <p className="lede">{lede}</p>
      <div className="ci-filter">
        <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${label}`} aria-label={`Search ${label}`} />
        <KitSelect value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Filter by category">
          <option value="">All categories</option>
          {cats.map((c) => <option key={c}>{c}</option>)}
        </KitSelect>
        <span className="pill">{shown.length.toLocaleString()} results</span>
      </div>
      <div className="rs-grid">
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
