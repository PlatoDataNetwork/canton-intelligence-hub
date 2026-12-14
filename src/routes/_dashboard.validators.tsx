import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { compareVersion, fromRaw, fromSlim, reliability, score, sponsorRanking, status, type Status, type Validator } from "@/validators/validator-math";
import "@/validators/validators.css";
import { KitSelect } from "@/components/ui/kit-select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { SuperValidators } from "@/validators/SuperValidators";
import { ValidatorActivity } from "@/validators/NetworkActivity";
import { ValidatorEconomics } from "@/validators/ValidatorEconomics";
import '@/devfund/devfund.css';
import { PageHeader } from "@/components/site/PageHeader";

const T = "Validators & Super Validators — CantonSignals";
type Tab = "validators" | "super" | "economics";
const D = "Live Canton Network validator and super validator activity: rankings, reward yields, transactions and transfers with filters.";
export const Route = createFileRoute("/_dashboard/validators")({
  head: () => ({ meta: [{ title: T }, { name: "description", content: D }, { property: "og:title", content: T }, { property: "og:description", content: D }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  ssr: false,
  component: ValidatorsPage,
});

type Round = { round: number; open_at: string; issuance_per_sv_reward_coupon: number; issuance_per_validator_reward_coupon: number; issuance_per_featured_app_reward_coupon: number; issuance_per_unfeatured_app_reward_coupon: number; total_app_coupon: number; total_marker: number };
type Stats = { total_cc?: string; total_reward?: string; cc_price?: string; total_validator?: number; total_sv?: number; total_transaction?: number; total_parties?: number; featured_app_count?: number; history_tx_14d?: { day: string; tx_count: number }[] };
type Transfer = { id: number; created_at: string; round: number; amount: number; sender_address: string; receiver_address: string; update_id: string };

const LH = "https://lighthouse.cantonloop.com";
const api = async <J,>(p: string, extra = "") => {
  const r = await fetch(`/api/public/explorer?p=${p}${extra}`, { signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(String(r.status));
  return (await r.json()) as J;
};
const fmt = (n: number, d = 0) => Number.isFinite(n) ? n.toLocaleString("en-US", { maximumFractionDigits: d, minimumFractionDigits: d }) : "—";
const compact = (n: number) => Number.isFinite(n) ? Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 2 }).format(n) : "—";
const ago = (iso: string, now: number) => { if (!iso) return "never"; const s = Math.max(0, (now - Date.parse(iso)) / 1000); return s < 60 ? `${Math.round(s)}s ago` : s < 3600 ? `${Math.round(s / 60)}m ago` : s < 86400 ? `${Math.round(s / 3600)}h ago` : `${Math.round(s / 86400)}d ago`; };
const STATUS_LABEL: Record<Status, string> = { live: "Live", recent: "24h", idle: "30d", dormant: "Dormant" };

function useCountUp(target: number, ms = 1100) {
  const [v, setV] = useState(0); const from = useRef(0);
  useEffect(() => {
    if (!Number.isFinite(target)) return;
    const start = performance.now(), a = from.current; let raf = 0;
    const tick = (t: number) => { const k = Math.min(1, (t - start) / ms), e = 1 - Math.pow(1 - k, 3); setV(a + (target - a) * e); if (k < 1) raf = requestAnimationFrame(tick); else from.current = target; };
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}
function Kpi({ label, value, digits = 0, prefix = "", sub, compactNum }: { label: string; value: number; digits?: number; prefix?: string; sub?: string | undefined; compactNum?: boolean }) {
  const v = useCountUp(value);
  return <div className="vx-kpi"><span>{label}</span><b>{prefix}{compactNum ? compact(v) : fmt(v, digits)}</b>{sub && <em>{sub}</em>}</div>;
}

function useNow(ms = 1000) { const [n, setN] = useState(() => Date.now()); useEffect(() => { const i = setInterval(() => setN(Date.now()), ms); return () => clearInterval(i); }, [ms]); return n; }

function Bars({ data }: { data: { day: string; tx_count: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.tx_count));
  return <div className="vx-bars" role="img" aria-label="Daily transactions, last 14 days">
    {data.map((d, i) => <div key={d.day} className="vx-bar" title={`${d.day}: ${fmt(d.tx_count)} transactions`}><i style={{ height: `${(d.tx_count / max) * 100}%`, animationDelay: `${i * 40}ms` }} /><small>{d.day.slice(8)}</small></div>)}
  </div>;
}
function Spark({ values }: { values: number[] }) {
  if (values.length < 2) return null;
  const min = Math.min(...values), max = Math.max(...values), w = 220, h = 44;
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * w},${h - 4 - ((v - min) / (max - min || 1)) * (h - 8)}`).join(" ");
  return <svg className="vx-spark" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none"><polyline points={pts} /></svg>;
}

function ValidatorsPage() {
  const now = useNow(1000);
  const [tab, setTabState] = useState<Tab>("validators");
  // The open tab lives in the address (#super, #economics) so it can be linked and survives a reload.
  useEffect(() => { const h = window.location.hash.slice(1); if (h === "super" || h === "economics") setTabState(h); }, []);
  const setTab = (t: Tab) => { setTabState(t); window.history.replaceState(null, "", t === "validators" ? window.location.pathname + window.location.search : `#${t}`); };
  const [vals, setVals] = useState<Validator[]>([]);
  const [rounds, setRounds] = useState<Round[]>([]);
  const [stats, setStats] = useState<Stats>({});
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [observed, setObserved] = useState<{ at: string; live: boolean }>({ at: "", live: false });
  const [q, setQ] = useState(""); const [st, setSt] = useState<"all" | Status>("all");
  const [sponsor, setSponsor] = useState(""); const [version, setVersion] = useState("");
  const [sort, setSort] = useState<{ k: string; dir: 1 | -1 }>({ k: "score", dir: -1 });
  const [page, setPage] = useState(0); const [fresh, setFresh] = useState<Set<number>>(new Set());

  useEffect(() => {
    let alive = true; const timers: ReturnType<typeof setInterval>[] = [];
    fetch("/canton/data/validators-startup.json").then((r) => r.json()).then((d) => {
      if (!alive) return;
      setVals((cur) => cur.length ? cur : d.validators.map(fromSlim));
      setRounds((cur) => cur.length ? cur : d.rounds); setStats((cur) => cur.total_validator ? cur : d.stats);
      setObserved((o) => o.live ? o : { at: d.capturedAt, live: false });
    }).catch(() => {});
    const live = () => setObserved({ at: new Date().toISOString(), live: true });
    const loadVals = () => api<{ validators: Parameters<typeof fromRaw>[0][] }>("validators").then((j) => { if (alive && j.validators?.length) { setVals(j.validators.map(fromRaw)); live(); } }).catch(() => {});
    const loadStats = () => api<Stats>("stats").then((j) => { if (alive && j.total_validator) { setStats(j); live(); } }).catch(() => {});
    const loadRounds = () => api<{ rounds: Round[] }>("rounds", "&limit=12").then((j) => { if (alive && j.rounds?.length) setRounds(j.rounds); }).catch(() => {});
    const loadTx = () => api<{ transfers: Transfer[] }>("transfers", "&limit=25").then((j) => {
      if (!alive || !j.transfers) return;
      setTransfers((cur) => { const known = new Set(cur.map((t) => t.id)); setFresh(new Set(j.transfers.filter((t) => !known.has(t.id) && cur.length).map((t) => t.id))); return j.transfers; });
    }).catch(() => {});
    loadTx(); loadStats(); loadRounds(); const start = setTimeout(loadVals, 1500);
    timers.push(setInterval(loadTx, 10_000), setInterval(loadStats, 60_000), setInterval(loadRounds, 30_000), setInterval(loadVals, 300_000));
    return () => { alive = false; clearTimeout(start); timers.forEach(clearInterval); };
  }, []);

  const scored = useMemo(() => vals.map((v) => ({ v, s: status(v, now), score: score(v, now), rel: reliability(v) })), [vals, Math.floor(now / 60000)]);
  const counts = useMemo(() => { const c = { live: 0, recent: 0, idle: 0, dormant: 0 } as Record<Status, number>; scored.forEach((x) => c[x.s]++); return c; }, [scored]);
  const sponsors = useMemo(() => sponsorRanking(vals, now), [vals, Math.floor(now / 60000)]);
  const versions = useMemo(() => { const m = new Map<string, number>(); vals.forEach((v) => v.version && m.set(v.version, (m.get(v.version) || 0) + 1)); return [...m].sort((a, b) => compareVersion(b[0], a[0])); }, [vals]);
  const ranked = useMemo(() => [...scored].sort((a, b) => b.score - a.score || a.v.name.localeCompare(b.v.name)).map((x, i) => ({ ...x, rank: i + 1 })), [scored]);

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = ranked.filter((x) => (st === "all" || x.s === st) && (!sponsor || x.v.sponsor === sponsor) && (!version || x.v.version === version) && (!needle || x.v.id.toLowerCase().includes(needle) || x.v.sponsor.toLowerCase().includes(needle)));
    const key: Record<string, (x: (typeof list)[number]) => number | string> = { score: (x) => x.score, name: (x) => x.v.name.toLowerCase(), rel: (x) => x.rel, rounds: (x) => x.v.last - x.v.first, seen: (x) => x.v.lastSeen ? Date.parse(x.v.lastSeen) : 0, created: (x) => x.v.created, sponsor: (x) => x.v.sponsor.toLowerCase() };
    const f = key[sort.k] ?? ((x: (typeof list)[number]) => x.score);
    return list.sort((a, b) => { const A = f(a), B = f(b); return (A < B ? -1 : A > B ? 1 : 0) * sort.dir || a.rank - b.rank; });
  }, [ranked, q, st, sponsor, version, sort]);
  useEffect(() => setPage(0), [q, st, sponsor, version, sort]);
  const PER = 25, pages = Math.max(1, Math.ceil(rows.length / PER)), shown = rows.slice(page * PER, page * PER + PER);

  const price = Number(stats.cc_price) || 0;
  const r0 = rounds[0];
  const yields = rounds.slice().reverse();
  const flow = transfers.reduce((s, t) => s + (Number(t.amount) || 0), 0);
  const svMax = Math.max(1, ...sponsors.slice(0, 12).map((s) => s.total));
  const head = (k: string, label: string) => <th><Button variant="ghost" className={sort.k === k ? "on" : ""} onClick={() => setSort((s) => ({ k, dir: s.k === k ? (s.dir === 1 ? -1 : 1) : k === "name" || k === "sponsor" ? 1 : -1 }))}>{label}{sort.k === k ? (sort.dir === 1 ? " ▲" : " ▼") : ""}</Button></th>;

  return <div className="vx">
    <div className="vx-tabs" role="tablist" aria-label="Validator network dashboards">
      <Button variant="ghost" role="tab" id="validators-tab" aria-controls="validators-panel" aria-selected={tab === "validators"} className={tab === "validators" ? "on" : ""} onClick={() => setTab("validators")}>Validators</Button>
      <Button variant="ghost" role="tab" id="super-tab" aria-controls="super-panel" aria-selected={tab === "super"} className={tab === "super" ? "on" : ""} onClick={() => setTab("super")}>Super Validators</Button>
      <Button variant="ghost" role="tab" id="economics-tab" aria-controls="economics-panel" aria-selected={tab === "economics"} className={tab === "economics" ? "on" : ""} onClick={() => setTab("economics")}>Economics</Button>
    </div>
    {tab === "super" && <div id="super-panel" role="tabpanel" aria-labelledby="super-tab"><SuperValidators validators={vals} now={now} /></div>}
    <div id="validators-panel" role="tabpanel" aria-labelledby="validators-tab" hidden={tab !== "validators"}>
    <header className="vx-head">
      <PageHeader as="div" className="page-head-inset" eyebrow="Canton Network · MainNet" primary="Canton Validators." secondary="Activity and rewards." lede="MainNet validator activity, reliability, reward issuance and network transfer flow." />
      <div className="vx-fresh">{observed.live ? "Live" : "Snapshot"} · updated {observed.at ? ago(observed.at, now) : "…"}{r0 && <> · Round <b>{fmt(r0.round)}</b></>}</div>
    </header>

    <section className="vx-kpis">
      <Kpi label="Licensed validators" value={stats.total_validator ?? vals.length} sub={`${fmt(counts.live)} live in the last hour`} />
      <Kpi label="Mean round reliability" value={vals.length ? scored.reduce((sum, x) => sum + x.rel * 100, 0) / vals.length : NaN} digits={1} sub="Percent of license rounds not missed" />
      <Kpi label="Total transactions" value={stats.total_transaction ?? NaN} compactNum sub={`${compact(stats.history_tx_14d?.at(-2)?.tx_count ?? NaN)} yesterday`} />
      <Kpi label="Parties" value={stats.total_parties ?? NaN} compactNum sub={`${fmt(stats.featured_app_count ?? NaN)} featured apps`} />
      <Kpi label="CC rewards issued" value={Number(stats.total_reward) || NaN} compactNum sub={price ? `≈ $${compact(Number(stats.total_reward) * price)}` : undefined} />
      <Kpi label="Canton Coin" value={price} digits={4} prefix="$" sub={`Supply ${compact(Number(stats.total_cc))} CC`} />
    </section>

    <ValidatorActivity validators={vals} />
    <section className="vx-version-band" aria-labelledby="validator-versions-title">
      <div className="vx-version-heading"><h2 id="validator-versions-title">Validator version distribution</h2><span className="vx-src">Lighthouse · MainNet · {fmt(vals.length)} validators observed</span></div>
      <p className="vx-version-description">Reported software versions across the observed MainNet validators. Each bar shows how many validators report that version and their share of the full observation—not just the filtered table. Version adoption alone does not establish uptime, security or consensus health.</p>
      <div className="vx-version-chart">{versions.map(([v, count]) => <Button key={v} variant="ghost" aria-pressed={version === v} aria-label={`Filter validators running version ${v}, ${count} validators`} className="vx-version-row" onClick={() => setVersion(version === v ? "" : v)}>
        <span className="vx-version-name">v{v}</span><progress value={count} max={Math.max(1, vals.length)} aria-label={`Version ${v} share of observed validators`} /><span className="vx-version-count">{fmt(count)} <small>validators</small></span><span className="vx-version-share">{fmt(count / Math.max(1, vals.length) * 100, 1)}%</span>
      </Button>)}{!versions.length && <span className="vx-src">No reported versions in this observation.</span>}</div>
      <div className="vx-version-footer"><span className="vx-src">{fmt(vals.length - versions.reduce((sum, [, count]) => sum + count, 0))} validators have no reported version.</span>{version && <Button variant="ghost" size="sm" onClick={() => setVersion("")}>Clear version filter · v{version}</Button>}</div>
    </section>
    <section className="vx-grid">
      <article className="vx-card vx-span2"><h2>Transactions · last 14 days</h2><p className="vx-src">Daily network transactions (today is partial).</p>{stats.history_tx_14d ? <Bars data={stats.history_tx_14d} /> : <div className="vx-skel" />}</article>
      <article className="vx-card"><h2>Validator health</h2><p className="vx-src">Last time each license was active. Click to filter.</p>
        <div className="vx-health">{(["live", "recent", "idle", "dormant"] as Status[]).map((s) => <Button variant="ghost" key={s} className={`vx-hs ${s} ${st === s ? "on" : ""}`} onClick={() => setSt(st === s ? "all" : s)}>
          <span>{s === "live" ? "Live (≤1h)" : s === "recent" ? "Active 24h" : s === "idle" ? "Active 30d" : "Dormant"}</span><b>{fmt(counts[s])}</b><i style={{ width: `${(counts[s] / Math.max(1, vals.length)) * 100}%` }} /></Button>)}</div>
      </article>
    </section>

    <section className="vx-grid">
      <article className="vx-card"><h2>Reward yields per round</h2><p className="vx-src">CC issued per reward coupon in the latest round{price ? " and its dollar value" : ""}. Canton has no gas; traffic fees are paid in CC and burned.</p>
        {r0 ? <div className="vx-yields">
          {[["Validator coupon", r0.issuance_per_validator_reward_coupon], ["Super validator coupon", r0.issuance_per_sv_reward_coupon], ["Featured app coupon", r0.issuance_per_featured_app_reward_coupon], ["Unfeatured app coupon", r0.issuance_per_unfeatured_app_reward_coupon]].map(([l, v]) =>
            <div key={l as string}><span>{l}</span><b>{fmt(v as number, 4)} CC</b>{price > 0 && <em>${fmt((v as number) * price, 5)}</em>}</div>)}
          <div className="vx-yspark"><span>Featured app issuance · last {yields.length} rounds</span><Spark values={yields.map((r) => r.issuance_per_featured_app_reward_coupon)} /></div>
        </div> : <div className="vx-skel" />}
      </article>
      <article className="vx-card"><h2>Super validators · sponsorship ranking</h2><p className="vx-src">Validators onboarded by each sponsor. Click a bar to filter the table.</p>
        <ol className="vx-sv">{sponsors.slice(0, 12).map((s, i) => <li key={s.name}><Button variant="ghost" className={sponsor === s.name ? "on" : ""} onClick={() => setSponsor(sponsor === s.name ? "" : s.name)}>
          <span className="vx-rank">{i + 1}</span><span className="vx-svn">{s.name}</span><span className="vx-svbar"><i style={{ width: `${(s.total / svMax) * 100}%`, animationDelay: `${i * 50}ms` }} /></span><b>{s.total}</b><em>{s.live} live</em></Button></li>)}</ol>
        <a className="vx-ext" href={`${LH}/super-validators`} target="_blank" rel="noreferrer">Super validators on Lighthouse ↗</a>
      </article>
      <article className="vx-card"><h2>Live transfers</h2><p className="vx-src">{transfers.length ? `${fmt(flow, 0)} CC across the last ${transfers.length} transfers · refreshes every 10s` : "Waiting for the live stream…"}</p>
        <ul className="vx-tx">{transfers.slice(0, 12).map((t) => <li key={t.id} className={fresh.has(t.id) ? "new" : ""}>
          <a href={`${LH}/transfers/${t.id}`} target="_blank" rel="noreferrer" title={`${t.sender_address} → ${t.receiver_address}`}>
            <span className="vx-txp">{t.sender_address.split("::")[0]} <i>→</i> {t.receiver_address.split("::")[0]}</span>
            <b>{fmt(t.amount, 2)} CC</b><em>{ago(t.created_at, now)}</em></a></li>)}</ul>
      </article>
    </section>

    <section className="vx-card vx-table-card">
      <div className="vx-tools">
        <h2>Validator leaderboard <small>{fmt(rows.length)} of {fmt(vals.length)}</small></h2>
        <Input type="search" placeholder="Search validator or sponsor…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search validators" />
        <KitSelect value={st} onChange={(e) => setSt(e.target.value as typeof st)} aria-label="Status"><option value="all">All statuses</option>{(["live", "recent", "idle", "dormant"] as Status[]).map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</KitSelect>
        <KitSelect value={sponsor} onChange={(e) => setSponsor(e.target.value)} aria-label="Sponsor"><option value="">All sponsors</option>{sponsors.map((s) => <option key={s.name} value={s.name}>{s.name} ({s.total})</option>)}</KitSelect>
        <KitSelect value={version} onChange={(e) => setVersion(e.target.value)} aria-label="Version"><option value="">All versions</option>{versions.map(([v, n]) => <option key={v} value={v}>{v} ({n})</option>)}</KitSelect>
        {(q || st !== "all" || sponsor || version) && <Button variant="ghost" className="vx-clear" onClick={() => { setQ(""); setSt("all"); setSponsor(""); setVersion(""); }}>Clear</Button>}
      </div>
      <p className="vx-src">Score = 50% rounds not missed · 30% recency · 20% tenure. Rank is network-wide.</p>
      <div className="vx-scroll"><table className="vx-table">
        <thead><tr><th>#</th>{head("name", "Validator")}{head("sponsor", "Sponsor")}{head("score", "Score")}{head("rel", "Reliability")}{head("rounds", "Rounds")}{head("seen", "Last seen")}<th>Version</th>{head("created", "Joined")}<th /></tr></thead>
        <tbody>{shown.map((x) => <tr key={x.v.id}>
          <td className="vx-r">{x.rank}</td>
          <td><span className={`vx-st ${x.s}`} title={STATUS_LABEL[x.s]} />{x.v.name}</td>
          <td><Button variant="ghost" className="vx-link" onClick={() => setSponsor(x.v.sponsor)}>{x.v.sponsor}</Button></td>
          <td><span className="vx-score"><span className="vx-sb"><i style={{ width: `${x.score}%` }} /></span><b>{x.score}</b></span></td>
          <td>{fmt(x.rel * 100, 1)}%</td>
          <td>{fmt(x.v.last - x.v.first)}</td>
          <td>{ago(x.v.lastSeen, now)}</td>
          <td>{x.v.version ? <Button variant="ghost" className="vx-link" onClick={() => setVersion(x.v.version)}>{x.v.version}</Button> : "—"}</td>
          <td>{x.v.created}</td>
          <td><a className="vx-ext" href={`${LH}/validators/${encodeURIComponent(x.v.id)}`} target="_blank" rel="noreferrer" aria-label={`Open ${x.v.name} on Lighthouse`}>↗</a></td>
        </tr>)}{!shown.length && <tr><td colSpan={10} className="vx-empty">{vals.length ? "No validators match these filters." : "Loading validators…"}</td></tr>}</tbody>
      </table></div>
      <div className="vx-pager"><Button variant="ghost" disabled={page === 0} onClick={() => setPage(page - 1)}>← Prev</Button><span>Page {page + 1} of {pages}</span><Button variant="ghost" disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>Next →</Button></div>
    </section>
    <p className="vx-src vx-foot">Source: Canton Network MainNet data via Lighthouse (cantonloop.com). Activity windows are not uptime guarantees. Scores are CantonSignals' own composite, not an official rating.</p>
    </div>
    {tab === "economics" && <div id="economics-panel" role="tabpanel" aria-labelledby="economics-tab">
      <ValidatorEconomics price={price} superValidators={stats.total_sv} total={stats.total_validator ?? vals.length} rows={ranked.slice(0, 10).map((x) => ({ id: x.v.id, name: x.v.name, sponsor: x.v.sponsor, rank: x.rank, status: STATUS_LABEL[x.s] }))} />
      <p className="vx-src vx-foot">Illustrative model, not a forecast. Validator roster from Canton Network MainNet via Lighthouse (cantonloop.com). Data API: <code>/api/public/v2/validators</code>.</p>
    </div>}
  </div>;
}
