import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { Bars, Failed, Loading } from "./charts";
import { useEconomy, useGovernance, useLookup, usePulse, useRegistry, useTransfers } from "./data";
import { KIND_LABEL } from "./Ecosystem";
import { BATCH_DAY, FUNCTIONS, LAST_COUNTED_ROUND, OUTCOME_LABEL, SELF, SIZE_LABEL, STATUSES, STATUS_LABEL, STATUS_SHORT, change, compact, countBy, dayLabel, mean, median, monthLabel, num, pct, plainAction, plainChoice, pretty, short, sizeOf, stampLabel, type LedgerEvent, type Patch, type Update, type V } from "./model";
import type { ViewProps } from "./views";

type P = ViewProps & { id: string };
type Fact = [label: string, value: ReactNode, patch?: Patch];
const cc = (n: number) => `${num(n, n < 1 ? 6 : 2)} CC`;

/** Attributes. One with a patch is a button that filters the page by that value. */
function Facts({ list, go }: { list: (Fact | false)[]; go: (p: Patch) => void }) {
  return <dl className="nx-facts">{list.filter((x): x is Fact => !!x).map(([k, v, patch]) => <div key={k}><dt>{k}</dt><dd>{patch ? <button type="button" className="nx-link" title="Filter by this" onClick={() => go(patch)}>{v}</button> : v}</dd></div>)}</dl>;
}
const Id = ({ label, value }: { label: string; value: string }) => <div className="nx-id"><span>{label}</span><code>{value}</code><button type="button" className="nx-text" onClick={(e) => { const b = e.currentTarget; void navigator.clipboard.writeText(value).then(() => { b.textContent = "Copied"; setTimeout(() => { b.textContent = "Copy"; }, 1500); }); }}>Copy</button></div>;
const Gone = ({ what }: { what: string }) => <p className="nx-empty">{what}</p>;
const party = (id: string): Patch => ({ sel: { kind: "party", id } });

