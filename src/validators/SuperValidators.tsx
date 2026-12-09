import { useEffect, useMemo, useState } from "react";
import { Activity, ExternalLink, RefreshCw, Server } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { KitSelect } from "@/components/ui/kit-select";
import { NETWORKS, versionSummary, type Network, type NetworkObservation, type SvNode } from "./network-data";
import { sponsorRanking, type Validator } from "./validator-math";
import { MainnetOperators } from './NetworkActivity';
import { PageHeader } from "@/components/site/PageHeader";

const label = (network: Network) => ({ mainnet: "MainNet", testnet: "TestNet", devnet: "DevNet" })[network];
const number = (value: number) => value.toLocaleString("en-US", { maximumFractionDigits: 1 });

export function SuperValidators({ validators, now }: { validators: Validator[]; now: number }) {
  const [observations, setObservations] = useState<NetworkObservation[]>([]);
  const [network, setNetwork] = useState<Network>("testnet");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [selected, setSelected] = useState<SvNode | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sort, setSort] = useState<"name" | "version">("name");
  const refresh = async (signal?: AbortSignal) => {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/public/validator-network", { signal: signal ?? AbortSignal.timeout(12000) });
      if (!response.ok) throw new Error("Source unavailable");
      const data = await response.json() as { networks: NetworkObservation[] };
      if (signal?.aborted) return;
      setObservations(data.networks);
      if (data.networks.some((n) => n.stale)) setError("Some official sources could not refresh. Dated observations remain visible.");
    } catch { if (!signal?.aborted) setError("Official refresh unavailable. Last observations remain visible."); }
    finally { if (!signal?.aborted) setLoading(false); }
  };
  useEffect(() => {
    const controller = new AbortController();
    fetch("/canton/data/super-validators-startup.json", { signal: controller.signal }).then((r) => r.json()).then((data: NetworkObservation[]) => { if (!controller.signal.aborted) setObservations((current) => current.length ? current : data); }).catch(() => {});
    void refresh(controller.signal);
    const timer = setInterval(() => { void refresh(controller.signal); }, 300_000);
    return () => { controller.abort(); clearInterval(timer); };
  }, []);
  const current = observations.find((o) => o.network === network);
  const summary = current ? versionSummary(current) : null;
  const sponsors = useMemo(() => sponsorRanking(validators, now), [validators, Math.floor(now / 60_000)]);
  const rows = useMemo(() => (current?.nodes ?? []).filter((node) => node.name.toLowerCase().includes(query.trim().toLowerCase()) && (filter === "all" || (filter === "aligned" ? node.version === current?.deployment.sv?.version : node.version !== current?.deployment.sv?.version))).sort((a, b) => (sort === "version" ? a.version.localeCompare(b.version, undefined, { numeric: true }) : 0) || a.name.localeCompare(b.name)), [current, query, filter, sort]);
  const changeNetwork = (value: Network) => { setNetwork(value); setSelected(null); setFilter("all"); };

  return <div className="sv-dashboard">
    <header className="vx-head"><PageHeader as="div" className="page-head-inset" eyebrow="Global Synchronizer" primary="Super Validators." secondary="MainNet, TestNet, DevNet." lede="Official deployment observations across MainNet, TestNet and DevNet." /><Button variant="outline" size="sm" disabled={loading} onClick={() => { void refresh(); }}><RefreshCw className={loading ? "animate-spin" : ""} />{loading ? "Refreshing" : "Refresh"}</Button></header>
    {error && <p className="sv-notice" role="status">{error}</p>}
    <div className="sv-network-grid" aria-label="Network comparison">{NETWORKS.map((n) => {
      const observation = observations.find((o) => o.network === n);
      const metrics = observation ? versionSummary(observation) : null;
      return <Button variant="ghost" key={n} className={`sv-network ${network === n ? "selected" : ""}`} onClick={() => changeNetwork(n)} aria-pressed={network === n}>
        <span className="sv-network-title"><Server size={18} />{label(n)}<span className="sv-observed">{observation?.stale ? "Snapshot" : observation ? "Observed" : "Loading"}</span></span>
        <span className="sv-network-total">{metrics?.total ?? "—"}<small>Super Validator nodes</small></span>
        <span className="sv-network-meta">SV {observation?.deployment.sv?.version ?? "—"} · {metrics?.alignment == null ? "—" : `${number(metrics.alignment)}%`} version alignment</span>
      </Button>;
    })}</div>
    <div className="sv-section-title"><h2>{label(network)} status analytics</h2><span>{current?.capturedAt ? `${current.stale ? "Snapshot" : "Observed"} · ${new Date(current.capturedAt).toLocaleString("en-US", { timeZone: "UTC" })} UTC` : "Awaiting source observation"}</span></div>
    <section className="vx-grid">
      <article className="vx-card"><h2>Deployment version alignment</h2><div className="sv-alignment"><svg viewBox="0 0 120 120" role="img" aria-label={`${summary?.alignment ?? 0}% reported deployment version alignment`}><circle className="sv-ring-base" cx="60" cy="60" r="48" /><circle className="sv-ring-value" cx="60" cy="60" r="48" pathLength="100" strokeDasharray={`${summary?.alignment ?? 0} 100`} /><text x="60" y="62">{summary?.alignment == null ? "—" : `${number(summary.alignment)}%`}</text></svg><div><b>{summary?.aligned ?? "—"} / {summary?.total ?? "—"}</b><p>Nodes on SV {current?.deployment.sv?.version ?? "—"}</p><Button variant="link" size="sm" onClick={() => setFilter(filter === "different" ? "all" : "different")}>{summary?.different ?? 0} different versions</Button></div></div><p className="vx-src">Reported versions are not uptime measurements or proof of consensus health.</p></article>
      <article className="vx-card"><h2>Synchronizer deployment</h2><dl className="sv-facts"><div><dt>Current version</dt><dd>{current?.deployment.synchronizer?.current?.version ?? "—"}</dd></div><div><dt>Deployment serial</dt><dd>{current?.deployment.synchronizer?.current?.serial_id ?? "—"}</dd></div><div><dt>Migration ID</dt><dd>{current?.deployment.sv?.migration_id ?? "—"}</dd></div><div><dt>Legacy version</dt><dd>{current?.deployment.synchronizer?.legacy?.version ?? "None reported"}</dd></div><div><dt>Successor version</dt><dd>{current?.deployment.synchronizer?.successor?.version ?? "None reported"}</dd></div></dl></article>
      <article className="vx-card"><h2>Version distribution</h2><div className="sv-versions">{summary?.versions.map(([version, count]) => <div key={version}><span>v{version}</span><b>{count} nodes</b><progress max={Math.max(1, summary.total)} value={count} aria-label={`Version ${version}: ${count} nodes`} /></div>)}</div><p className="vx-src">Source: Canton Foundation deployment and Scan-version feeds.</p><Button asChild variant="link" size="sm"><a href={`https://canton.foundation/sv-network-status-2/#${network}`} target="_blank" rel="noreferrer">Official network status <ExternalLink /></a></Button></article>
    </section>
    <section className="vx-card vx-table-card"><div className="vx-tools"><h2>Super Validator nodes <small>{rows.length} of {summary?.total ?? 0}</small></h2><Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search Super Validators…" aria-label="Search Super Validators" /><KitSelect aria-label="Super Validator version status" value={filter} onChange={(e) => setFilter(e.target.value)}><option value="all">All versions</option><option value="aligned">Deployment aligned</option><option value="different">Different version</option></KitSelect><KitSelect aria-label="Sort Super Validators" value={sort} onChange={(e) => setSort(e.target.value === "version" ? "version" : "name")}><option value="name">Name A–Z</option><option value="version">Version</option></KitSelect></div>
      <div className="vx-scroll"><table className="vx-table sv-table"><thead><tr><th>Super Validator</th><th>Reported version</th><th>Deployment alignment</th>{network === "mainnet" && <th>Sponsored validators</th>}<th>Scan</th></tr></thead><tbody>{rows.map((node) => <tr key={node.name} className={selected?.name === node.name ? "sv-selected-row" : ""}><td><Button variant="link" className="sv-name" onClick={() => setSelected(node)}>{node.name}</Button></td><td>{node.version}</td><td>{current?.deployment.sv?.version ? node.version === current.deployment.sv.version ? "Aligned" : "Different version" : "Unknown"}</td>{network === "mainnet" && <td>{sponsors.find((s) => s.name === node.name)?.total ?? "Not matched"}</td>}<td><Button asChild variant="ghost" size="icon"><a href={node.scanUrl} target="_blank" rel="noreferrer" aria-label={`Open ${node.name} Scan`}><ExternalLink /></a></Button></td></tr>)}{!rows.length && <tr><td colSpan={5} className="vx-empty">{current ? "No nodes match these filters." : "Loading official observations…"}</td></tr>}</tbody></table></div>
    </section>
    {selected && <section className="sv-detail" aria-label="Selected Super Validator"><div className="sv-section-title"><h2><Activity size={18} />{selected.name}</h2><Button variant="ghost" size="sm" onClick={() => setSelected(null)}>Close</Button></div><div className="sv-detail-networks">{observations.map((o) => { const match = o.nodes.find((n) => n.name === selected.name); return <div key={o.network}><span>{label(o.network)}</span><b>{match ? `Version ${match.version}` : "Not listed"}</b><small>{o.stale ? "Dated snapshot" : "Official observation"}</small></div>; })}</div><Button asChild variant="link"><a href={selected.scanUrl} target="_blank" rel="noreferrer">Open {label(network)} Scan <ExternalLink /></a></Button></section>}
    {network === 'mainnet' && <MainnetOperators />}
    <p className="vx-src vx-foot">Network totals are kept separate. Standard-validator activity is MainNet-only; TestNet and DevNet figures are not added to production totals. Refresh interval: five minutes.</p>
  </div>;
}