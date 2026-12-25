/* eslint-disable @typescript-eslint/no-explicit-any -- upstream JSON is untyped; every field is coerced below */
/**
 * Reads public Canton chain data for /network and shapes it for the page and the Agent.
 * Validator contact e-mails and other fields the page does not need are dropped here.
 *
 * Each read uses this host's Lighthouse key through the shared cached proxy. Hosts without a working key
 * (the Vercel custom domain) read the Lovable host's public route instead, as X Data does. If neither
 * answers, the last good copy is returned and marked stale with the time it was observed.
 */
import { createExplorerProxy } from "@/lib/explorer-proxy";
import seedChain from "../../public/canton/data/explorer-startup.json";
import seedFund from "../../public/canton/data/devfund-startup.json";
import seedRewards from "../../public/canton/data/sv-rewards-startup.json";
import { functionOf, type Beneficiary, type Core, type Day, type Economy, type FnId, type Governance, type Grant, type LedgerEvent, type Operator, type Proposal, type Pulse, type RewardNode, type Round, type Stamp, type Totals, type Transfer, type TransferPage, type Update, type ValidatorRow } from "./model";

const UPSTREAM = "https://canton-signals.lovable.app/api/public/explorer";
const chain = createExplorerProxy(seedChain as never);
const fund = createExplorerProxy(seedFund as never);
const rewards = createExplorerProxy(seedRewards as never);

type Read = { data: any; stamp: Stamp };
type Kept = { until: number; read: Read };
const kept = new Map<string, Kept>();
const TTL: Record<string, number> = { stats: 25, transfers: 15, rounds: 60, validators: 300, "stats/tx-history": 1800, governance: 600, search: 120 };

async function open(res: Response): Promise<Read | null> {
  if (!res.ok) return null;
  return { data: await res.json(), stamp: { at: res.headers.get("X-Observed-At") ?? new Date().toISOString(), stale: res.headers.get("X-Stale") === "1" } };
}
// One upstream read at a time: the chain service answers a burst with a back-off, which would age every figure.
let queue: Promise<unknown> = Promise.resolve();
function read(p: string, params: Record<string, string> = {}): Promise<Read> {
  const qs = new URLSearchParams({ p, ...params }).toString(), hit = kept.get(qs);
  if (hit && hit.until > Date.now()) return Promise.resolve(hit.read);
  const next = queue.then(() => fetchOne(p, params, qs));
  queue = next.catch(() => undefined);
  return next;
}
async function fetchOne(p: string, params: Record<string, string>, qs: string): Promise<Read> {
  const hit = kept.get(qs);
  if (hit && hit.until > Date.now()) return hit.read;
  const proxy = p === "svs/rewards" ? rewards : p === "svs" || p.startsWith("dev-fund") ? fund : chain;
  const local = await open(await proxy(new Request(`https://local.invalid/?${qs}`), process.env["LIGHTHOUSE_API_KEY"]));
  let best = local;
  if (!local || local.stamp.stale) {
    const away = await fetch(`${UPSTREAM}?${qs}`, { signal: AbortSignal.timeout(12_000) }).then(open).catch(() => null);
    if (away && (!best || away.stamp.at > best.stamp.at)) best = away;
  }
  // A copy this server read earlier beats an older snapshot.
  if (hit && (!best || hit.read.stamp.at > best.stamp.at)) best = { data: hit.read.data, stamp: { ...hit.read.stamp, stale: true } };
  if (!best) throw new Error(`No ${p} data`);
  kept.set(qs, { until: Date.now() + (best.stamp.stale ? 15 : (TTL[p] ?? 300)) * 1000, read: best });
  if (kept.size > 200) { const first = kept.keys().next().value; if (first !== undefined) kept.delete(first); }
  return best;
}

const n = (v: unknown) => { const x = Number(v); return Number.isFinite(x) ? x : 0; };
const s = (v: unknown, max = 400) => (typeof v === "string" ? v.slice(0, max) : "");
const arr = (v: unknown): any[] => (Array.isArray(v) ? v : []);
const nameOf = (party: unknown) => s(party).split("::")[0] ?? "";
const web = (v: unknown) => { try { const u = new URL(s(v, 600)); return u.protocol === "https:" || u.protocol === "http:" ? u.href : ""; } catch { return ""; } };

function totals(d: any): Totals {
  return { cc: n(d.total_cc), rewards: n(d.total_reward), price: n(d.cc_price), validators: n(d.total_validator), operators: n(d.total_sv), transactions: n(d.total_transaction), parties: n(d.total_parties), apps: n(d.featured_app_count), version: s(d.version, 20), migration: n(d.migration) };
}