function ValidatorBody({ id, all, go }: P) {
  const v = all.find((x) => x.id === id) ?? all.find((x) => x.name === id); if (!v) return <Gone what="This licence is not in the current list. It may have expired or been withdrawn." />;
  return <><h3>{v.name}</h3><p className="nx-note">{STATUS_LABEL[v.status]}.</p>
    <Facts go={go} list={[["Sponsor", v.self ? "Self-sponsored" : pretty(v.sponsor), { op: v.self ? SELF : v.sponsor, sel: null }], ["Seen", STATUS_SHORT[v.status], { status: v.status, sel: null }], ["Version", v.version || "Not reported", { version: v.version || "none", sel: null }], ["Licence date", dayLabel(v.created), { joined: v.created.slice(0, 7), sel: null }],
      ["Last active", stampLabel(v.lastSeen)], ...(v.last > 0 ? [["Active from round", num(v.first)], ["Rounds missed", `${num(v.miss)} (${pct(100 - v.rel)})`]] as Fact[] : [])]} />
    <p className="nx-note">{v.last > 0 ? `Rounds are counted only up to round ${num(LAST_COUNTED_ROUND)}, in May 2026, when the source stopped recording them.` : "The source records no rounds for this licence. It stopped counting them in May 2026."}{v.created === BATCH_DAY ? " This licence was re-dated in a batch, so the validator may be older than its date." : ""}</p>
    <button type="button" className="nx-btn" onClick={() => go(party(v.id))}>Open its party record</button><Id label="Party" value={v.id} /></>;
}
function OperatorBody({ id, all, go }: P) {
  const e = useEconomy(true), g = useGovernance(true), mine = all.filter((v) => v.sponsor === id), r = e.data?.rewards30.find((x) => x.name === id), week = e.data?.rewards7.find((x) => x.name === id), asks = g.data?.proposals.filter((p) => p.requester === id) ?? [];
  const pace = r && week ? change(week.amount / 7, r.amount / 30) : NaN;
  return <><h3>{pretty(id)}</h3><p className="nx-note">Super validator node.</p>{e.isPending ? <Loading label="Reading rewards" /> : <Facts go={go} list={[["Rewards, 30 days", r ? `${compact(r.amount)} CC` : "None recorded"], ["Rewards, 7 days", week ? `${compact(week.amount)} CC` : "—"], ["Weekly pace", Number.isFinite(pace) ? `${pace >= 0 ? "+" : "−"}${Math.abs(pace).toFixed(1)}% on the 30-day average` : "—"], ["Licences sponsored", num(mine.length), { view: "validators", op: id, sel: null }], ["Proposals raised", g.isPending ? "Reading" : num(asks.length), { view: "governance", op: id, sel: null }]]} />}
    {r && r.beneficiaries.length > 0 && <><h4>Rewards shared with, 30 days</h4><Bars groups={r.beneficiaries.map((b) => ({ key: b.name, label: pretty(b.name), value: b.amount }))} format={(n) => `${compact(n)} CC`} limit={6} /></>}
    {mine.length > 0 && <><h4>Its licences, last seen</h4><Bars groups={STATUSES.map((k) => ({ key: k, label: STATUS_LABEL[k], value: mine.filter((v) => v.status === k).length }))} onPick={(k) => go({ view: "validators", op: id, status: k as V["status"], sel: null })} /></>}</>;
}
function PartyBody({ id, all, go }: P) {
  const q = useLookup(id), t = useTransfers(true), hit = q.data?.parties.find((p) => p.address === id) ?? q.data?.parties[0], full = hit?.address ?? id, rows = t.data?.pages.flatMap((p) => p.rows).filter((x) => x.from === full || x.to === full) ?? [];
  const inn = rows.filter((x) => x.to === full), out = rows.filter((x) => x.from === full), sum = (a: typeof rows) => a.reduce((n, x) => n + x.amount, 0), lic = all.find((v) => v.id === full);
  return <><h3>{short(full)}</h3>{q.isPending ? <Loading label="Looking the party up" /> : q.isError ? <Failed what="This party" retry={() => void q.refetch()} /> : !hit ? <Gone what="The public chain index has no record of this party." /> :
    <Facts go={go} list={[["Balance", Number.isFinite(Number(hit.balance)) && hit.balance ? cc(Number(hit.balance)) : "Not published"], !!hit.hostedOn && ["Hosted on", short(hit.hostedOn)], ["Featured app party", hit.featured ? "Yes" : "No"], ["Operator party", hit.operator ? "Yes" : "No"], ["Accepts direct transfers", hit.preapproval ? "Yes" : "No"], !!lic && ["Validator licence", "Open", { sel: { kind: "validator", id: lic.id } }]]} />}
    <h4>In the {num(t.data?.pages.reduce((n, p) => n + p.rows.length, 0) ?? 0)} newest transfers</h4><Facts go={go} list={[["Received", `${compact(sum(inn))} CC in ${num(inn.length)}`], ["Sent", `${compact(sum(out))} CC in ${num(out.length)}`]]} />
    {rows.length > 0 && <button type="button" className="nx-btn" onClick={() => go({ view: "transfers", party: full, sel: null })}>Show its transfers</button>}<Id label="Party" value={full} /></>;
}
function TransferBody({ id, go }: P) {
  const t = useTransfers(true), x = t.data?.pages.flatMap((p) => p.rows).find((r) => String(r.id) === id);
  if (t.isPending) return <Loading label="Reading transfers" />;
  if (!x) return <Gone what="This transfer is older than the ones loaded. Load older transfers to reach it." />;
  return <><h3>{cc(x.amount)}</h3><p className="nx-note">Transfer on {stampLabel(x.at)}.</p><Facts go={go} list={[["From", short(x.from), party(x.from)], ["To", short(x.to), party(x.to)], ["Size", SIZE_LABEL[sizeOf(x.amount)], { size: sizeOf(x.amount), sel: null }]]} />
    <button type="button" className="nx-btn" onClick={() => go({ sel: { kind: "update", id: x.update } })}>Open the ledger update</button><Id label="Update" value={x.update} /></>;
}
const Tree = ({ events }: { events: LedgerEvent[] }) => <ol className="nx-tree">{events.map((e) => <li key={e.id}><b>{e.kind === "create" ? `Create ${plainChoice(e.template.split(":").pop() ?? "contract").toLowerCase()}` : plainChoice(e.choice)}</b><span>{e.kind === "create" ? "New contract" : `Acts on ${e.template.split(":").pop() ?? "a contract"}`}{e.pkg ? `, package ${e.pkg}` : ""}</span>{e.parties.length > 0 && <span>By {e.parties.map(short).join(", ")}</span>}</li>)}</ol>;
function UpdateBody({ id, go }: P) {
  const { updates } = usePulse(true), q = useLookup(id), known: Update | undefined = updates.find((u) => u.id === id) ?? q.data?.update?.known ?? undefined, u = q.data?.update;
  return <><h3>{known ? plainChoice(known.choice) : "Ledger update"}</h3>{known && <p className="nx-note">{FUNCTIONS[known.fn].about}.</p>}
    {!known && q.isPending ? <Loading label="Looking the update up" /> : !known && !u ? <Gone what="The public chain index did not return this update." /> : <Facts go={go} list={[["Recorded", stampLabel(known?.at ?? u?.at ?? "")], !!known && ["Function", FUNCTIONS[known.fn].label, { view: "activity", fn: known.fn, sel: null }], !!known && ["Steps", num(known.count)], !!u?.round && ["Round", num(u.round), { sel: { kind: "round", id: String(u.round) } }], !!u?.bytes && ["Traffic used", `${num(u.bytes)} bytes`], !!u?.costUsd && ["Traffic cost", `$${u.costUsd.toFixed(4)}`]]} />}
    {known ? <><h4>What it did, in order</h4><Tree events={known.events} />{known.count > known.events.length && <p className="nx-note">First {known.events.length} of {num(known.count)} steps.</p>}</> : u ? <p className="nx-note">Step-by-step detail is published only for the newest updates, so it is not available for this one.</p> : null}<Id label="Update" value={id} /></>;
}
function RoundBody({ id, core, go }: P) {
  const i = core.rounds.findIndex((r) => String(r.round) === id), r = core.rounds[i]; if (!r) return <Gone what={`Round ${num(Number(id))} is outside the newest ${core.rounds.length} rounds held here.`} />;
  const usual = median(core.rounds.map((x) => x.coupons)), step = (d: number) => core.rounds[i + d];
  return <><h3>Round {num(r.round)}</h3><p className="nx-note">Opened {stampLabel(r.openAt)}, closes {stampLabel(r.closeAt)}.</p><Facts go={go} list={[["App coupons", num(r.coupons)], ["Against the usual round", usual > 0 ? `${change(r.coupons, usual) >= 0 ? "+" : "−"}${Math.abs(change(r.coupons, usual)).toFixed(0)}%` : "—"], ["Activity markers", num(r.markers)], ["Per featured app coupon", `${r.featured} CC`], ["Per other app coupon", `${r.unfeatured} CC`], ["Per validator coupon", `${r.validator} CC`], ["Per super validator coupon", `${r.sv} CC`]]} />
    <div className="nx-more"><button type="button" className="nx-btn" disabled={!step(1)} onClick={() => go({ sel: { kind: "round", id: String(step(1)!.round) } })}>Earlier round</button><button type="button" className="nx-btn" disabled={!step(-1)} onClick={() => go({ sel: { kind: "round", id: String(step(-1)!.round) } })}>Later round</button></div></>;
}
function DayBody({ id, core, all, go }: P) {
  const i = core.days.findIndex((d) => d.day === id), d = core.days[i]; if (!d) return <Gone what="This day is outside the six months held here." />;
  const before = mean(core.days.slice(Math.max(0, i - 7), i).map((x) => x.tx)), rank = core.days.filter((x) => x.tx > d.tx).length + 1, joined = all.filter((v) => v.created === id), partial = i === core.days.length - 1, c = change(d.tx, before);
  return <><h3>{dayLabel(id)}</h3>{partial && <p className="nx-note">This day is still being counted.</p>}<Facts go={go} list={[["Transactions", num(d.tx)], !partial && Number.isFinite(c) && ["Against the 7 days before", `${c >= 0 ? "+" : "−"}${Math.abs(c).toFixed(1)}%`], !partial && ["Rank in six months", `${num(rank)} of ${num(core.days.length)}`], ["Licences dated this day", num(joined.length), { view: "validators", joined: id.slice(0, 7), sel: null }]]} />
    {joined.length > 0 && <ul className="nx-list">{joined.slice(0, 8).map((v) => <li key={v.id}><button type="button" onClick={() => go({ sel: { kind: "validator", id: v.id } })}><b>{v.name}</b><span>{v.self ? "Self-sponsored" : pretty(v.sponsor)}</span></button></li>)}</ul>}<p className="nx-note">The public source publishes a daily count only, so a day cannot be opened into its individual transactions.</p></>;
}
function ProposalBody({ id, go }: P) {
  const g = useGovernance(true), p = g.data?.proposals.find((x) => x.id === id); if (g.isPending) return <Loading label="Reading governance votes" />; if (!p) return <Gone what="This proposal is not on record." />;
  return <><h3>{p.title}</h3><Facts go={go} list={[["Outcome", OUTCOME_LABEL[p.status] ?? p.status, { view: "governance", outcome: p.status, sel: null }], ["Votes", `${p.yes} for, ${p.no} against, of ${g.data!.operators}`], ["Request", plainAction(p.action), { view: "governance", action: p.action, sel: null }], ["Raised by", pretty(p.requester), { sel: { kind: "operator", id: p.requester } }], ["Raised", stampLabel(p.created)], ["Voting closes", stampLabel(p.before)], !!p.effective && ["Takes effect", stampLabel(p.effective)]]} />
    {p.reason && <><h4>Reason given</h4><p className="nx-quote">{p.reason}</p></>}{p.url && <a className="nx-link" href={p.url} target="_blank" rel="noopener noreferrer nofollow">Read the source</a>}</>;
}
function GrantBody({ id, go }: P) {
  const e = useEconomy(true), g = e.data?.grants.find((x) => String(x.id) === id); if (e.isPending) return <Loading label="Reading grants" />; if (!g) return <Gone what="This grant is not among the newest records." />;
  return <><h3>{compact(g.amount)} CC</h3><p className="nx-note">Development fund grant on {stampLabel(g.at)}.</p><Facts go={go} list={[["Beneficiary", short(g.party), { view: "economy", party: g.party, sel: null }], ["Status", g.status], ["Amount", cc(g.amount)]]} />{g.reason && <><h4>Reason given</h4><p className="nx-quote">{g.reason}</p></>}<button type="button" className="nx-btn" onClick={() => go(party(g.party))}>Open the party</button>{g.update && <Id label="Update" value={g.update} />}</>;
}
function ProjectBody({ id, go }: P) {
  const q = useRegistry(true), r = q.data, c = r?.projects.find((x) => x.id === id); if (q.isPending) return <Loading label="Loading the registry" />; if (!r || !c) return <Gone what="This company is not in the registry." />;
  const links = r.relationships.filter((e) => e.a === id || e.b === id), name = (x: string) => r.projects.find((p) => p.id === x)?.name ?? (x === "canton" || x === "canton-network" ? "Canton Network" : x);
  return <><h3>{c.name}</h3>{c.descriptions?.[0] && <p className="nx-note">{c.descriptions[0].text.slice(0, 260)}{c.descriptions[0].text.length > 260 ? "…" : ""}</p>}{!!c.categories?.length && <div className="nx-chips">{c.categories.map((k) => <button key={k} type="button" className="nx-chip" onClick={() => go({ view: "ecosystem", cat: k, sel: null })}>{k}</button>)}</div>}
    <a className="nx-btn" href={`/registry/${encodeURIComponent(c.id)}`}>Open company page</a><h4>{num(links.length)} evidenced {links.length === 1 ? "link" : "links"}</h4>
    <ul className="nx-evidence">{links.map((e, i) => { const other = e.a === id ? e.b : e.a, known = r.projects.some((p) => p.id === other); return <li key={i}>{known ? <button type="button" className="nx-link" onClick={() => go({ sel: { kind: "project", id: other } })}>{name(other)}</button> : <b>{name(other)}</b>}<span>{KIND_LABEL[e.kind] ?? e.kind}</span><p>{e.evidence}</p>{/^https?:\/\//.test(e.url ?? "") && <a className="nx-link" href={e.url} target="_blank" rel="noopener noreferrer nofollow">Source</a>}</li>; })}</ul></>;
}
const BODY = { validator: ValidatorBody, operator: OperatorBody, party: PartyBody, transfer: TransferBody, update: UpdateBody, round: RoundBody, day: DayBody, proposal: ProposalBody, grant: GrantBody, project: ProjectBody };
const NAME: Record<keyof typeof BODY, string> = { validator: "Validator", operator: "Super validator", party: "Party", transfer: "Transfer", update: "Ledger update", round: "Reward round", day: "Day", proposal: "Proposal", grant: "Grant", project: "Company" };

export function Detail(props: ViewProps) {
  const sel = props.s.sel, box = useRef<HTMLElement>(null), key = sel ? `${sel.kind}~${sel.id}` : "";
  useEffect(() => { if (key) box.current?.focus({ preventScroll: window.innerWidth > 1100 }); }, [key]);
  if (!sel) return null;
  const Body = BODY[sel.kind], close = () => props.go({ sel: null });
  return <aside className="nx-detail" ref={box} tabIndex={-1} aria-label={`${NAME[sel.kind]} record`} onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); close(); } }}>
    <div className="nx-dhead"><span>{NAME[sel.kind]}</span><button type="button" className="nx-icon" aria-label="Close record" onClick={close}><X size={16} /></button></div><Body key={key} {...props} id={sel.id} /></aside>;
}
