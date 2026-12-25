import { useMemo, useState, type ReactNode } from "react";
import { compareVersion } from "@/validators/validator-math";
import { Bars, Card, Columns, Failed, Line, Loading, Older, type Col } from "./charts";
import { NetworkMap } from "./NetworkMap";
import { useEconomy, useGovernance, usePulse, useTransfers } from "./data";
import {
  FUNCTIONS, OUTCOME_LABEL, SELF, SIZES, SIZE_LABEL, STATUSES, STATUS_LABEL, ago, compact, countBy, dayLabel, filterGrants, filterProposals, filterTransfers, filterValidators, monthLabel, num, pct, plainAction, plainChoice, pretty, short, sizeOf, stampLabel, sumBy, windowDays,
  type Core, type NetState, type Patch, type SelKind, type Transfer, type V,
} from "./model";

export type ViewProps = { core: Core; all: V[]; s: NetState; now: number; go: (p: Patch) => void };
const open = (kind: SelKind, id: string): Patch => ({ sel: { kind, id } });
const flip = <T,>(current: T | undefined, next: T) => (current === next ? null : next);

export function Table<T>({ rows, cols, onRow, rowLabel, empty, size = 25, caption }: {
  rows: T[]; cols: { head: string; cell: (r: T) => ReactNode; sort?: (a: T, b: T) => number; right?: boolean; hide?: boolean }[]; onRow: (r: T) => void; rowLabel: (r: T) => string; empty: string; size?: number; caption: string;
}) {
  const [by, setBy] = useState<{ i: number; down: boolean } | null>(null), [page, setPage] = useState(0);
  const sorted = useMemo(() => { const f = by && cols[by.i]?.sort; return f ? [...rows].sort((a, b) => (by.down ? f(b, a) : f(a, b))) : rows; }, [rows, by]); // eslint-disable-line react-hooks/exhaustive-deps -- column sorters are constant
  const pages = Math.max(1, Math.ceil(sorted.length / size)), at = Math.min(page, pages - 1);
  if (!rows.length) return <p className="nx-empty">{empty}</p>;
  return <>
    <div className="nx-scroll" tabIndex={0} role="region" aria-label={caption}><table className="nx-table"><caption className="sr-only">{caption}</caption>
      <thead><tr>{cols.map((c, i) => <th key={c.head} scope="col" className={`${c.right ? "r" : ""}${c.hide ? " h" : ""}`} aria-sort={by?.i === i ? (by.down ? "descending" : "ascending") : undefined}>
        {c.sort ? <button type="button" onClick={() => { setBy({ i, down: by?.i === i ? !by.down : true }); setPage(0); }}>{c.head}<span aria-hidden="true">{by?.i === i ? (by.down ? " ↓" : " ↑") : ""}</span></button> : c.head}</th>)}</tr></thead>
      <tbody>{sorted.slice(at * size, (at + 1) * size).map((r, k) => <tr key={k} onClick={() => onRow(r)}>{cols.map((c, i) => <td key={c.head} className={`${c.right ? "r" : ""}${c.hide ? " h" : ""}`}>{i === 0 ? <button type="button" aria-label={`Open ${rowLabel(r)}`} onClick={(e) => { e.stopPropagation(); onRow(r); }}>{c.cell(r)}</button> : c.cell(r)}</td>)}</tr>)}</tbody>
    </table></div>
    {pages > 1 && <div className="nx-pager"><button type="button" className="nx-btn" disabled={!at} onClick={() => setPage(at - 1)}>Previous</button><span>Page {at + 1} of {pages}</span><button type="button" className="nx-btn" disabled={at >= pages - 1} onClick={() => setPage(at + 1)}>Next</button></div>}
  </>;
}

