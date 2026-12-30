import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { PageHeader } from "@/components/site/PageHeader";
import { Input } from "@/components/ui/input";
import { FUNCTIONS, ago, num, plainChoice, short, stampLabel, type Pulse } from "@/network/model";
import type { Lookup as Found } from "@/network/source.server";
import { Failed, known, useNow } from "../ui";
import { LOOKUP_HELP, networkState, recognise, type Lookup } from "./lookup";

const get = async <T,>(url: string, signal: AbortSignal): Promise<{ data: T; at: string; stale: boolean }> => {
  const r = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(20_000)]) });
  if (!r.ok) throw new Error(String(r.status));
  return { data: (await r.json()) as T, at: r.headers.get("X-Observed-At") ?? new Date().toISOString(), stale: r.headers.get("X-Stale") === "1" };
};
type RawRound = { round: number; open_at: string; close_at: string; issuance_per_sv_reward_coupon?: number; issuance_per_validator_reward_coupon?: number; issuance_per_featured_app_reward_coupon?: number; total_app_coupon?: number; total_marker?: number };
type Rounds = { rounds?: RawRound[]; unsettled?: RawRound[] };
// Reads pause while the tab is hidden and resume with one read when it is shown again.
const poll = (ms: number) => ({ refetchInterval: ms, refetchIntervalInBackground: false, refetchOnWindowFocus: true, staleTime: 25_000, retry: 1 }) as const;

const TEXT = { live: "Live", delayed: "Delayed", unavailable: "Unavailable" }, TONE = { live: "good", delayed: "warn", unavailable: "bad" };

export function LiveStatusPage({ q }: { q: string }) {
  const now = useNow(5_000);
  const pulse = useQuery({ queryKey: ["live-status", "pulse"], queryFn: ({ signal }) => get<Pulse>("/api/public/network?part=pulse", signal), ...poll(30_000) });
  const rounds = useQuery({ queryKey: ["live-status", "rounds"], queryFn: ({ signal }) => get<Rounds>("/api/public/explorer?p=rounds&limit=12", signal), ...poll(60_000) });
  const p = pulse.data?.data, stamp = p?.asOf.stats, newest = p?.updates[0], update = Date.parse(newest?.at ?? ""), observed = Date.parse(stamp?.at ?? "");
  const state = networkState(Number.isFinite(update) && Number.isFinite(observed) ? { update, observed, stale: !!stamp?.stale } : null, pulse.isError, now);
  const closed = rounds.data?.data.rounds?.[0], openNow = rounds.data?.data.unsettled?.filter((r) => Date.parse(r.open_at) <= now && Date.parse(r.close_at) > now).sort((a, b) => b.round - a.round)[0];
  const roundsOld = !!rounds.data && (rounds.data.stale || rounds.isError);
  return <main className="ap">
    <PageHeader as="header" className="page-head-inset" eyebrow="Markets & Chain" primary="Live Status." secondary="Canton MainNet, right now." lede="Whether the Global Synchronizer is moving, how fresh the reading is, and a lookup for single records." />
    <div className="ap-stack">
      {pulse.isPending ? <div className="ap-skel" style={{ height: 84 }} aria-busy="true" aria-label="Reading the network" /> : <div className={`ap-banner ${TONE[state]}`} role="status">
        <span className={`ap-state ${TONE[state]}`} style={{ fontSize: 18 }}>{TEXT[state]}</span>
        <span>{state === "live" ? `The latest ledger update was recorded ${ago(newest!.at, now)}.` : state === "delayed" ? `The data source is behind or not answering. The last good reading was ${stampLabel(stamp!.at)}, and the latest update it knew was ${stampLabel(newest!.at)}.` : "The data source is not answering and there is no earlier reading to show. This does not mean the network itself is down."}</span></div>}
      {p && <dl className="ap-facts six">
        <div><dt>Latest ledger update</dt><dd>{newest ? ago(newest.at, now) : "Not reported"}<small>{newest ? `${plainChoice(newest.choice)}, ${stampLabel(newest.at)}` : "The source sent no updates"}</small></dd></div>
        <div><dt>Latest finished round</dt><dd>{rounds.isPending ? "…" : closed ? num(closed.round) : "Not reported"}<small>{closed ? `Closed ${stampLabel(closed.close_at)}${roundsOld ? `. Older reading from ${stampLabel(rounds.data!.at)}` : ""}` : rounds.isPending ? "Reading" : "Rounds are not answering"}</small></dd></div>
        <div><dt>Validator licences</dt><dd>{known(p.totals.validators)}<small><Link to="/validators" className="ap-link">See every validator</Link></small></dd></div>
        <div><dt>Super validators</dt><dd>{known(p.totals.operators)}<small><a href="/network?view=operators" className="ap-link">See who they are</a></small></dd></div>
        <div><dt>Network version</dt><dd>{p.totals.version || "Not reported"}<small>Splice release on MainNet</small></dd></div>
        <div><dt>Reading taken</dt><dd>{ago(stamp!.at, now)}<small>{stampLabel(stamp!.at)}</small></dd></div>
      </dl>}
      {openNow && !roundsOld && <p className="ap-note">Round {num(openNow.round)} is open now and closes at {stampLabel(openNow.close_at)}.</p>}
      <div className="ap-row"><button type="button" className="ap-btn" disabled={pulse.isFetching} onClick={() => { void pulse.refetch(); void rounds.refetch(); }}><RefreshCw aria-hidden="true" />{pulse.isFetching ? "Reading" : "Read again"}</button><span className="ap-fine">Updates every 30 seconds while this tab is in view.</span></div>
      <LookupPanel q={q} />
      <p className="ap-fine">Source: public Canton MainNet data from Lighthouse, through the same routes as the <a className="ap-link" href="/network">Network</a> and <Link className="ap-link" to="/explorer">Explorer</Link> pages. A validator licence is a permission on record, not proof of a running node.</p>
    </div>
  </main>;
}

