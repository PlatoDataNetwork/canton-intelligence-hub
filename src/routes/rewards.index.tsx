import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { SiteLayout, meta } from "@/components/site/SiteLayout";
import { PROGRAMS, CATEGORIES } from "@/rewards/programs";
import { ProgramCard } from "@/rewards/ProgramCard";
import { useSaved } from "@/rewards/useSaved";
import "@/rewards/rewards.css";

export const Route = createFileRoute("/rewards/")({
  head: () => meta("Canton Network Rewards & Web3 Programs | Infiniti Rewards", "Discover reward, learn-and-earn and developer programs across the Canton Network ecosystem."),
  component: Rewards,
});

function Rewards() {
  const [q, setQ] = useState(""); const [cat, setCat] = useState("All Programs"); const [onlySaved, setOnlySaved] = useState(false);
  const [saved, setSaved] = useSaved();
  const list = useMemo(() => PROGRAMS.filter((p) =>
    (cat === "All Programs" || p.category === cat) && (!onlySaved || saved[p.id]) &&
    `${p.project} ${p.title} ${p.summary} ${p.reward}`.toLowerCase().includes(q.toLowerCase())
  ).sort((a, b) => Number(!!b.featured) - Number(!!a.featured)), [q, cat, onlySaved, saved]);
  const savedCount = Object.keys(saved).length;
  return (
    <SiteLayout>
      <div className="rw">
        <div className="site-eyebrow">Infiniti Rewards</div>
        <h1 className="site-h1" style={{ textAlign: "left" }}>Discover. Participate. <em>Earn.</em></h1>
        <p className="site-p">Reward, learning and developer programs across the Canton ecosystem — every listing links to its official operator.</p>
        <div className="rw-stats">
          <div className="rw-stat"><b>{PROGRAMS.filter((p) => p.status !== "Ended").length}</b><span>Active programs</span></div>
          <div className="rw-stat"><b>{new Set(PROGRAMS.map((p) => p.project)).size}</b><span>Participating projects</span></div>
          <div className="rw-stat"><b>{CATEGORIES.length - 1}</b><span>Categories</span></div>
          <div className="rw-stat"><b>{savedCount}</b><span>Saved by you</span></div>
        </div>
        <input className="rw-search" placeholder="Search projects, rewards, and programs..." value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search programs" />
        <div className="rw-pills">
          {CATEGORIES.map((c) => <button key={c} className={`rw-pill${c === cat ? " on" : ""}`} onClick={() => setCat(c)}>{c}</button>)}
          <button className={`rw-pill${onlySaved ? " on" : ""}`} onClick={() => setOnlySaved((v) => !v)}>My watchlist ({savedCount})</button>
        </div>
        {list.length ? <div className="rw-grid">{list.map((p) => <ProgramCard key={p.id} p={p} saved={!!saved[p.id]} onToggle={() => setSaved(p.id, saved[p.id] ? null : "saved")} />)}</div>
          : <p className="site-p">No programs match.</p>}
        <div className="rw-panel" style={{ marginTop: 32, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
          <div><h2>Run a program on Canton?</h2><p style={{ margin: 0, opacity: .8 }}>Submit it for review and we'll list it here.</p></div>
          <Link to="/rewards/submit" className="rw-btn primary">List Your Program</Link>
        </div>
      </div>
    </SiteLayout>
  );
}