const cohorts = (list: V[]): Col[] => {
  const by = new Map(countBy(list, (v) => v.created.slice(0, 7)).map((g) => [g.key, g.value])), keys = [...by.keys()].filter(Boolean).sort(), out: Col[] = [];
  if (!keys.length) return out;
  for (let d = new Date(`${keys[0]}-15T00:00:00Z`); d.toISOString().slice(0, 7) <= keys.at(-1)!; d.setUTCMonth(d.getUTCMonth() + 1)) { const k = d.toISOString().slice(0, 7); out.push({ key: k, label: monthLabel(k), value: by.get(k) ?? 0 }); }
  return out;
};
const DATE_NOTE = "Licences still on record, by the month on each. Over 200 were written in one batch on Jul 6, 2025, so that month is not a wave of new validators.";
const sponsorGroups = (list: V[]) => countBy(list, (v) => (v.self ? SELF : v.sponsor), (k) => (k === SELF ? "Self-sponsored" : pretty(k)));

export function MapView({ all, s, go }: ViewProps) {
  const shown = useMemo(() => filterValidators(all, s), [all, s]), bySponsor = useMemo(() => sponsorGroups(filterValidators(all, s, "op")), [all, s]);
  return <div className="nx-grid">
    <section className="nx-card nx-mapcard"><h2>Every validator licence on MainNet</h2>
      <p className="nx-note">Each dot is one licence. Its sector is the sponsor, and newer licences sit further out. The bright ring is a batch of over 200 re-dated together in July 2025. Select a dot to open it, or the outer band to filter by sponsor.</p>
      <NetworkMap all={all} shown={shown} selected={s.sel?.kind === "validator" ? s.sel.id : undefined} onSelect={(id) => go(open("validator", id))} onSector={(op) => go({ op: flip(s.op, op) })} />
    </section>
    <div className="nx-stackcol">
      <Card title="Sponsors"><Bars groups={bySponsor} selected={s.op} onPick={(op) => go({ op: flip(s.op, op) })} limit={7} /></Card>
      <Card title="Last seen active"><StatusBars all={all} s={s} go={go} /></Card>
    </div>
    <Card title="Licences by date" note={DATE_NOTE} wide>
      <Columns cols={cohorts(filterValidators(all, s, "joined"))} label="Licences by month dated" unit="licences" selected={s.joined} onPick={(joined) => go({ joined: flip(s.joined, joined) })} height={150} />
    </Card>
  </div>;
}
function StatusBars({ all, s, go }: Pick<ViewProps, "all" | "s" | "go">) {
  const by = new Map(countBy(filterValidators(all, s, "status"), (v) => v.status).map((g) => [g.key, g.value]));
  return <Bars groups={STATUSES.map((k) => ({ key: k, label: STATUS_LABEL[k], value: by.get(k) ?? 0 }))} selected={s.status} onPick={(k) => go({ status: flip(s.status, k as V["status"]) })} />;
}

