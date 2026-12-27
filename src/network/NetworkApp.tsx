import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useRouterState } from "@tanstack/react-router";
import { Link2, X } from "lucide-react";
import { KitSelect } from "@/components/ui/kit-select";
import { PageHeader } from "@/components/site/PageHeader";
import { compareVersion } from "@/validators/validator-math";
import { askAgent, setNetworkBridge } from "./agent-bridge";
import { Failed, Loading, Older, Spark } from "./charts";
import { useCore, useEconomy, useGovernance, useRegistry, useTransfers } from "./data";
import { Detail } from "./Detail";
import { EcosystemView, ecosystemInsights } from "./Ecosystem";
import { ExplorerView } from "./ExplorerTab";
import {
  APPLIES, activityInsights, DAY_WINDOWS, FN_IDS, FUNCTIONS, OUTCOMES, OUTCOME_LABEL, SELF, SIZES, SIZE_LABEL, STATUSES, STATUS_SHORT, VIEWS, VIEW_LABEL, activeFilters, applyPatch, change, chipLabel, compact, coreInsights, countBy, economyInsights, filterProposals, filterTransfers, fullDays, governanceInsights, mean, monthLabel, num, parseState, plainAction, pretty, stampLabel, toSearch, toValidators, transferInsights, weekTrend,
  type Core, type FilterKey, type Insight, type NetState, type Patch, type V, type View,
} from "./model";
import { ActivityView, EconomyView, GovernanceView, MapView, OperatorsView, TransfersView, ValidatorsView, type ViewProps } from "./views";
import "./network.css";

/** The address bar is the only store of the view, so links, Back and the Agent all share it. */
function useNetState() {
  const router = useRouter(), raw = useRouterState({ select: (r) => r.location.searchStr });
  const s = useMemo(() => parseState(Object.fromEntries(new URLSearchParams(raw))), [raw]), last = useRef(s); last.current = s;
  const set = useCallback((next: NetState, replace = false) => {
    if (toSearch(next) === toSearch(last.current)) return;
    last.current = next;
    const search: Record<string, unknown> = Object.fromEntries(new URLSearchParams(toSearch(next))); if (search["days"]) search["days"] = Number(search["days"]);
    void router.navigate({ to: "/network", search: search as never, replace, resetScroll: false });
  }, [router]);
  const go = useCallback((p: Patch, replace = false) => set(applyPatch(last.current, p), replace), [set]);
  return { s, go, set };
}

const STARTERS: Record<View, string[]> = {
  map: ["What stands out in the validators on screen?", "Which sponsor has the most quiet licences?", "Show me licences dated last month"],
  activity: ["Is network activity rising or falling?", "What are most ledger updates doing right now?", "Show the last 30 days"],
  transfers: ["Who is receiving the most Canton Coin here?", "Show only the largest transfers", "What does a typical transfer look like?"],
  validators: ["How many validators are behind on version?", "Show quiet licences on old versions", "Who sponsors the most validators?"],
  operators: ["Which super validator earns the most, and why?", "How are rewards shared out?", "Compare the two largest nodes"],
  governance: ["What is being voted on now?", "Which proposals were rejected, and why?", "Who raises the most proposals?"],
  economy: ["Where is the development fund going?", "How much of the fund is left?", "Which grants are the largest?"],
  ecosystem: ["Which companies are most connected?", "Show me the custody companies", "What evidence links these companies?"],
  explorer: ["What is the network doing right now?", "Is activity rising or falling this week?", "Who is receiving the most Canton Coin?"],
};

