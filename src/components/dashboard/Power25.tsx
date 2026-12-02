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
// Concentric grid rings reserve a full, non-overlapping slot for every player.
const slots = [
  [2, 2],
  [2, 1], [3, 1], [3, 2], [3, 3], [2, 3], [1, 3], [1, 2], [1, 1],
  [2, 0], [3, 0], [4, 0], [4, 1], [4, 2], [4, 3], [4, 4], [3, 4],
  [2, 4], [1, 4], [0, 4], [0, 3], [0, 2], [0, 1], [0, 0], [1, 0],
];
const mapPlayers = players.map((player, i) => {
  const slot = slots[i];
  return { ...player, x: 102 + (slot?.[0] ?? 2) * 174, y: 90 + (slot?.[1] ?? 2) * 120 };
});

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
      <div className="power25-map-scroll" tabIndex={0} role="region" aria-label="Scrollable Power 25 chart"><svg className="power25-map" viewBox="0 0 900 660" aria-label="Canton Power 25 membership map">
        <g className="power25-connectors" aria-hidden="true">
          {mapPlayers.slice(1).map(p => <line key={p.id} className={`${filtered.some(f => f.rank === p.rank) ? "" : "power25-muted"}${active.rank === p.rank ? " power25-selected" : ""}`} x1="450" y1="330" x2={p.x} y2={p.y} />)}
        </g>
        {mapPlayers.map(p => {
          const visible = filtered.some(f => f.rank === p.rank);
          return <g key={p.id} className={`power25-star${visible ? "" : " power25-muted"}${active.rank === p.rank ? " power25-selected" : ""}`}>
            <foreignObject x={p.x - 73} y={p.y - 44} width="146" height="88"><Button variant="outline" className="power25-node" disabled={!visible} aria-label={`Select ${p.name}`} aria-pressed={active.rank === p.rank} onClick={() => setSelected(p.rank)}><span>{String(p.rank).padStart(2, "0")}</span><img className={p.id === "canton-network" ? "power25-canton-logo" : undefined} src={p.logo} alt="" width="24" height="24" /><b>{p.name}</b></Button></foreignObject>
          </g>;
        })}
      </svg></div>
      <div className="power25-detail" aria-live="polite"><div className="power25-detail-heading"><span className="power25-rank">{String(active.rank).padStart(2,"0")}</span><img className={active.id === "canton-network" ? "power25-canton-logo" : undefined} src={active.logo} alt="" width="40" height="40" /><div><h3>{active.name}</h3><span>{active.sector}</span></div><div className="power25-modes"><Button variant="outline" size="icon" aria-label="Previous player" title="Previous player" onClick={() => shift(-1)}><ChevronLeft /></Button><Button variant="outline" size="icon" aria-label="Next player" title="Next player" onClick={() => shift(1)}><ChevronRight /></Button></div></div><p>{active.summary}</p><div className="power25-links"><Button asChild variant="outline"><a href={active.website} target="_blank" rel="noopener noreferrer">Website <ExternalLink /></a></Button><Button asChild variant="outline"><a href={active.registry} target="_blank" rel="noopener noreferrer">{active.registryLabel} <ExternalLink /></a></Button><a href={active.evidence} target="_blank" rel="noopener noreferrer">Relationship evidence ↗</a></div><small>Evidence reviewed {active.evidenceDate}. Inclusion spokes are not partnership links.</small></div>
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