function LookupPanel({ q }: { q: string }) {
  const navigate = useNavigate(), [draft, setDraft] = useState(q), [bad, setBad] = useState(false), target = recognise(q);
  useEffect(() => { setDraft(q); setBad(!!q && !recognise(q)); }, [q]);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!recognise(text)) return setBad(true);
    void navigate({ to: "/network-status", search: { q: text }, resetScroll: false });
  };
  return <section className="ap-panel"><h2>Look up a record</h2><p className="ap-note">Find one party, ledger update or round on MainNet.</p>
    <form className="ap-search" role="search" onSubmit={submit}><Input type="search" aria-label="Party ID, update ID or round" placeholder="Party ID, update ID or round" value={draft} maxLength={240} spellCheck={false} aria-invalid={bad} aria-describedby="ls-help" onChange={(e) => { setDraft(e.target.value); setBad(false); }} /><button className="ap-btn main" type="submit">Look up</button></form>
    <p id="ls-help" className={bad ? "ap-err" : "ap-fine"} role={bad ? "alert" : undefined}>{bad ? `That isn't a record this page can look up. ${LOOKUP_HELP}` : LOOKUP_HELP}</p>
    {target && <Result key={`${target.kind}:${target.id}`} target={target} />}
  </section>;
}
const Row = ({ k, children }: { k: string; children: React.ReactNode }) => <div style={{ display: "contents" }}><dt>{k}</dt><dd>{children}</dd></div>;

