import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/site/PageHeader";
import { Input } from "@/components/ui/input";
import { KitSelect } from "@/components/ui/kit-select";
import { feedSlug } from "@/lib/feed-slug";
import { feedStamp } from "@/lib/feed-stamp";
import { useGovernance } from "@/network/data";
import { OUTCOME_LABEL, ago, dayLabel, pretty, stampLabel, type Proposal } from "@/network/model";
import type { SignalHit } from "../oracle/types";
import { Failed, Out, useNow } from "../ui";
import { CIP_REPO, type CipList } from "./cips";

const get = async <T,>(url: string, signal: AbortSignal): Promise<T> => {
  const r = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(25_000)]) });
  if (!r.ok) throw new Error(String(r.status));
  return (await r.json()) as T;
};
const once = { refetchOnWindowFocus: false, retry: 1, staleTime: 5 * 60_000 } as const;
const TONE: Record<string, string> = { executed: "good", rejected: "bad", in_progress: "warn" };
const detail = (p: Proposal) => `/network?view=governance&sel=${encodeURIComponent(`proposal~${p.id}`)}`;
/** Vote titles can carry a long party or contract ID; a short form is enough here, and the full record is one click away. */
const plain = (t: string) => t.replace(/::1220[0-9a-f]{20,}/gi, "").replace(/\b([0-9a-f]{8})[0-9a-f]{32,}\b/gi, "$1…");

export function GovernancePage() {
  return <main className="ap">
    <PageHeader as="header" className="page-head-inset" eyebrow="Markets & Chain" primary="Governance." secondary="Votes, proposals, news." lede="What Canton's super validators are deciding on the ledger, the improvement proposals behind it, and our coverage." />
    <div className="ap-stack"><Votes /><Cips /><Stories /></div>
  </main>;
}

function Votes() {
  const q = useGovernance(true), g = q.data, now = useNow(30_000), [size, setSize] = useState(10);
  if (q.isPending) return <section className="ap-panel"><h2>On-chain votes</h2><div className="ap-skel" aria-busy="true" /></section>;
  if (!g) return <section className="ap-panel"><h2>On-chain votes</h2><Failed retry={() => void q.refetch()}>Governance votes are not answering right now, and there is no earlier reading to show.</Failed></section>;
  const open = g.proposals.filter((p) => p.status === "in_progress").sort((a, b) => a.before.localeCompare(b.before)), closed = g.proposals.filter((p) => p.status !== "in_progress"), stamp = g.asOf.governance, running = open.filter((p) => !(Date.parse(p.before) <= now)).length, waiting = open.length - running;
  const votes = (p: Proposal) => `${p.yes} for, ${p.no} against${g.operators > 0 ? `, of ${g.operators}` : ""}`;
  return <section className="ap-panel"><div className="ap-head"><h2>On-chain votes</h2><span className="ap-fine">Read {stampLabel(stamp.at)}</span></div>
    {stamp.stale && <div className="ap-banner warn"><span>The data source is not answering. These votes are from {stampLabel(stamp.at)} and newer ones may exist.</span></div>}
    <h3>{running ? `${running} open ${running === 1 ? "vote" : "votes"}` : "No votes are open in this reading"}{waiting > 0 && `, ${waiting} awaiting a result`}</h3>
    {open.length > 0 && <ul className="ap-list">{open.map((p) => { const over = Date.parse(p.before) <= now; return <li key={p.id}><a href={detail(p)}>{plain(p.title)}</a>{p.reason && <p>{p.reason.length > 260 ? `${p.reason.slice(0, 260).replace(/\s+\S*$/, "")}…` : p.reason}</p>}<p className="ap-fine">{votes(p)}. Raised by {pretty(p.requester)}. {over ? `Voting closed ${stampLabel(p.before)}; result not recorded yet.` : `Closes ${stampLabel(p.before)}.`}{p.url && <> <Out href={p.url}>Announcement</Out></>}</p></li>; })}</ul>}
    <h3>Recent results</h3>
    {closed.length ? <><div className="ap-scroll" tabIndex={0} role="region" aria-label="Recent vote results"><table className="ap-table"><thead><tr><th scope="col">Proposal</th><th scope="col">Result</th><th scope="col">Votes</th><th scope="col" className="ap-hide">Raised</th></tr></thead><tbody>{closed.slice(0, size).map((p) => <tr key={p.id}><td><a className="ap-link" href={detail(p)}>{plain(p.title)}</a></td><td><span className={`ap-state ${TONE[p.status] ?? ""}`}>{OUTCOME_LABEL[p.status] ?? p.status}</span></td><td style={{ whiteSpace: "nowrap" }}>{p.yes} for, {p.no} against</td><td className="ap-hide" style={{ whiteSpace: "nowrap" }}>{dayLabel(p.created)}</td></tr>)}</tbody></table></div>
      <div className="ap-row">{size < closed.length && <button type="button" className="ap-btn" onClick={() => setSize(size + 20)}>Show more results</button>}<a className="ap-link ap-note" href="/network?view=governance">Charts and filters in Network</a></div></> : <p className="ap-note">No finished votes in this reading.</p>}
  </section>;
}