function Headline({ core, go }: { core: Core; go: (p: Patch) => void }) {
  const t = core.totals, b = core.baseline, week = weekTrend(core.days), full = fullDays(core.days).map((d) => d.tx), long = full.length > 90 ? change(mean(full.slice(-30)), mean(full.slice(0, 30))) : NaN, since = Date.parse(core.asOf.stats.at) - Date.parse(b.at) > 86_400_000 ? new Date(b.at).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }) : "";
  const delta = (now: number, then: number) => (since ? `${now >= then ? "+" : "−"}${compact(Math.abs(now - then))} since ${since}` : "");
  const tiles: { label: string; value: string; note: string; patch: Patch }[] = [
    { label: "Validator licences", value: num(t.validators), note: delta(t.validators, b.totals.validators), patch: { view: "validators" } },
    { label: "Parties", value: compact(t.parties), note: delta(t.parties, b.totals.parties), patch: { view: "transfers" } },
    { label: "Canton Coin supply", value: compact(t.cc), note: `$${compact(t.cc * t.price)} at $${t.price.toFixed(4)}`, patch: { view: "economy" } },
    { label: "Rewards issued", value: `${compact(t.rewards)} CC`, note: delta(t.rewards, b.totals.rewards), patch: { view: "operators" } },
    { label: "Super validator nodes", value: num(t.operators), note: `Running release ${t.version}`, patch: { view: "operators" } },
    { label: "Featured apps", value: num(t.apps), note: delta(t.apps, b.totals.apps), patch: { view: "activity", fn: "app" } },
  ];
  return <div className="nx-headbox"><section className="nx-head" aria-label="Headline numbers">
    <button type="button" className="nx-lead" onClick={() => go({ view: "activity", sel: null })}><span>Transactions a day, 7-day average</span><b>{compact(week.now)}</b><small className={week.change >= 0 ? "up" : "down"}>{Number.isFinite(week.change) ? `${week.change >= 0 ? "Up" : "Down"} ${Math.abs(week.change).toFixed(1)}% on the week before` : ""}</small><small>{Number.isFinite(long) ? `${long >= 0 ? "Up" : "Down"} ${Math.abs(long).toFixed(0)}% on six months ago` : ""}</small><small>{compact(t.transactions)} since launch</small><Spark values={full} /></button>
    <div className="nx-tiles">{tiles.map((x) => <button type="button" key={x.label} onClick={() => go({ ...x.patch, sel: null })}><span>{x.label}</span><b>{x.value}</b><small>{x.note}</small></button>)}</div>
  </section></div>;
}