function Result({ target }: { target: Lookup }) {
  const look = useQuery({
    queryKey: ["live-status", target.kind, target.id], staleTime: 60_000, retry: 1, refetchOnWindowFocus: false,
    queryFn: async ({ signal }) => target.kind === "round"
      // The list is read from just past the wanted round, so the first row is that round or it isn't on record.
      ? { round: await get<Rounds>(`/api/public/explorer?p=rounds&limit=1&cursor=${target.round + 1}`, signal), found: null }
      : { round: null, found: await get<Found>(`/api/public/network?part=lookup&q=${encodeURIComponent(target.id)}`, signal) },
  });
  if (look.isPending) return <p className="ap-note" role="status">Looking it up…</p>;
  if (look.isError) return <Failed retry={() => void look.refetch()}>The lookup is not answering right now, so we can't say whether this record exists.</Failed>;
  const missing = (text: string) => <div className="ap-banner" role="status"><b>Not found</b><span>{text}</span></div>;
  if (target.kind === "round") {
    const d = look.data.round!.data, r = d.rounds?.find((x) => x.round === target.round), pending = d.unsettled?.find((x) => x.round === target.round);
    if (!r && !pending) return missing(`No record of round ${num(target.round)}. It may be in the future, or older than the source keeps.`);
    const x = (r ?? pending)!, cc = (n?: number) => (typeof n === "number" ? `${n.toLocaleString("en-US", { maximumFractionDigits: 6 })} CC` : "Not reported");
    return <><h3>Round {num(x.round)}</h3><dl className="ap-record"><Row k="Status">{r ? "Finished" : Date.parse(x.open_at) > Date.now() ? "Not open yet" : "Open, not settled yet"}</Row><Row k="Opens">{stampLabel(x.open_at)}</Row><Row k="Closes">{stampLabel(x.close_at)}</Row>
      {r && <><Row k="App coupons">{num(r.total_app_coupon ?? NaN)}</Row><Row k="Activity markers">{num(r.total_marker ?? NaN)}</Row><Row k="Per featured app coupon">{cc(r.issuance_per_featured_app_reward_coupon)}</Row><Row k="Per validator coupon">{cc(r.issuance_per_validator_reward_coupon)}</Row><Row k="Per super validator coupon">{cc(r.issuance_per_sv_reward_coupon)}</Row></>}</dl></>;
  }
  const f = look.data.found!.data, read = `Read ${stampLabel(f.asOf.search.at)}.`;
  if (target.kind === "update") {
    const u = f.update, k = u?.known;
    if (!u) return missing(`The public chain index has no update with this ID. ${read}`);
    return <><h3>{k ? plainChoice(k.choice) : "Ledger update"}</h3><dl className="ap-record"><Row k="Recorded">{stampLabel(u.at)}</Row>{k && <><Row k="Type">{FUNCTIONS[k.fn].label}</Row><Row k="Steps">{num(k.count)}</Row></>}{u.round > 0 && <Row k="Round"><Link className="ap-link" to="/network-status" search={{ q: String(u.round) }} resetScroll={false}>{num(u.round)}</Link></Row>}{u.bytes > 0 && <Row k="Traffic used">{num(u.bytes)} bytes</Row>}{u.costUsd > 0 && <Row k="Traffic cost">${u.costUsd.toFixed(4)}</Row>}<Row k="Update ID"><code>{u.id}</code></Row></dl><p className="ap-fine">{read} <a className="ap-link" href={`/network?view=activity&sel=${encodeURIComponent(`update~${u.id}`)}`}>Open in Network</a></p></>;
  }
  const party = f.parties.find((x) => x.address.toLowerCase() === target.id.toLowerCase()), licence = f.validators.some((v) => v.toLowerCase() === target.id.toLowerCase());
  if (!party) return missing(`The public chain index has no party with this ID. ${read}`);
  const yes = (b: boolean) => (b ? "Yes" : "No");
  return <><h3>{short(party.address)}</h3><dl className="ap-record"><Row k="Canton Coin balance">{party.balance && Number.isFinite(Number(party.balance)) ? `${Number(party.balance).toLocaleString("en-US", { maximumFractionDigits: 6 })} CC` : "Not published"}</Row>{party.hostedOn && <Row k="Hosted on">{short(party.hostedOn)}</Row>}<Row k="Validator licence">{yes(licence)}</Row><Row k="Featured app">{yes(party.featured)}</Row><Row k="Super validator operator">{yes(party.operator)}</Row><Row k="Accepts direct transfers">{yes(party.preapproval)}</Row><Row k="Party ID"><code>{party.address}</code></Row></dl><p className="ap-fine">{read} <a className="ap-link" href={`/network?view=transfers&sel=${encodeURIComponent(`party~${party.address}`)}`}>Open in Network</a></p></>;
}
