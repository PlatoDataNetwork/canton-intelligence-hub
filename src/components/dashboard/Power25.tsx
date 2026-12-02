import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Network, List, ChevronLeft, ChevronRight, ExternalLink, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { KitSelect } from "@/components/ui/kit-select";
import catalog from "../../../public/canton/data/canton-power-25.json";
import "./power25.css";

const players = catalog.players;
const sectors = [...new Set(players.map(p => p.sector))];

export function Power25() {
  const [selected, setSelected] = useState(1);
  const [mode, setMode] = useState<"galaxy" | "list">("galaxy");
  const [query, setQuery] = useState("");
  const [sector, setSector] = useState("all");
  const filtered = players.filter(p => (sector === "all" || p.sector === sector) && `${p.name} ${p.sector} ${p.summary}`.toLowerCase().includes(query.toLowerCase()));
  const active = filtered.find(p => p.rank === selected) ?? filtered[0];
  const shift = (direction: number) => {
    const index = filtered.findIndex(p => p.rank === active?.rank);
    const next = filtered[(index + direction + filtered.length) % filtered.length];
    if (next) setSelected(next.rank);
  };
  return <section className="power25" aria-label="Interactive Canton Power 25">
    <div className="power25-mast"><img src="/canton/orb.svg" alt="" width="30" height="30" /><strong>Canton Signals <span>POWER 25</span></strong><span>12 / 02 / 2026</span></div>
    <div className="power25-tools">
      <Input type="search" aria-label="Search Power 25" placeholder="Search players" value={query} onChange={e => setQuery(e.target.value)} />
      <KitSelect aria-label="Power 25 sector" value={sector} onChange={e => setSector(e.target.value)}><option value="all">All sectors</option>{sectors.map(s => <option key={s} value={s}>{s}</option>)}</KitSelect>
      <div className="power25-modes"><Button variant="outline" size="icon" title="Galaxy view" aria-label="Galaxy view" aria-pressed={mode === "galaxy"} onClick={() => setMode("galaxy")}><Network /></Button><Button variant="outline" size="icon" title="List view" aria-label="List view" aria-pressed={mode === "list"} onClick={() => setMode("list")}><List /></Button><Button variant="ghost" size="icon" title="Reset filters" aria-label="Reset Power 25 filters" onClick={() => { setQuery(""); setSector("all"); setSelected(1); }}><RotateCcw /></Button></div>
    </div>
    <div className="power25-total" aria-live="polite">{filtered.length} / 25 players <span>Editorial selection · not a scored ranking</span></div>
    {!active ? <p role="status">No matching players.</p> : mode === "galaxy" ? <>
      <div className="power25-map-scroll"><svg className="power25-map" viewBox="0 0 700 640" aria-label="Canton Power 25 membership map">
        <circle className="power25-ring" cx="350" cy="320" r="170" /><circle className="power25-ring" cx="350" cy="320" r="270" />
        {players.map((p, i) => {
          const radius = i === 0 ? 0 : i <= 12 ? 170 : 270;
          const angle = ((i <= 12 ? i - 1 : i - 13) / 12) * Math.PI * 2 - Math.PI / 2;
          const x = 350 + Math.cos(angle) * radius, y = 320 + Math.sin(angle) * radius;
          const visible = filtered.some(f => f.rank === p.rank);
          return <g key={p.id} className={`power25-star${visible ? "" : " power25-muted"}${active.rank === p.rank ? " power25-selected" : ""}`}>
            {i > 0 && <line x1="350" y1="320" x2={x} y2={y} />}
            <foreignObject x={x - 51} y={y - 29} width="102" height="58"><Button variant="outline" className="power25-node" disabled={!visible} aria-label={`Select ${p.name}`} aria-pressed={active.rank === p.rank} onClick={() => setSelected(p.rank)}><span>{String(p.rank).padStart(2, "0")}</span><img src={p.logo} alt="" width="20" height="20" /><b>{p.name}</b></Button></foreignObject>
          </g>;
        })}
      </svg></div>
      <div className="power25-detail" aria-live="polite"><div className="power25-detail-heading"><span className="power25-rank">{String(active.rank).padStart(2,"0")}</span><img src={active.logo} alt="" width="40" height="40" /><div><h3>{active.name}</h3><span>{active.sector}</span></div><div className="power25-modes"><Button variant="outline" size="icon" aria-label="Previous player" title="Previous player" onClick={() => shift(-1)}><ChevronLeft /></Button><Button variant="outline" size="icon" aria-label="Next player" title="Next player" onClick={() => shift(1)}><ChevronRight /></Button></div></div><p>{active.summary}</p><div className="power25-links"><Button asChild variant="outline"><a href={active.website} target="_blank" rel="noopener noreferrer">Website <ExternalLink /></a></Button><Button asChild variant="outline"><a href={active.registry} target="_blank" rel="noopener noreferrer">{active.registryLabel} <ExternalLink /></a></Button><a href={active.evidence} target="_blank" rel="noopener noreferrer">Relationship evidence ↗</a></div><small>Evidence reviewed {active.evidenceDate}. Inclusion spokes are not partnership links.</small></div>
    </> : <div className="power25-list">{filtered.map(p => <article key={p.id}><div><span>{String(p.rank).padStart(2,"0")}</span><h3>{p.name}</h3><small>{p.sector}</small></div><p>{p.summary}</p><div className="power25-links"><a href={p.website} target="_blank" rel="noopener noreferrer">Website ↗</a><a href={p.registry} target="_blank" rel="noopener noreferrer">{p.registryLabel} ↗</a><a href={p.evidence} target="_blank" rel="noopener noreferrer">Evidence · {p.evidenceDate} ↗</a></div></article>)}</div>}
  </section>;
}

/** Observe the reader and its isolated overlay; avoid copying rendered React markup into either. */
export function Power25Mount({ path }: { path: string }) {
  const [slots, setSlots] = useState<HTMLElement[]>([]);
  useEffect(() => {
    const sync = () => {
      const next = [...document.querySelectorAll<HTMLElement>("[data-power25]")];
      setSlots(old => old.length === next.length && old.every((el, i) => el === next[i]) ? old : next);
    };
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [path]);
  return <>{slots.filter(s => s.isConnected).map((slot, i) => createPortal(<Power25 />, slot, String(i)))}</>;
}