export function ActivityView({ core, s, now, go }: ViewProps) {
  const { query, updates } = usePulse(true), days = windowDays(core.days, s.days), shown = updates.filter((u) => !s.fn || u.fn === s.fn);
  const rounds = [...core.rounds].reverse(), pts = (f: (r: Core["rounds"][number]) => number) => rounds.map((r) => ({ key: String(r.round), label: `Round ${num(r.round)}, ${stampLabel(r.openAt)}`, value: f(r) }));
  const pickRound = (id: string) => go(open("round", id)), cc = (n: number) => `${n < 0.01 ? n.toPrecision(3) : num(n, 3)} CC`;
  return <div className="nx-grid">
    <Card title="Transactions a day" note={`Counted by the network's public scan. Data as of ${stampLabel(core.asOf.history.at)}. Select a day to compare it with the days around it.`} wide>
      <Columns cols={days.map((d, i) => ({ key: d.day, label: dayLabel(d.day), tick: dayLabel(d.day).replace(/, \d{4}$/, ""), value: d.tx, partial: i === days.length - 1 }))} label="Transactions a day" unit="transactions" selected={s.sel?.kind === "day" ? s.sel.id : undefined} onPick={(d) => go(open("day", d))} height={230} />
    </Card>
    <Card title="What the ledger is doing" note={updates.length ? `A sample of ${num(updates.length)} public updates, from ${stampLabel(updates.at(-1)!.at)} to ${stampLabel(updates[0]!.at)}. It grows while this view is open. It is not a daily total.` : undefined}>
      {query.isPending ? <Loading label="Reading the newest updates" /> : query.isError && !updates.length ? <Failed what="The live sample" retry={() => void query.refetch()} /> :
        <Bars groups={countBy(updates, (u) => u.fn, (k) => FUNCTIONS[k as keyof typeof FUNCTIONS].label)} selected={s.fn} onPick={(k) => go({ fn: flip(s.fn, k as NonNullable<NetState["fn"]>) })} empty="No updates seen yet." />}
    </Card>
    <Card title={s.fn ? `Newest updates: ${FUNCTIONS[s.fn].label.toLowerCase()}` : "Newest updates"} note={s.fn ? FUNCTIONS[s.fn].about : "Open one to see every step it took on the ledger."}>
      {!query.isPending && <ul className="nx-list">{shown.slice(0, 12).map((u) => <li key={u.id}><button type="button" onClick={() => go(open("update", u.id))}><b>{plainChoice(u.choice)}</b><span>{num(u.count)} {u.count === 1 ? "step" : "steps"}</span><span>{ago(u.at, now)}</span></button></li>)}</ul>}
      {!query.isPending && !shown.length && <p className="nx-empty">None in the sample yet. New updates are added every 30 seconds.</p>}
    </Card>
    <Card title={`Reward rounds, newest ${num(rounds.length)}`} note="Each round lasts about ten minutes and sets how much Canton Coin one coupon earns. Select a point to open its round." wide>
      <div className="nx-multiples">
        <div><h4>App coupons claimed</h4><Line points={pts((r) => r.coupons)} label="App coupons claimed by round" format={(n) => compact(n)} onPick={pickRound} /></div>
        <div><h4>Paid per featured app coupon</h4><Line points={pts((r) => r.featured)} label="Canton Coin per featured app coupon, by round" format={cc} onPick={pickRound} /></div>
        <div><h4>Paid per validator coupon</h4><Line points={pts((r) => r.validator)} label="Canton Coin per validator coupon, by round" format={cc} onPick={pickRound} /></div>
        <div><h4>Paid per super validator coupon</h4><Line points={pts((r) => r.sv)} label="Canton Coin per super validator coupon, by round" format={cc} onPick={pickRound} /></div>
      </div>
    </Card>
  </div>;
}