function Filters({ s, go, all }: { s: NetState; go: (p: Patch, replace?: boolean) => void; all: V[] }) {
  const gov = useGovernance(s.view === "governance"), reg = useRegistry(s.view === "ecosystem"), [q, setQ] = useState(s.q ?? ""), [copied, setCopied] = useState(false), typed = useRef(s.q ?? "");
  useEffect(() => { if ((s.q ?? "") !== typed.current) { typed.current = s.q ?? ""; setQ(s.q ?? ""); } }, [s.q]);
  useEffect(() => { const t = setTimeout(() => { const v = q.trim(); if (v !== typed.current) { typed.current = v; go({ q: v || null }, true); } }, 280); return () => clearTimeout(t); }, [q, go]);
  // The open tab is brought into view inside the tab bar, so a shared link to a late tab shows it selected on a phone.
  const tabs = useRef<HTMLElement>(null);
  useEffect(() => { const bar = tabs.current, on = bar?.querySelector<HTMLElement>("[aria-current]"); if (bar && on) bar.scrollLeft = on.offsetLeft - bar.offsetLeft - (bar.clientWidth - on.offsetWidth) / 2; }, [s.view]);
  const fits = (k: FilterKey) => APPLIES[k].includes(s.view), sel = (k: FilterKey, label: string, any: string, options: [string, string][]) => fits(k) && options.length > 0 && <KitSelect key={k} aria-label={label} className="nx-select" value={String(s[k as "op"] ?? "")} onChange={(e) => go({ [k]: e.target.value || null } as Patch)}><option value="">{any}</option>{s[k as "op"] && !options.some(([v]) => v === s[k as "op"]) ? <option value={s[k as "op"]}>{chipLabel(k, s)}</option> : null}{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</KitSelect>;
  const ops = useMemo(() => countBy(all.filter((v) => !v.self), (v) => v.sponsor, pretty).map((g): [string, string] => [g.key, g.label]), [all]), versions = useMemo(() => [...new Set(all.map((v) => v.version).filter(Boolean))].sort((a, b) => compareVersion(b, a)).map((v): [string, string] => [v, `Version ${v}`]), [all]), months = useMemo(() => [...new Set(all.map((v) => v.created.slice(0, 7)))].filter(Boolean).sort().reverse().map((m): [string, string] => [m, `Dated ${monthLabel(m)}`]), [all]);
  const chips = activeFilters(s);
  return <div className="nx-filters">
    <nav className="nx-tabs" aria-label="Network views" ref={tabs}>{VIEWS.map((v) => <button type="button" key={v} aria-current={s.view === v ? "page" : undefined} onClick={(e) => { go({ view: v, sel: null }); e.currentTarget.scrollIntoView({ block: "nearest", inline: "center" }); }}>{VIEW_LABEL[v]}</button>)}</nav>
    <div className="nx-controls">
      {fits("q") && <input type="search" className="nx-search" value={q} maxLength={80} placeholder={s.view === "ecosystem" ? "Find a company" : "Find a name or party"} aria-label="Search this view" onChange={(e) => setQ(e.target.value)} />}
      {sel("op", "Operator", "Any operator", s.view === "map" || s.view === "validators" ? [[SELF, "Self-sponsored"], ...ops] : ops)}
      {sel("status", "Last seen", "Seen any time", STATUSES.map((k) => [k, `Seen: ${STATUS_SHORT[k].toLowerCase()}`]))}{sel("version", "Version", "Any version", versions)}{sel("joined", "Licence month", "Dated any month", months)}
      {sel("fn", "Ledger function", "Every function", FN_IDS.map((k) => [k, FUNCTIONS[k].label]))}{sel("size", "Transfer size", "Any size", SIZES.map((k) => [k, SIZE_LABEL[k]]))}
      {sel("outcome", "Vote outcome", "Any outcome", OUTCOMES.map((k) => [k, OUTCOME_LABEL[k]!]))}{sel("action", "Request", "Any request", countBy(gov.data?.proposals ?? [], (p) => p.action, plainAction).map((g) => [g.key, g.label]))}
      {sel("cat", "Category", "Any category", countBy(reg.data?.projects.flatMap((c) => c.categories ?? []) ?? [], (c) => c).map((g) => [g.key, g.label]))}
      {fits("days") && <KitSelect aria-label="Date window" className="nx-select" value={String(s.days)} onChange={(e) => go({ days: Number(e.target.value) as NetState["days"] })}>{DAY_WINDOWS.map((d) => <option key={d} value={d}>{d === 180 ? (s.view === "activity" ? "Six months" : "All dates") : `Last ${d} days`}</option>)}</KitSelect>}
      <button type="button" className="nx-btn nx-share" onClick={() => void navigator.clipboard.writeText(window.location.href).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1600); })}><Link2 size={14} aria-hidden="true" /><span aria-live="polite">{copied ? "Link copied" : "Copy link"}</span></button>
    </div>
    {chips.length > 0 && <div className="nx-chips" aria-label="Active filters" role="group">{chips.map((k) => <button type="button" key={k} className={`nx-chip${fits(k) ? "" : " idle"}`} title={fits(k) ? "Remove filter" : "Kept for other views. It does not change this one."} aria-label={`Remove filter: ${chipLabel(k, s)}${fits(k) ? "" : " (not used in this view)"}`} onClick={() => go({ [k]: null } as Patch)}>{chipLabel(k, s)}{!fits(k) && <em>not used here</em>}<X size={12} aria-hidden="true" /></button>)}
      <button type="button" className="nx-text" onClick={() => go(Object.fromEntries(chips.map((k) => [k, null])) as Patch)}>Clear all</button></div>}
  </div>;
}

