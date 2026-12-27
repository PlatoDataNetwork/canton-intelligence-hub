/**
 * Shared, pure model for the /network application.
 * The page and the Agent's network tools both compute from these functions, so their numbers always agree.
 */
import { reliability, status, type Status, type Validator } from "@/validators/validator-math";

/* ---------- records ---------- */

export type Day = { day: string; tx: number };
export type Round = { round: number; openAt: string; closeAt: string; featured: number; unfeatured: number; sv: number; validator: number; coupons: number; markers: number };
/** [id, sponsor name ("" = licence names itself), first round, last round, missed rounds, version, created day, last active] */
export type ValidatorRow = [string, string, number, number, number, string, string, string];
export type Totals = { cc: number; rewards: number; price: number; validators: number; operators: number; transactions: number; parties: number; apps: number; version: string; migration: number };
export type LedgerEvent = { id: string; kind: "exercise" | "create"; choice: string; template: string; pkg: string; parties: string[]; children: number };
export type Update = { id: string; at: string; fn: FnId; choice: string; count: number; events: LedgerEvent[] };
export type Transfer = { id: number; at: string; round: number; amount: number; from: string; to: string; update: string };
export type Operator = { name: string; weight: number; joinRound: number; hostedOn: string; escrow: boolean; id: string };
export type RewardNode = { name: string; amount: number; beneficiaries: { name: string; amount: number }[] };
export type Grant = { id: number; at: string; status: string; party: string; amount: number; reason: string; update: string };
export type Beneficiary = { party: string; grants: number; total: number; minted: number; last: string };
export type Proposal = { id: string; requester: string; status: string; action: string; title: string; reason: string; url: string; created: string; before: string; effective: string; yes: number; no: number };

export type Stamp = { at: string; stale: boolean };
export type Core = { totals: Totals; baseline: { at: string; totals: Totals }; days: Day[]; rounds: Round[]; validators: ValidatorRow[]; asOf: Record<"stats" | "history" | "rounds" | "validators", Stamp> };
export type Economy = { operators: Operator[]; rewards30: RewardNode[]; rewards7: RewardNode[]; fund: { total: number; allocated: number; minted: number; beneficiaries: number }; beneficiaries: Beneficiary[]; grants: Grant[]; moreGrants: boolean; asOf: Record<"operators" | "rewards" | "fund", Stamp> };
export type Governance = { operators: number; proposals: Proposal[]; asOf: Record<"governance", Stamp> };
export type Pulse = { totals: Totals; updates: Update[]; asOf: Record<"stats", Stamp> };
export type TransferPage = { rows: Transfer[]; next: number | null; asOf: Record<"transfers", Stamp> };

/* ---------- view state ---------- */

export const VIEWS = ["map", "activity", "transfers", "validators", "operators", "governance", "economy", "ecosystem", "explorer"] as const;
export type View = (typeof VIEWS)[number];
export const VIEW_LABEL: Record<View, string> = { map: "Map", activity: "Activity", transfers: "Transfers", validators: "Validators", operators: "Super validators", governance: "Governance", economy: "Rewards and fund", ecosystem: "Ecosystem", explorer: "Explorer" };

export const STATUSES: Status[] = ["live", "recent", "idle", "dormant"];
export const STATUS_LABEL: Record<Status, string> = { live: "Active in the last hour", recent: "Active in the last day", idle: "Active in the last 30 days", dormant: "Quiet over 30 days or never seen" };
export const STATUS_SHORT: Record<Status, string> = { live: "Last hour", recent: "Last day", idle: "Last 30 days", dormant: "Quiet" };

export const DAY_WINDOWS = [7, 30, 90, 180] as const;
export const SIZES = ["dust", "small", "medium", "large", "whale"] as const;
export type Size = (typeof SIZES)[number];
export const SIZE_LABEL: Record<Size, string> = { dust: "Under 1 CC", small: "1 to 10 CC", medium: "10 to 1,000 CC", large: "1,000 to 100,000 CC", whale: "Over 100,000 CC" };
export const sizeOf = (n: number): Size => (n < 1 ? "dust" : n < 10 ? "small" : n < 1_000 ? "medium" : n <= 100_000 ? "large" : "whale");
export const OUTCOMES = ["in_progress", "executed", "rejected", "expired"] as const;
export const OUTCOME_LABEL: Record<string, string> = { in_progress: "Open", executed: "Executed", rejected: "Rejected", expired: "Expired" };