/** Ribbon width is proportional to Canton Coin sent. */
function Flow({ rows, onParty }: { rows: Transfer[]; onParty: (id: string) => void }) {
  const N = 7, H = 34, OTHER = "~other";
  const side = (f: (t: Transfer) => string) => { const g = sumBy(rows, f, (t) => t.amount), top = g.slice(0, N), rest = g.slice(N); return [...top.map((x) => ({ ...x, label: short(x.key) })), ...(rest.length ? [{ key: OTHER, label: `${num(rest.length)} others`, value: rest.reduce((a, x) => a + x.value, 0) }] : [])]; };
  const from = side((t) => t.from), to = side((t) => t.to), li = new Map(from.map((x, i) => [x.key, i])), ri = new Map(to.map((x, i) => [x.key, i]));
  const links = sumBy(rows, (t) => `${li.get(t.from) ?? from.length - 1}|${ri.get(t.to) ?? to.length - 1}`, (t) => t.amount), max = links[0]?.value ?? 1, h = Math.max(from.length, to.length) * H;
  const col = (list: typeof from, name: string) => <ul className={name}>{list.map((x) => <li key={x.key} style={{ height: H }}>{x.key === OTHER ? <span>{x.label}<small>{compact(x.value)} CC</small></span> : <button type="button" title={x.key} onClick={() => onParty(x.key)}>{x.label}<small>{compact(x.value)} CC</small></button>}</li>)}</ul>;
  return <div className="nx-flow"><h4>Senders</h4><h4>Receivers</h4>{col(from, "l")}
    <svg viewBox={`0 0 100 ${h}`} preserveAspectRatio="none" style={{ height: h }} aria-hidden="true">{links.map((l) => { const [a, b] = l.key.split("|").map(Number), y1 = (a! + 0.5) * H, y2 = (b! + 0.5) * H; return <path key={l.key} d={`M0 ${y1}C50 ${y1} 50 ${y2} 100 ${y2}`} strokeWidth={Math.max(1, (l.value / max) * 26)} />; })}</svg>
    {col(to, "r")}</div>;
}
export function TransfersView({ s, now, go }: ViewProps) {
  const q = useTransfers(true), rows = useMemo(() => q.data?.pages.flatMap((p) => p.rows) ?? [], [q.data]), shown = useMemo(() => filterTransfers(rows, s), [rows, s]);
  if (q.isPending) return <Loading label="Reading the newest transfers" tall />;
  if (q.isError && !rows.length) return <Failed what="Transfers" retry={() => void q.refetch()} />;
  const bands = new Map(countBy(filterTransfers(rows, { ...s, size: undefined } as unknown as NetState), (t) => sizeOf(t.amount)).map((g) => [g.key, g.value])), total = shown.reduce((a, t) => a + t.amount, 0);
  return <div className="nx-grid">
    <Card wide title="Who is sending Canton Coin to whom" note={<>{num(shown.length)} of the {num(rows.length)} newest public transfers loaded, moving {compact(total)} CC{rows.length ? `, from ${stampLabel(rows.at(-1)!.at)} to ${stampLabel(rows[0]!.at)}` : ""}. Wider ribbons carry more. Private transfers are not visible to anyone outside them.</>}>
      {shown.length ? <Flow rows={shown} onParty={(party) => go({ party: flip(s.party, party) })} /> : <p className="nx-empty">None of the loaded transfers match. Load older ones or remove a filter.</p>}
      <div className="nx-more">{q.hasNextPage && <button type="button" className="nx-btn" disabled={q.isFetchingNextPage} onClick={() => void q.fetchNextPage()}>{q.isFetchingNextPage ? "Loading" : "Load 100 older"}</button>}{q.isFetchNextPageError && <span role="alert">Older transfers did not load. Try again in a moment.</span>}</div>
    </Card>
    <Card title="Transfer size"><Bars groups={SIZES.map((k) => ({ key: k, label: SIZE_LABEL[k], value: bands.get(k) ?? 0 }))} selected={s.size} onPick={(k) => go({ size: flip(s.size, k as NonNullable<NetState["size"]>) })} /></Card>
    <Card title="Busiest receivers" note="By number of payments received."><Bars groups={countBy(shown, (t) => t.to, short)} onPick={(k) => go({ party: flip(s.party, k) })} selected={s.party} limit={6} /></Card>
    <Card title="Transfers" wide><Table caption="Transfers" rows={shown} rowLabel={(t) => `transfer ${t.id}`} empty="No transfers to list." onRow={(t) => go(open("transfer", String(t.id)))} cols={[
      { head: "Amount (CC)", cell: (t) => num(t.amount, t.amount < 1 ? 6 : 2), sort: (a, b) => a.amount - b.amount, right: true }, { head: "From", cell: (t) => short(t.from) }, { head: "To", cell: (t) => short(t.to) },
      { head: "When", cell: (t) => ago(t.at, now), sort: (a, b) => a.at.localeCompare(b.at) }]} /></Card>
  </div>;
}

