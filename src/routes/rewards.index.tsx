import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, BookOpen, Code2, Gift, Layers, Search, Trophy, Users, Zap, Star, Network } from "lucide-react";
import { meta } from "@/components/site/SiteLayout";
import { PROGRAMS, CATEGORIES, isLive } from "@/rewards/programs";
import { ProgramCard } from "@/rewards/ProgramCard";
import { RewardsShell } from "@/rewards/RewardsShell";
import { useSaved } from "@/rewards/useSaved";

export const Route = createFileRoute("/rewards/")({
  head: () => meta("Infiniti Rewards — Canton Network Reward Programs", "Discover live and past reward campaigns from Canton Network companies, with reward summaries and links to each official program."),
  component: Rewards,
});

const ICONS: Record<string, typeof Layers> = { All: Layers, "Learn & Earn": BookOpen, Community: Users, "On-Chain": Network, Rewards: Code2 };
const parse = (d: string | null) => (d ? Date.parse(d.split(" - ").pop()!) || 0 : 0);

function Rewards() {
  const [q, setQ] = useState(""); const [cat, setCat] = useState<string>("All"); const [sort, setSort] = useState("featured");
  const [onlySaved, setOnlySaved] = useState(false);
  const [status, setStatus] = useState("All"); const [diff, setDiff] = useState("All"); const [company, setCompany] = useState("All");
  const companies = useMemo(() => [...new Set(PROGRAMS.map((p) => p.company))].sort((a, b) => a.localeCompare(b)), []);
  const filtersOn = cat !== "All" || status !== "All" || diff !== "All" || company !== "All" || q !== "";
  const clear = () => { setCat("All"); setStatus("All"); setDiff("All"); setCompany("All"); setQ(""); };
  const [saved, setSaved] = useSaved();
  useEffect(() => { const f = () => setOnlySaved(location.hash === "#watchlist"); f(); addEventListener("hashchange", f); return () => removeEventListener("hashchange", f); }, []);
  const list = useMemo(() => {
    const l = PROGRAMS.filter((p) => (cat === "All" || p.category === cat) && (status === "All" || (status === "Live" ? isLive(p) : p.status === status)) &&
      (diff === "All" || p.difficulty === diff) && (company === "All" || p.company === company) && (!onlySaved || saved[p.id]) &&
      `${p.company} ${p.title} ${p.about} ${p.reward}`.toLowerCase().includes(q.toLowerCase()));
    const rank = (s: string) => (s === "Ended" ? 1 : 0);
    return l.sort((a, b) => sort === "popular" ? b.participants - a.participants : sort === "newest" ? parse(b.dates) - parse(a.dates)
      : rank(a.status) - rank(b.status) || Number(b.featured) - Number(a.featured) || parse(b.dates) - parse(a.dates));
  }, [q, cat, sort, onlySaved, saved, status, diff, company]);
  const savedCount = Object.keys(saved).length;
  const stats = [
    { i: Layers, v: PROGRAMS.length, l: "Reward Programs" },
    { i: Zap, v: PROGRAMS.filter(isLive).length, l: "Live Now" },
    { i: Network, v: new Set(PROGRAMS.map((p) => p.company)).size, l: "Ecosystem Companies" },
    { i: Trophy, v: `${Math.round(PROGRAMS.reduce((s, p) => s + p.participants, 0) / 1000)}k+`, l: "Participations" },
    { i: Star, v: savedCount, l: "On Your Watchlist" },
  ];
  return (
    <RewardsShell savedCount={savedCount}>
      <div className="rw">
        <section className="rw-hero">
          <div className="rw-eyebrow">Infiniti Rewards</div>
          <h1>Infiniti Rewards</h1>
          <h2>Discover. Participate. Earn.</h2>
          <p>Explore reward campaigns from companies building on the Canton Network. Flip any card for its reward summary, then go straight to the official program.</p>
          <div className="rw-actions">
            <a href="#programs" className="rw-btn primary">Explore Programs <ArrowRight size={17} /></a>
            <a href="#watchlist" className="rw-btn">My Watchlist ({savedCount})</a>
          </div>
        </section>
        <div className="rw-stats">{stats.map(({ i: I, v, l }) => <div key={l} className="rw-stat"><I size={26} /><div><b>{v}</b><span>{l}</span></div></div>)}</div>
        <div className="rw-filter" id="programs">
          <label className="rw-searchw"><Search size={18} /><input className="rw-search" placeholder="Search programs, projects, or keywords..." value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search programs" /></label>
          <div className="rw-pills">{CATEGORIES.map((c) => { const I = ICONS[c] ?? Gift; return <button key={c} className={`rw-pill${c === cat ? " on" : ""}`} onClick={() => setCat(c)}>{c !== "All" && <I size={16} />}{c}</button>; })}</div>
        </div>
        <div className="rw-subfilters" role="group" aria-label="Filter programs">
          <label className="rw-sort">Status:<select value={status} onChange={(e) => setStatus(e.target.value)}>{["All", "Live", "Active", "Ending Soon", "Ended"].map((v) => <option key={v} value={v}>{v === "Live" ? "Live (active + ending soon)" : v}</option>)}</select></label>
          <label className="rw-sort">Difficulty:<select value={diff} onChange={(e) => setDiff(e.target.value)}>{["All", "Easy", "Medium", "Hard"].map((v) => <option key={v}>{v}</option>)}</select></label>
          <label className="rw-sort">Company:<select value={company} onChange={(e) => setCompany(e.target.value)}><option>All</option>{companies.map((c) => <option key={c}>{c}</option>)}</select></label>
          <span className="rw-count">{list.length} of {PROGRAMS.length} programs</span>
          {filtersOn && <button className="rw-clear" onClick={clear}>Clear filters</button>}
        </div>
        <div className="rw-sechead">
          <div><h3>{onlySaved ? "My Watchlist" : "Reward Programs"}</h3><p>Discover and participate in opportunities across the Canton Network.</p></div>
          <label className="rw-sort">Sort by:<select value={sort} onChange={(e) => setSort(e.target.value)}><option value="featured">Featured</option><option value="newest">Newest</option><option value="popular">Most popular</option></select></label>
        </div>
        {list.length ? <div className="rw-grid">{list.map((p) => <ProgramCard key={p.id} p={p} saved={!!saved[p.id]} onToggle={() => setSaved(p.id, saved[p.id] ? null : "saved")} />)}</div>
          : <p className="rw-panel">{onlySaved ? "Your watchlist is empty — bookmark a card to save it." : "No programs match."}</p>}
        <div className="rw-panel" style={{ marginTop: 32, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
          <div><h2>Run a program on Canton?</h2><p style={{ margin: 0 }}>Submit it for review and we'll list it here.</p></div>
          <a href="/rewards/submit" className="rw-btn primary">List Your Program</a>
        </div>
      </div>
    </RewardsShell>
  );
}