/** Licences that name themselves as sponsor. A tilde cannot appear in a Canton party name. */
export const SELF = "~self";

export type FnId = "transfer" | "settlement" | "app" | "reward" | "heartbeat" | "operator" | "governance" | "other";
export const FUNCTIONS: Record<FnId, { label: string; about: string }> = {
  transfer: { label: "Coin transfers", about: "Canton Coin moving between parties" },
  settlement: { label: "Settlement and allocation", about: "Assets locked, allocated and settled together" },
  app: { label: "App activity", about: "Featured apps recording use of the network" },
  reward: { label: "Rewards and rounds", about: "Coupons and mining rounds being processed" },
  heartbeat: { label: "Validator check-ins", about: "Validators reporting that they are active" },
  operator: { label: "Super validator duties", about: "Status reports and shared upkeep" },
  governance: { label: "Governance", about: "Votes and rule changes" },
  other: { label: "Other functions", about: "Calls outside the groups above" },
};
export const FN_IDS = Object.keys(FUNCTIONS) as FnId[];

/** Groups a ledger choice by what it does. Order matters: wrappers name the duty they wrap. */
export function functionOf(choice: string, template = ""): FnId {
  const c = choice;
  if (/Vote|DsoRules_(SetConfig|OffboardSv|GrantFeatured|RevokeFeatured|UpdateSvRewardWeight)|SetConfig/i.test(c)) return "governance";
  if (/ReportActive|RecordValidatorLivenessActivity|ValidatorLicense|ValidatorLiveness/i.test(c)) return "heartbeat";
  if (/ActivityMarker|FeaturedApp/i.test(c)) return "app";
  if (/Settle|Allocat|Lock/i.test(c)) return "settlement";
  if (/Reward|Coupon|MiningRound|Issuing|Round|Faucet|Unclaimed/i.test(c)) return "reward";
  if (/Transfer|Preapproval|BuyMemberTraffic|Tap|Amulet_/i.test(c)) return "transfer";
  if (/^DsoRules_|SubmitStatusReport|SvState|AmuletPriceVote|MergeSv/i.test(c) || /DSO|DsoRules/.test(template)) return "operator";
  return "other";
}