export function ValidatorsView({ core, all, s, now, go }: ViewProps) {
  const shown = useMemo(() => filterValidators(all, s), [all, s]);
  return <div className="nx-grid">
    <Card title="Last seen active" note={`Measured at ${stampLabel(core.asOf.validators.at)}.`}><StatusBars all={all} s={s} go={go} /></Card>
    <Card title="Software version" note={`The network's current release is ${core.totals.version}.`}><Bars groups={countBy(filterValidators(all, s, "version"), (v) => v.version || "none", (k) => (k === "none" ? "Not reported" : k))} selected={s.version} onPick={(k) => go({ version: flip(s.version, k) })} limit={6} /></Card>
    <Card title="Licences by date" note={DATE_NOTE} wide><Columns cols={cohorts(filterValidators(all, s, "joined"))} label="Licences by month dated" unit="licences" selected={s.joined} onPick={(joined) => go({ joined: flip(s.joined, joined) })} height={150} /></Card>
    <Card title={`${num(shown.length)} validator ${shown.length === 1 ? "licence" : "licences"}`} wide><Table caption="Validator licences" rows={shown} rowLabel={(v) => v.name} empty="No licences match. Remove a filter to widen the list." onRow={(v) => go(open("validator", v.id))} cols={[
      { head: "Validator", cell: (v) => v.name, sort: (a, b) => a.name.localeCompare(b.name) }, { head: "Sponsor", cell: (v) => (v.self ? "Self" : pretty(v.sponsor)), sort: (a, b) => a.sponsor.localeCompare(b.sponsor), hide: true },
      { head: "Version", cell: (v) => v.version || "—", sort: (a, b) => compareVersion(a.version || "0", b.version || "0") }, { head: "Licence date", cell: (v) => dayLabel(v.created), sort: (a, b) => a.created.localeCompare(b.created), hide: true },
      { head: "Last seen", cell: (v) => ago(v.lastSeen, now), sort: (a, b) => a.lastSeen.localeCompare(b.lastSeen) }]} /></Card>
  </div>;
}

export function OperatorsView({ all, s, go }: ViewProps) {
  const q = useEconomy(true);
  if (q.isPending) return <Loading label="Reading super validator rewards" tall />;
  if (q.isError) return <Failed what="Super validator data" retry={() => void q.refetch()} />;
  const e = q.data, find = (s.q ?? "").toLowerCase(), lic = new Map(sponsorGroups(filterValidators(all, { ...s, op: undefined, q: undefined } as unknown as NetState)).map((g) => [g.key, g.value]));
  const rows = e.rewards30.filter((r) => (!s.op || r.name === s.op) && (!find || r.name.toLowerCase().includes(find) || r.beneficiaries.some((b) => b.name.toLowerCase().includes(find)))).map((r) => ({ name: r.name, month: r.amount, week: e.rewards7.find((x) => x.name === r.name)?.amount ?? NaN, parties: r.beneficiaries.length, licences: lic.get(r.name) ?? 0, weight: e.operators.filter((o) => o.name === r.name || o.hostedOn === r.name).reduce((a, o) => a + o.weight, 0) }));
  const total = e.rewards30.reduce((a, r) => a + r.amount, 0), parties = rows.length === 1 ? e.rewards30.find((r) => r.name === rows[0]!.name)!.beneficiaries : e.rewards30.filter((r) => rows.some((x) => x.name === r.name)).flatMap((r) => r.beneficiaries);
  const show = (id: string) => go(open("operator", id));
  return <div className="nx-grid"><Older asOf={e.asOf} />
    <Card title="Rewards in the last 30 days" note={`Canton Coin issued to each super validator node. As of ${stampLabel(e.asOf.rewards.at)}.`}><Bars groups={rows.map((r) => ({ key: r.name, label: pretty(r.name), value: r.month }))} total={total} format={(n) => `${compact(n)} CC`} onPick={show} selected={s.sel?.kind === "operator" ? s.sel.id : undefined} limit={13} /></Card>
    <Card title="Who the rewards are shared with" note="Reward parties hosted on these nodes, over 30 days."><Bars groups={sumBy(parties, (b) => b.name, (b) => b.amount, pretty)} format={(n) => `${compact(n)} CC`} limit={13} /></Card>
    <Card title={`${num(rows.length)} super validator ${rows.length === 1 ? "node" : "nodes"}`} wide note="Weight is the node's own reward weight plus that of every reward party it hosts. Licences respect the status, version and month filters."><Table caption="Super validator nodes" rows={rows} rowLabel={(r) => pretty(r.name)} empty="No node matches. Remove a filter." onRow={(r) => show(r.name)} cols={[
      { head: "Node", cell: (r) => pretty(r.name), sort: (a, b) => a.name.localeCompare(b.name) }, { head: "Weight", cell: (r) => num(r.weight), sort: (a, b) => a.weight - b.weight, right: true, hide: true }, { head: "30 days (CC)", cell: (r) => compact(r.month), sort: (a, b) => a.month - b.month, right: true },
      { head: "7 days (CC)", cell: (r) => compact(r.week), sort: (a, b) => a.week - b.week, right: true, hide: true }, { head: "Reward parties", cell: (r) => num(r.parties), sort: (a, b) => a.parties - b.parties, right: true, hide: true }, { head: "Licences sponsored", cell: (r) => num(r.licences), sort: (a, b) => a.licences - b.licences, right: true }]} /></Card>
  </div>;
}