function Insights({ core, all, s, now, go }: ViewProps) {
  const e = useEconomy(s.view === "economy" || s.view === "operators"), g = useGovernance(s.view === "governance"), t = useTransfers(s.view === "transfers"), r = useRegistry(s.view === "ecosystem");
  const list = useMemo((): Insight[] => {
    if (s.view === "transfers") { const rows = t.data?.pages.flatMap((p) => p.rows) ?? []; return transferInsights(filterTransfers(rows, s), rows.length); }
    if (s.view === "governance") return g.data ? governanceInsights(filterProposals(g.data.proposals, s, now), now) : [];
    if (s.view === "economy" || s.view === "operators") return e.data ? economyInsights(e.data, core.rounds) : [];
    if (s.view === "activity") return activityInsights(core);
    if (s.view === "ecosystem") return r.data ? ecosystemInsights(r.data, s) : [];
    if (s.view === "explorer") return [];
    return [...(s.view === "map" && !activeFilters(s).length ? activityInsights(core).slice(0, 1) : []), ...coreInsights(core, all, s)];
  }, [s, core, all, now, e.data, g.data, t.data, r.data]);
  const [q, setQ] = useState("");
  return <section className="nx-insights" aria-label="Insights">
    {list.length > 0 && <><h2>What the data shows</h2><ul>{list.map((i) => <li key={i.id}><b>{i.lead}</b><p>{i.body}</p>{i.patch && <button type="button" className="nx-text" onClick={() => go(i.patch!)}>{i.action}</button>}</li>)}</ul></>}
    <form className="nx-ask" onSubmit={(ev) => { ev.preventDefault(); const v = q.trim(); if (v) { askAgent(v); setQ(""); } }}>
      <h2>Ask about this view</h2><p className="nx-note">The Agent sees your filters and can move the page for you.</p>
      <div><input value={q} maxLength={500} onChange={(ev) => setQ(ev.target.value)} aria-label="Question for the Agent" placeholder="Ask the Agent" /><button type="submit" className="nx-btn main" disabled={!q.trim()}>Ask</button></div>
      <ul>{STARTERS[s.view].map((x) => <li key={x}><button type="button" className="nx-text" onClick={() => askAgent(x)}>{x}</button></li>)}</ul>
    </form>
  </section>;
}

const VIEW: Record<View, (p: ViewProps) => React.ReactNode> = { map: MapView, activity: ActivityView, transfers: TransfersView, validators: ValidatorsView, operators: OperatorsView, governance: GovernanceView, economy: EconomyView, ecosystem: EcosystemView, explorer: ExplorerView };

export function NetworkApp() {
  const { s, go, set } = useNetState(), core = useCore(s.view === "explorer"), [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(t); }, []);
  const c = core.data, all = useMemo(() => (c ? toValidators(c.validators, c.asOf.validators.at) : []), [c]);
  useEffect(() => {
    const f = activeFilters(s).filter((k) => APPLIES[k].includes(s.view)).map((k) => chipLabel(k, s));
    setNetworkBridge({ search: () => toSearch(s), label: [VIEW_LABEL[s.view], ...f].join(", "), starters: STARTERS[s.view], apply: (q) => set(parseState(Object.fromEntries(new URLSearchParams(q)))) });
  }, [s, set]);
  useEffect(() => () => setNetworkBridge(null), []);
  const View = VIEW[s.view];
  return <main className="nx">
    <PageHeader eyebrow="Canton MainNet" primary="The Canton Network" secondary="From headline to single record" lede="Every number here opens. Filter once and the filter follows you from the map to votes, rewards and transfers." />
    {core.isError && !c ? <Failed what="Network data" retry={() => void core.refetch()} /> : !c ? <Loading label="Reading the network" tall /> : <>
      <Older asOf={c.asOf} />
      <Headline core={c} go={go} />
      <Filters s={s} go={go} all={all} />
      {/* The Explorer brings its own record panel, so it takes the full width and the page's Detail panel is left out. */}
      <div className={s.view === "explorer" ? "nx-body full" : "nx-body"}><div className="nx-main"><View key={s.view} core={c} all={all} s={s} now={now} go={go} /></div>
        <div className="nx-side">{s.view !== "explorer" && <Detail core={c} all={all} s={s} now={now} go={go} />}<Insights core={c} all={all} s={s} now={now} go={go} /></div></div>
      <p className="nx-foot">Totals as of {stampLabel(c.asOf.stats.at)}, validators as of {stampLabel(c.asOf.validators.at)}. Source: Canton MainNet public scan data through Lighthouse, and the Canton Signals company registry. Private transactions on Canton are visible only to the parties in them, so they are counted in totals but cannot be opened here.</p>
    </>}
  </main>;
}