/** "AmuletRules_Transfer" → "Amulet rules: transfer" */
export function plainChoice(c: string): string {
  if (!c) return "Contract created";
  const words = (s: string) => s.replace(/([a-z\d])([A-Z])/g, "$1 $2").replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2");
  const parts = c.split("_").map(words);
  const text = parts.length > 1 ? `${parts[0]}: ${parts.slice(1).join(" ").toLowerCase()}` : parts[0]!;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export type SelKind = "validator" | "operator" | "party" | "transfer" | "update" | "round" | "day" | "proposal" | "grant" | "project";
const SEL_KINDS: SelKind[] = ["validator", "operator", "party", "transfer", "update", "round", "day", "proposal", "grant", "project"];

export type NetState = {
  view: View;
  days: (typeof DAY_WINDOWS)[number];
  op?: string; status?: Status; version?: string; joined?: string;
  fn?: FnId; party?: string; size?: Size;
  outcome?: string; action?: string;
  cat?: string; q?: string;
  sel?: { kind: SelKind; id: string };
};
export type FilterKey = "op" | "status" | "version" | "joined" | "fn" | "party" | "size" | "outcome" | "action" | "cat" | "q" | "days";
/** A change to the view. `null` clears a filter. */
export type Patch = { [K in keyof NetState]?: NetState[K] | null };

const text = (v: unknown, max = 200) => (typeof v === "string" ? v.replace(/[^\p{L}\p{N} ._:~&+/()'’,-]/gu, "").trim().slice(0, max) : "");
const pick = <T extends string>(v: unknown, list: readonly T[]): T | undefined => list.find((x) => x === v);

/** Reads untrusted input (the address bar, or the Agent) into a valid state. Anything unknown is dropped. */
export function parseState(raw: Record<string, unknown>): NetState {
  const focus = text(raw["focus"], 120);
  const s: NetState = { view: pick(raw["view"], VIEWS) ?? (focus ? "ecosystem" : "map"), days: DAY_WINDOWS.find((d) => d === Number(raw["days"])) ?? 180 };
  const op = text(raw["op"]); if (op) s.op = op;
  const st = pick(raw["status"], STATUSES); if (st) s.status = st;
  const version = text(raw["version"], 24); if (version) s.version = version;
  if (typeof raw["joined"] === "string" && /^\d{4}-\d{2}$/.test(raw["joined"])) s.joined = raw["joined"];
  const fn = pick(raw["fn"], FN_IDS); if (fn) s.fn = fn;
  const party = text(raw["party"]); if (party) s.party = party;
  const size = pick(raw["size"], SIZES); if (size) s.size = size;
  const outcome = pick(raw["outcome"], OUTCOMES); if (outcome) s.outcome = outcome;
  const action = text(raw["action"], 120); if (action) s.action = action;
  const cat = text(raw["cat"], 80); if (cat) s.cat = cat;
  const q = text(raw["q"], 80); if (q) s.q = q;
  const sel = typeof raw["sel"] === "string" ? raw["sel"] : focus ? `project~${focus}` : "";
  const cut = sel.indexOf("~");
  if (cut > 0) { const kind = pick(sel.slice(0, cut), SEL_KINDS), id = text(sel.slice(cut + 1), 240); if (kind && id) s.sel = { kind, id }; }
  return s;
}
export function toSearch(s: NetState): string {
  const p = new URLSearchParams();
  if (s.view !== "map") p.set("view", s.view);
  if (s.days !== 180) p.set("days", String(s.days));
  for (const k of ["op", "status", "version", "joined", "fn", "party", "size", "outcome", "action", "cat", "q"] as const) { const v = s[k]; if (v) p.set(k, v); }
  if (s.sel) p.set("sel", `${s.sel.kind}~${s.sel.id}`);
  const out = p.toString();
  return out ? `?${out}` : "";
}
export function applyPatch(s: NetState, patch: Patch): NetState {
  const next = { ...s } as Record<string, unknown>;
  for (const [k, v] of Object.entries(patch)) { if (v === null || v === undefined || v === "") delete next[k]; else next[k] = v; }
  next["view"] ??= "map"; next["days"] ??= 180;
  return next as NetState;
}

/** Which views each filter can really narrow. The interface marks a filter as idle elsewhere instead of implying it applied. */
export const APPLIES: Record<FilterKey, View[]> = {
  op: ["map", "validators", "operators", "governance", "economy"],
  status: ["map", "validators", "operators"],
  version: ["map", "validators", "operators"],
  joined: ["map", "validators", "operators"],
  fn: ["activity"],
  party: ["transfers", "economy"],
  size: ["transfers"],
  outcome: ["governance"],
  action: ["governance"],
  cat: ["ecosystem"],
  q: ["map", "transfers", "validators", "operators", "governance", "economy", "ecosystem"],
  days: ["activity", "governance", "economy"],
};
export function chipLabel(k: FilterKey, s: NetState): string {
  switch (k) {
    case "op": return s.op === SELF ? "Self-sponsored" : `Operator: ${pretty(s.op ?? "")}`;
    case "status": return `Seen: ${STATUS_SHORT[s.status!].toLowerCase()}`;
    case "version": return s.version === "none" ? "No version reported" : `Version ${s.version}`;
    case "joined": return `Licence dated ${monthLabel(s.joined ?? "")}`;
    case "fn": return FUNCTIONS[s.fn!].label;
    case "party": return `Party: ${short(s.party ?? "")}`;
    case "size": return SIZE_LABEL[s.size!];
    case "outcome": return `Vote: ${(OUTCOME_LABEL[s.outcome ?? ""] ?? "").toLowerCase()}`;
    case "action": return plainAction(s.action ?? "");
    case "cat": return `Category: ${s.cat}`;
    case "q": return `Contains “${s.q}”`;
    case "days": return `Last ${s.days} days`;
  }
}
export function activeFilters(s: NetState): FilterKey[] {
  return (Object.keys(APPLIES) as FilterKey[]).filter((k) => (k === "days" ? s.days !== 180 : !!s[k]));
}

/* ---------- formatting ---------- */

export const short = (party: string) => party.split("::")[0] || party;
export const pretty = (name: string) => short(name).replace(/-/g, " ");
export const num = (n: number, d = 0) => (Number.isFinite(n) ? n.toLocaleString("en-US", { maximumFractionDigits: d, minimumFractionDigits: d }) : "—");
export const compact = (n: number) => (Number.isFinite(n) ? Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 2 }).format(n) : "—");
export const pct = (n: number, d = 1) => (Number.isFinite(n) ? `${n.toFixed(d)}%` : "—");
export const monthLabel = (m: string) => (/^\d{4}-\d{2}/.test(m) ? new Date(`${m.slice(0, 7)}-15T00:00:00Z`).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" }) : m);
export const dayLabel = (d: string) => (d ? new Date(`${d.slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }) : "—");
export const stampLabel = (iso: string) => (iso && Number.isFinite(Date.parse(iso)) ? `${new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "UTC" })} UTC` : "—");
export function ago(iso: string, now: number): string {
  if (!iso) return "never";
  const s = Math.max(0, (now - Date.parse(iso)) / 1000);
  return s < 60 ? `${Math.round(s)}s ago` : s < 3600 ? `${Math.round(s / 60)}m ago` : s < 86400 ? `${Math.round(s / 3600)}h ago` : `${Math.round(s / 86400)}d ago`;
}
export const plainAction = (a: string) => (/^SRARC_SetConfig$/.test(a) ? "Set network rules config" : /^CRARC_.*SetConfig$|^AmuletRules_SetConfig$/.test(a) ? "Set Canton Coin rules config" : plainChoice(a.replace(/^(SRARC|CRARC|ARC)_/, "").replace(/^(DsoRules|AmuletRules)_/, "")) || a);

/* ---------- selections over the data ---------- */

/**
 * The date on a licence is when its current record was written, not always when the validator joined: over 200
 * records were written within minutes on this day, though many of those validators had been active long before.
 */
export const BATCH_DAY = "2025-07-06";
/** The source stopped counting validator check-in rounds here (May 2026). Later licences have no round record. */
export const LAST_COUNTED_ROUND = 93_925;
export type V = Validator & { self: boolean; status: Status; rel: number };
/** Activity windows are measured from the time the data was observed, so an old snapshot is never shown as "quiet". */
export function toValidators(rows: ValidatorRow[], observedAt: string): V[] {
  const now = Date.parse(observedAt) || Date.now();
  return rows.map(([id, sponsor, first, last, miss, version, created, lastSeen]) => {
    const v: Validator = { id, name: short(id), sponsor, first, last, miss, version, created, lastSeen };
    return { ...v, self: !sponsor, status: status(v, now), rel: last > 0 ? reliability(v) : NaN };
  });
}
export function filterValidators(list: V[], s: NetState, skip?: FilterKey): V[] {
  const q = skip === "q" ? "" : (s.q ?? "").toLowerCase();
  return list.filter((v) =>
    (skip === "op" || !s.op || (s.op === SELF ? v.self : v.sponsor === s.op)) &&
    (skip === "status" || !s.status || v.status === s.status) &&
    (skip === "version" || !s.version || (s.version === "none" ? !v.version : v.version === s.version)) &&
    (skip === "joined" || !s.joined || v.created.startsWith(s.joined)) &&
    (!q || v.id.toLowerCase().includes(q) || v.sponsor.toLowerCase().includes(q)));
}
export type Group = { key: string; label: string; value: number };
export function countBy<T>(list: T[], key: (x: T) => string, label: (k: string) => string = (k) => k): Group[] {
  const m = new Map<string, number>();
  for (const x of list) { const k = key(x); m.set(k, (m.get(k) ?? 0) + 1); }
  return [...m].map(([k, value]) => ({ key: k, label: label(k), value })).sort((a, b) => b.value - a.value || a.label.localeCompare(b.label));
}
export function sumBy<T>(list: T[], key: (x: T) => string, val: (x: T) => number, label: (k: string) => string = (k) => k): Group[] {
  const m = new Map<string, number>();
  for (const x of list) { const k = key(x); m.set(k, (m.get(k) ?? 0) + val(x)); }
  return [...m].map(([k, value]) => ({ key: k, label: label(k), value })).sort((a, b) => b.value - a.value || a.label.localeCompare(b.label));
}
export function filterTransfers(rows: Transfer[], s: NetState): Transfer[] {
  const q = (s.q ?? "").toLowerCase(), p = s.party ?? "";
  const is = (a: string) => (p.includes("::") ? a === p : short(a) === p);
  return rows.filter((t) => (!p || is(t.from) || is(t.to)) && (!s.size || sizeOf(t.amount) === s.size) && (!q || t.from.toLowerCase().includes(q) || t.to.toLowerCase().includes(q)));
}
const since = (days: number, now: number) => new Date(now - days * 86_400_000).toISOString();
export function filterProposals(rows: Proposal[], s: NetState, now: number, skip?: FilterKey): Proposal[] {
  const q = (s.q ?? "").toLowerCase(), from = s.days === 180 ? "" : since(s.days, now);
  return rows.filter((p) => (skip === "op" || !s.op || s.op === p.requester) && (skip === "outcome" || !s.outcome || p.status === s.outcome) && (skip === "action" || !s.action || p.action === s.action) && p.created >= from && (!q || `${p.title} ${p.reason} ${p.requester}`.toLowerCase().includes(q)));
}
export function filterGrants(rows: Grant[], s: NetState, now: number): Grant[] {
  const q = (s.q ?? "").toLowerCase(), from = s.days === 180 ? "" : since(s.days, now);
  return rows.filter((g) => g.at >= from && (!s.party || g.party === s.party || short(g.party) === s.party) && (!q || `${g.reason} ${g.party}`.toLowerCase().includes(q)));
}
/** Complete days only: the newest day is still filling up. */
export const fullDays = (days: Day[]) => days.slice(0, -1);
export const windowDays = (days: Day[], n: number) => (n >= 180 ? days : days.slice(-(n + 1)));
export const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
export const median = (a: number[]) => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2; };
export const change = (now: number, then: number) => (then > 0 ? ((now - then) / then) * 100 : NaN);
export function weekTrend(days: Day[]) {
  const f = fullDays(days).map((d) => d.tx), a = mean(f.slice(-7)), b = mean(f.slice(-14, -7));
  return { now: a, before: b, change: change(a, b) };
}

/* ---------- insights ---------- */

export type Insight = { id: string; lead: string; body: string; patch?: Patch; action?: string };
const list = <T,>(...x: (T | false | undefined)[]) => x.filter(Boolean) as T[];

export function coreInsights(core: Core, all: V[], s: NetState): Insight[] {
  const shown = filterValidators(all, s), narrowed = shown.length !== all.length, n = shown.length;
  const who = narrowed ? "In this selection" : "Across the network";
  const active = shown.filter((v) => v.status === "live" || v.status === "recent");
  const newest = core.totals.version;
  const onNew = active.filter((v) => v.version === newest).length;
  const behind = active.filter((v) => v.version && v.version !== newest);
  const topOld = countBy(behind, (v) => v.version)[0];
  const sponsors = countBy(shown.filter((v) => !v.self), (v) => v.sponsor, pretty);
  const top = sponsors[0], sponsored = sponsors.reduce((a, g) => a + g.value, 0);
  const quiet = shown.filter((v) => v.status === "dormant").length;
  const share = (l: V[]) => (l.length ? (l.filter((v) => v.status === "dormant").length / l.length) * 100 : NaN), own = share(shown.filter((v) => v.self)), other = share(shown.filter((v) => !v.self));
  const dated = shown.filter((v) => v.created !== BATCH_DAY), joins = countBy(dated, (v) => v.created.slice(0, 7));
  return list<Insight>(
    active.length > 0 && !s.version && { id: "version", lead: `${pct((onNew / active.length) * 100, 0)} on ${newest}`, body: `${who}, ${num(onNew)} of ${num(active.length)} validators active in the last day run the current release.${topOld ? ` The largest group behind is ${topOld.key}, with ${num(topOld.value)}.` : ""}`, ...(topOld ? { patch: { view: "validators", version: topOld.key } as Patch, action: `Show ${topOld.key}` } : {}) },
    !!top && !s.op && sponsored > 4 && { id: "sponsor", lead: `${pct((top.value / sponsored) * 100, 0)} from one sponsor`, body: `${top.label} sponsored ${num(top.value)} of the ${num(sponsored)} licences here that name another party as sponsor.`, patch: { op: top.key }, action: `Filter to ${top.label}` },
    !s.op && !s.status && Number.isFinite(own) && Number.isFinite(other) && Math.abs(own - other) > 15 && { id: "split", lead: `${pct(other, 0)} against ${pct(own, 0)}`, body: `${who}, ${pct(other, 0)} of licences sponsored by a super validator are quiet, against ${pct(own, 0)} of self-sponsored ones.`, patch: { op: SELF }, action: "Show self-sponsored" },
    n > 0 && !s.status && { id: "quiet", lead: `${num(quiet)} quiet`, body: `${who}, ${pct((quiet / n) * 100, 0)} of licences have not been active for 30 days, or were never seen active. A licence is not proof of a running node.`, patch: { view: "validators", status: "dormant" }, action: "Show quiet licences" },
    joins.length > 1 && !s.joined && { id: "joins", lead: monthLabel(joins[0]!.key), body: `The busiest month for licences still on record${narrowed ? " in this selection" : ""}, with ${num(joins[0]!.value)}. This leaves out the batch re-dated on ${dayLabel(BATCH_DAY)}.`, patch: { view: "validators", joined: joins[0]!.key }, action: "Show that month" },
  );
}
const signed = (n: number) => `${n >= 0 ? "Up" : "Down"} ${Math.abs(n).toFixed(Math.abs(n) < 20 ? 1 : 0)}%`;
export function activityInsights(core: Core): Insight[] {
  const w = weekTrend(core.days), full = fullDays(core.days), first = full.slice(0, 30), last = full.slice(-30), a = mean(first.map((d) => d.tx)), b = mean(last.map((d) => d.tx)), long = change(b, a);
  const peak = [...full].sort((x, y) => y.tx - x.tx)[0];
  return list<Insight>(
    full.length > 90 && Number.isFinite(long) && { id: "a-long", lead: `${signed(long)} in six months`, body: `The last 30 full days averaged ${compact(b)} transactions a day. The 30 days from ${dayLabel(first[0]!.day)} averaged ${compact(a)}.`, patch: { view: "activity", days: 180 }, action: "Show six months" },
    Number.isFinite(w.change) && { id: "a-week", lead: `${signed(w.change)} this week`, body: `Transactions averaged ${compact(w.now)} a day over the last 7 full days, against ${compact(w.before)} in the 7 before.`, patch: { view: "activity", days: 30 }, action: "Show 30 days" },
    !!peak && { id: "a-peak", lead: dayLabel(peak!.day), body: `The busiest day in the six months held here, with ${num(peak!.tx)} transactions.`, patch: { view: "activity", sel: { kind: "day", id: peak!.day } }, action: "Open that day" },
  );
}
export function transferInsights(rows: Transfer[], loaded: number): Insight[] {
  if (rows.length < 3) return [];
  const total = rows.reduce((a, t) => a + t.amount, 0), to = sumBy(rows, (t) => t.to, (t) => t.amount), n = countBy(rows, (t) => t.to);
  const big = [...rows].sort((a, b) => b.amount - a.amount)[0]!;
  const note = rows.length === loaded ? `these ${num(loaded)} transfers` : `the ${num(rows.length)} matching transfers`;
  return list<Insight>(
    to.length > 1 && { id: "t-top", lead: `${pct((to[0]!.value / total) * 100, 0)} to one party`, body: `${short(to[0]!.key)} received the most Canton Coin in ${note}.`, patch: { party: to[0]!.key }, action: "Follow this party" },
    to.length > 1 && { id: "t-busy", lead: `${num(n[0]!.value)} payments in`, body: `${short(n[0]!.key)} received payments most often in ${note}.`, patch: { party: n[0]!.key }, action: "Follow this party" },
    { id: "t-size", lead: `${num(median(rows.map((t) => t.amount)), 2)} CC`, body: `The middle transfer by size. The largest was ${compact(big.amount)} CC, so the average (${compact(total / rows.length)} CC) is a poor guide.`, patch: { sel: { kind: "transfer", id: String(big.id) } }, action: "Open the largest" },
  );
}
export function governanceInsights(rows: Proposal[], now: number): Insight[] {
  if (!rows.length) return [];
  const open = rows.filter((p) => p.status === "in_progress").sort((a, b) => a.before.localeCompare(b.before)), closed = rows.filter((p) => p.status !== "in_progress");
  const passed = closed.filter((p) => p.status === "executed").length, by = countBy(rows, (p) => p.requester, pretty)[0]!, act = countBy(rows, (p) => p.action, plainAction)[0]!;
  const next = open.find((p) => Date.parse(p.before) > now);
  return list<Insight>(
    closed.length > 0 && { id: "g-pass", lead: `${pct((passed / closed.length) * 100, 0)} executed`, body: `${num(passed)} of ${num(closed.length)} closed proposals here took effect.`, patch: { outcome: "rejected" }, action: "Show rejected" },
    !!next && { id: "g-open", lead: `${num(open.length)} open`, body: `The next vote to close is “${next!.title}”, on ${stampLabel(next!.before)}.`, patch: { sel: { kind: "proposal", id: next!.id } }, action: "Open proposal" },
    countBy(rows, (p) => p.requester).length > 1 && { id: "g-by", lead: `${pct((by.value / rows.length) * 100, 0)} from one operator`, body: `${by.label} raised ${num(by.value)} of ${num(rows.length)} proposals.`, patch: { op: by.key }, action: `Filter to ${by.label}` },
    countBy(rows, (p) => p.action).length > 1 && { id: "g-act", lead: `${num(act.value)} alike`, body: `The most common request is “${act.label}”.`, patch: { action: act.key }, action: "Show these" },
  );
}
export function economyInsights(e: Economy, rounds: Round[]): Insight[] {
  const total = e.rewards30.reduce((a, n) => a + n.amount, 0), week = e.rewards7.reduce((a, n) => a + n.amount, 0), top = e.rewards30[0];
  const pace = change(week / 7, total / 30), ben = [...e.beneficiaries].sort((a, b) => b.total - a.total)[0];
  const half = rounds.length >> 1, late = mean(rounds.slice(0, half).map((r) => r.coupons)), early = mean(rounds.slice(half).map((r) => r.coupons)), shift = change(late, early);
  return list<Insight>(
    !!top && total > 0 && { id: "e-top", lead: `${pct((top!.amount / total) * 100, 0)} to one operator`, body: `${pretty(top!.name)} was issued ${compact(top!.amount)} CC in 30 days, shared across ${num(top!.beneficiaries.length)} reward parties.`, patch: { view: "operators", sel: { kind: "operator", id: top!.name } }, action: "See who shares it" },
    Number.isFinite(pace) && { id: "e-pace", lead: `${pace >= 0 ? "+" : "−"}${Math.abs(pace).toFixed(1)}% pace`, body: `Super validator rewards ran at ${compact(week / 7)} CC a day this week, against a 30-day average of ${compact(total / 30)}.` },
    !!ben && e.fund.allocated > 0 && { id: "e-fund", lead: `${pct((ben!.total / e.fund.allocated) * 100, 0)} of allocations`, body: `${short(ben!.party)} holds the largest share of development fund allocations, over ${num(ben!.grants)} grants.`, patch: { view: "economy", party: ben!.party }, action: "Show its grants" },
    Number.isFinite(shift) && { id: "e-app", lead: `${shift >= 0 ? "+" : "−"}${Math.abs(shift).toFixed(0)}% app coupons`, body: `App coupons per round across the newest ${num(half)} rounds, against the ${num(rounds.length - half)} before them.`, patch: { view: "activity" }, action: "Open activity" },
  );
}