const VOTE_TONE: Record<string, string> = { executed: "var(--good)", expired: "var(--ink3)", rejected: "var(--bad)", in_progress: "var(--ink)" };
export function GovernanceView({ s, now, go }: ViewProps) {
  const q = useGovernance(true), g = q.data;
  const rows = useMemo(() => (g ? filterProposals(g.proposals, s, now) : []), [g, s, now]);
  if (q.isPending) return <Loading label="Reading governance votes" tall />;
  if (!g) return <Failed what="Governance votes" retry={() => void q.refetch()} />;
  const unit = s.days <= 30 ? 10 : 7, months = countBy(rows, (p) => p.created.slice(0, unit)).map((x) => x.key).sort(), kinds = ["executed", "expired", "rejected", "in_progress"];
  return <div className="nx-grid"><Older asOf={g.asOf} />
    <Card title={`Proposals by ${unit === 10 ? "day" : "month"} and outcome`} note={`${num(rows.length)} of ${num(g.proposals.length)} proposals on record. As of ${stampLabel(g.asOf.governance.at)}.`} wide>
      <Columns cols={months.map((m) => { const inM = rows.filter((p) => p.created.startsWith(m)); return { key: m, label: unit === 10 ? dayLabel(m) : monthLabel(m), value: inM.length, parts: kinds.map((k) => ({ name: OUTCOME_LABEL[k]!, value: inM.filter((p) => p.status === k).length, tone: VOTE_TONE[k]! })) }; })} label="Proposals over time by outcome" unit="proposals" height={190} />
      <div className="nx-legend">{kinds.map((k) => <span key={k}><i className="nx-key" style={{ background: VOTE_TONE[k] }} />{OUTCOME_LABEL[k]}</span>)}</div>
    </Card>
    <Card title="Outcome"><Bars groups={countBy(filterProposals(g.proposals, s, now, "outcome"), (p) => p.status, (k) => OUTCOME_LABEL[k] ?? k)} selected={s.outcome} onPick={(k) => go({ outcome: flip(s.outcome, k) })} /></Card>
    <Card title="What was asked for"><Bars groups={countBy(filterProposals(g.proposals, s, now, "action"), (p) => p.action, plainAction)} selected={s.action} onPick={(k) => go({ action: flip(s.action, k) })} limit={6} /></Card>
    <Card title="Raised by"><Bars groups={countBy(filterProposals(g.proposals, s, now, "op"), (p) => p.requester, pretty)} selected={s.op} onPick={(k) => go({ op: flip(s.op, k) })} limit={6} /></Card>
    <Card title="Proposals" wide><Table caption="Governance proposals" rows={rows} rowLabel={(p) => p.title} empty="No proposals match. Remove a filter or widen the dates." onRow={(p) => go(open("proposal", p.id))} cols={[
      { head: "Proposal", cell: (p) => <span className="nx-clip">{p.title}</span> }, { head: "Raised by", cell: (p) => pretty(p.requester), sort: (a, b) => a.requester.localeCompare(b.requester), hide: true }, { head: "Votes", cell: (p) => `${p.yes} for, ${p.no} against`, sort: (a, b) => a.yes - b.yes, hide: true },
      { head: "Outcome", cell: (p) => <><i className="nx-key" style={{ background: VOTE_TONE[p.status] }} />{OUTCOME_LABEL[p.status] ?? p.status}</>, sort: (a, b) => a.status.localeCompare(b.status) }, { head: "Raised", cell: (p) => dayLabel(p.created), sort: (a, b) => a.created.localeCompare(b.created) }]} /></Card>
  </div>;
}