/** One ledger update: its root call names the function; wrapper calls defer to the call they wrap. */
export function shapeUpdate(t: any): Update | null {
  let tree: Record<string, any>;
  try { tree = typeof t.event_data === "string" ? JSON.parse(t.event_data) : t.event_data ?? {}; } catch { return null; }
  const entries = Object.entries(tree ?? {}).sort((a, b) => n(a[0].split(":")[1]) - n(b[0].split(":")[1]));
  if (!entries.length || !t.update_id) return null;
  const events: LedgerEvent[] = entries.slice(0, 40).map(([id, e]) => ({
    id: id.split(":")[1] ?? id, kind: e.event_type === "created_event" ? "create" : "exercise", choice: s(e.choice, 120),
    template: s(e.template_id, 300).split(":").slice(1).join(":"), pkg: s(e.package_name, 80),
    parties: arr(e.acting_parties ?? e.signatories).slice(0, 4).map((p) => s(p, 240)), children: arr(e.child_event_ids).length,
  }));
  const root = events[0]!;
  return { id: s(t.update_id, 100), at: s(t.record_time, 40), fn: functionOf(root.choice, root.template) as FnId, choice: root.choice || `Create ${root.template.split(":").pop() ?? "contract"}`, count: entries.length, events };
}

// Updates seen by this server recently. Lighthouse lists only the ten newest with their event trees.
const ring = new Map<string, Update>();
function remember(list: any[]): Update[] {
  for (const t of list) { const u = shapeUpdate(t); if (u) ring.set(u.id, u); }
  const all = [...ring.values()].sort((a, b) => b.at.localeCompare(a.at));
  for (const u of all.splice(300)) ring.delete(u.id);
  return all;
}