function Cips() {
  const q = useQuery({ queryKey: ["governance", "cips"], queryFn: ({ signal }) => get<CipList>("/api/public/cips", signal), ...once }), [find, setFind] = useState(""), [status, setStatus] = useState(""), [size, setSize] = useState(10);
  const d = q.data, words = find.toLowerCase().split(/\s+/).filter(Boolean), list = d?.cips.filter((c) => (!status || c.status === status) && words.every((w) => `${c.id} ${c.title} ${c.author} ${c.type}`.toLowerCase().includes(w))) ?? [];
  const counts = new Map<string, number>(); for (const c of d?.cips ?? []) counts.set(c.status, (counts.get(c.status) ?? 0) + 1);
  return <section className="ap-panel"><div className="ap-head"><h2>Canton Improvement Proposals</h2>{d && <span className="ap-fine">Read {stampLabel(d.readAt)}</span>}</div>
    <p className="ap-note">Titles and statuses as listed in the <Out href={CIP_REPO}>official public repository</Out>. Approved means the vote passed, not that the change is live.</p>
    {q.isPending ? <div className="ap-skel" aria-busy="true" /> : !d ? <Failed retry={() => void q.refetch()}>The proposal list did not load.</Failed> : <>
      {d.stale && <div className="ap-banner warn"><span>The repository is not answering. This copy is from {stampLabel(d.readAt)}, so a status may have changed.</span></div>}
      <div className="ap-search"><Input type="search" aria-label="Search proposals" placeholder="Search proposals" value={find} onChange={(e) => { setFind(e.target.value); setSize(10); }} /><KitSelect aria-label="Status" value={status} onChange={(e) => { setStatus(e.target.value); setSize(10); }}><option value="">All statuses ({d.cips.length})</option>{[...counts].sort((a, b) => b[1] - a[1]).map(([s, n]) => <option key={s} value={s}>{`${s} (${n})`}</option>)}</KitSelect></div>
      {list.length ? <div className="ap-scroll" tabIndex={0} role="region" aria-label="Canton Improvement Proposals"><table className="ap-table"><thead><tr><th scope="col">Number</th><th scope="col">Proposal</th><th scope="col">Status</th><th scope="col" className="ap-hide">Type</th></tr></thead><tbody>{list.slice(0, size).map((c) => <tr key={c.id}><td style={{ whiteSpace: "nowrap" }}>{c.url ? <Out href={c.url}>{c.id}</Out> : c.id}</td><td>{c.title}<div className="ap-fine">{c.author}</div></td><td>{c.status}</td><td className="ap-hide">{c.type}</td></tr>)}</tbody></table></div> : <p className="ap-note">No proposals match.</p>}
      {size < list.length && <div><button type="button" className="ap-btn" onClick={() => setSize(size + 20)}>Show more ({list.length - size} left)</button></div>}</>}
  </section>;
}

function Stories() {
  const q = useQuery({ queryKey: ["governance", "stories"], queryFn: ({ signal }) => get<{ items: SignalHit[] }>("/api/public/signal-search?topic=governance", signal), ...once }), [size, setSize] = useState(8), items = q.data?.items ?? [], now = useNow(60_000);
  return <section className="ap-panel"><h2>Governance in the Signal Feed</h2>
    {q.isPending ? <div className="ap-skel" aria-busy="true" /> : !q.data ? <Failed retry={() => void q.refetch()}>The Signal Feed is not answering right now.</Failed> : !items.length ? <p className="ap-note">No Canton governance stories are in the feed yet.</p> : <>
      <ul className="ap-list">{items.slice(0, size).map((s) => <li key={s.id}><a href={`/signals/${feedSlug(s.title)}`}>{s.title}</a>{s.description && <p>{s.description.length > 220 ? `${s.description.slice(0, 220).replace(/\s+\S*$/, "")}…` : s.description}</p>}<span className="ap-fine">{feedStamp(s.published_at)}{s.published_at ? ` (${ago(s.published_at, now)})` : ""}</span></li>)}</ul>
      {size < items.length && <div><button type="button" className="ap-btn" onClick={() => setSize(size + 12)}>Show more stories</button></div>}</>}
  </section>;
}