export function EconomyView({ core, s, now, go }: ViewProps) {
  const q = useEconomy(true);
  if (q.isPending) return <Loading label="Reading rewards and the development fund" tall />;
  if (q.isError) return <Failed what="Rewards and fund data" retry={() => void q.refetch()} />;
  const e = q.data, f = e.fund, find = (s.q ?? "").toLowerCase(), t = core.totals;
  const grants = filterGrants(e.grants, s, now), ben = e.beneficiaries.filter((b) => !find || b.party.toLowerCase().includes(find)), nodes = e.rewards30.filter((r) => (!s.op || r.name === s.op) && (!find || r.name.toLowerCase().includes(find)));
  return <div className="nx-grid"><Older asOf={e.asOf} />
    <Card title="Development fund" note={`As of ${stampLabel(e.asOf.fund.at)}. Dollar values use the current Canton Coin price of $${t.price.toFixed(4)}.`} wide>
      <dl className="nx-facts big"><div><dt>In the fund</dt><dd>{compact(f.total)} CC<small>${compact(f.total * t.price)}</small></dd></div><div><dt>Allocated</dt><dd>{compact(f.allocated)} CC<small>{pct((f.allocated / f.total) * 100)} of the fund</small></dd></div><div><dt>Minted</dt><dd>{compact(f.minted)} CC<small>{pct((f.minted / f.allocated) * 100)} of what was allocated</small></dd></div><div><dt>Beneficiaries</dt><dd>{num(f.beneficiaries)}</dd></div></dl>
      <div className="nx-meter" role="img" aria-label={`${pct((f.minted / f.total) * 100)} minted, ${pct(((f.allocated - f.minted) / f.total) * 100)} allocated but not minted, the rest unallocated`}><i style={{ width: `${(f.minted / f.total) * 100}%` }} /><i className="part" style={{ width: `${(Math.max(0, f.allocated - f.minted) / f.total) * 100}%` }} /></div>
      <div className="nx-legend"><span><i className="nx-key a" />Minted</span><span><i className="nx-key b" />Allocated, not yet minted</span><span><i className="nx-key c" />Unallocated</span></div>
    </Card>
    <Card title="Fund allocations by beneficiary" note="Select one to see its grants."><Bars groups={ben.map((b) => ({ key: b.party, label: short(b.party), value: b.total })).sort((a, b) => b.value - a.value)} total={f.allocated} format={(n) => `${compact(n)} CC`} selected={s.party} onPick={(k) => go({ party: flip(s.party, k) })} /></Card>
    <Card title="Super validator rewards, 30 days" note="Select one to see who shares it."><Bars groups={nodes.map((r) => ({ key: r.name, label: pretty(r.name), value: r.amount }))} total={e.rewards30.reduce((a, r) => a + r.amount, 0)} format={(n) => `${compact(n)} CC`} onPick={(k) => go(open("operator", k))} /></Card>
    <Card title="Grants" wide note={`${num(grants.length)} of the ${num(e.grants.length)} ${e.moreGrants ? "newest grant records loaded; older ones exist" : "grant records"}.`}><Table caption="Development fund grants" rows={grants} rowLabel={(g) => `grant to ${short(g.party)}`} empty="No grants match. Remove a filter or widen the dates." onRow={(g) => go(open("grant", String(g.id)))} size={15} cols={[
      { head: "Beneficiary", cell: (g) => short(g.party), sort: (a, b) => a.party.localeCompare(b.party) }, { head: "Amount (CC)", cell: (g) => compact(g.amount), sort: (a, b) => a.amount - b.amount, right: true }, { head: "For", cell: (g) => <span className="nx-clip">{g.reason || "No reason given"}</span>, hide: true }, { head: "Status", cell: (g) => g.status, hide: true }, { head: "Date", cell: (g) => dayLabel(g.at), sort: (a, b) => a.at.localeCompare(b.at) }]} /></Card>
  </div>;
}