export async function readCore(): Promise<Core> {
  const stats = await read("stats");
  const [history, rounds, validators] = await Promise.all([read("stats/tx-history", { window: "6m" }), read("rounds", { limit: "100" }).catch(() => read("rounds", { limit: "12" })), read("validators")]);
  const days = new Map<string, number>(arr(history.data.history).map((d) => [s(d.day, 10), n(d.tx_count)]));
  // The totals call refreshes far more often, so its last 14 days win.
  if (stats.stamp.at >= history.stamp.at) for (const d of arr(stats.data.history_tx_14d)) days.set(s(d.day, 10), n(d.tx_count));
  const base = (seedChain as any);
  return {
    totals: totals(stats.data), baseline: { at: s(base.observedAt?.stats ?? base.capturedAt, 40), totals: totals(base.data.stats) },
    days: [...days].map(([day, tx]): Day => ({ day, tx })).sort((a, b) => a.day.localeCompare(b.day)),
    rounds: arr(rounds.data.rounds).map((r): Round => ({ round: n(r.round), openAt: s(r.open_at, 40), closeAt: s(r.close_at, 40), featured: n(r.issuance_per_featured_app_reward_coupon), unfeatured: n(r.issuance_per_unfeatured_app_reward_coupon), sv: n(r.issuance_per_sv_reward_coupon), validator: n(r.issuance_per_validator_reward_coupon), coupons: n(r.total_app_coupon), markers: n(r.total_marker) })),
    validators: arr(validators.data.validators).map((v): ValidatorRow => [s(v.id), v.sponsor && v.sponsor !== v.id ? nameOf(v.sponsor) : "", n(v.first_round), n(v.last_round), n(v.miss_round), s(v.version, 24), s(v.created_at, 10), s(v.last_active_at, 40)]),
    asOf: { stats: stats.stamp, history: history.stamp, rounds: rounds.stamp, validators: validators.stamp },
  };
}
export async function readPulse(): Promise<Pulse> {
  const stats = await read("stats");
  return { totals: totals(stats.data), updates: stats.stamp.stale && ring.size === 0 ? arr(stats.data.latest_transactions).map(shapeUpdate).filter((u): u is Update => !!u) : remember(arr(stats.data.latest_transactions)), asOf: { stats: stats.stamp } };
}
function rewardNodes(d: any): RewardNode[] {
  return arr(d.nodes).map((x): RewardNode => ({ name: s(x.name), amount: n(x.issued_sv_reward), beneficiaries: arr(x.beneficiaries).map((b) => ({ name: s(b.name), amount: n(b.issued_sv_reward) })).sort((a, b) => b.amount - a.amount) })).sort((a, b) => b.amount - a.amount);
}
export async function readEconomy(): Promise<Economy> {
  const [svs, month, week] = await Promise.all([read("svs"), read("svs/rewards", { window: "30d" }), read("svs/rewards", { window: "7d" }).catch(() => null)]);
  const [sum, people, grants] = await Promise.all([read("dev-fund"), read("dev-fund/beneficiaries", { limit: "100" }), read("dev-fund/grants", { limit: "100" })]);
  return {
    operators: arr(svs.data.super_validators).map((x): Operator => ({ id: s(x.id), name: s(x.name), weight: n(x.weight), joinRound: n(x.join_at_round), hostedOn: s(x.hosted_on), escrow: !!x.is_escrow })),
    rewards30: rewardNodes(month.data), rewards7: week ? rewardNodes(week.data) : [],
    fund: { total: n(sum.data.total_dev_fund_amount), allocated: n(sum.data.total_allocated_amount), minted: n(sum.data.total_minted_amount), beneficiaries: n(sum.data.total_beneficiaries) },
    beneficiaries: arr(people.data.stats).map((b): Beneficiary => ({ party: s(b.party_address), grants: n(b.grant_count), total: n(b.total_amount), minted: n(b.minted_amount), last: s(b.last_grant_at, 40) })),
    grants: arr(grants.data.events).map((g): Grant => ({ id: n(g.event_id), at: s(g.event_time, 40), status: s(g.status, 20), party: s(g.party_address), amount: n(g.amount), reason: s(g.reason, 500), update: s(g.update_id, 100) })),
    moreGrants: !!grants.data.pagination?.has_next,
    asOf: { operators: svs.stamp, rewards: month.stamp, fund: sum.stamp },
  };
}
export async function readGovernance(): Promise<Governance> {
  const g = await read("governance");
  return {
    operators: n(g.data.total_sv),
    proposals: arr(g.data.vote_requests).map((p): Proposal => ({ id: s(p.id, 40), requester: s(p.requester), status: s(p.status, 20), action: s(p.action_kind, 120), title: s(p.title, 200) || s(p.action_kind, 120), reason: s(p.reason_body, 420), url: web(p.reason_url), created: s(p.created_at, 40), before: s(p.vote_before, 40), effective: s(p.target_effective_at, 40), yes: n(p.accept_votes), no: n(p.reject_votes) })).sort((a, b) => b.created.localeCompare(a.created)),
    asOf: { governance: g.stamp },
  };
}
export async function readTransfers(cursor?: string): Promise<TransferPage> {
  const t = await read("transfers", { limit: "100", ...(cursor ? { cursor } : {}) }).catch(() => (cursor ? Promise.reject(new Error("No older transfers")) : read("transfers", { limit: "25" })));
  return {
    rows: arr(t.data.transfers).map((x): Transfer => ({ id: n(x.id), at: s(x.created_at, 40), round: n(x.round), amount: n(x.amount), from: s(x.sender_address), to: s(x.receiver_address), update: s(x.update_id, 100) })),
    next: t.data.pagination?.has_next ? n(t.data.pagination.next_cursor) || null : null, asOf: { transfers: t.stamp },
  };
}
export type Lookup = {
  update: { id: string; at: string; round: number; bytes: number; costUsd: number; known: Update | null } | null;
  parties: { address: string; balance: string; hostedOn: string; featured: boolean; operator: boolean; preapproval: boolean }[];
  validators: string[]; asOf: Record<"search", Stamp>;
};
/** Looks one record up on the chain: an update id, a full party address, or part of a name. */
export async function lookup(q: string): Promise<Lookup> {
  const r = await read("search", { q }), t = arr(r.data.transactions).find((x) => x.update_id === q);
  return {
    update: t ? { id: s(t.update_id, 100), at: s(t.record_time, 40), round: n(t.round), bytes: n(t.traffic_cost?.bytes), costUsd: n(t.traffic_cost?.cost_usd), known: ring.get(q) ?? null } : null,
    parties: arr(r.data.parties).slice(0, 20).map((p) => ({ address: s(p.address), balance: s(p.balance, 40), hostedOn: s(p.hosted_on), featured: !!p.is_featured_party, operator: !!p.is_operator_party, preapproval: !!p.has_preapproval })),
    validators: arr(r.data.validators).slice(0, 20).map((v) => s(v.id)), asOf: { search: r.stamp },
  };
}
