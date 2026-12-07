import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { User } from "@supabase/supabase-js";
import { Download, RefreshCw, ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getCompanyIntelligence } from "./company-intelligence.functions";
import { acquisitionLabel, countBy, summarizeCompanies } from "./analytics-math";
import { GoldenNetwork } from "./GoldenNetwork";
import { NetworkRegistry } from "./NetworkRegistry";
import type { AnalyticsEvent, CompanyIntelligenceData, RegistryCompany } from "./types";

const when = (iso: string) => new Date(iso).toLocaleString("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true }) + " EST";
const confidence = (value: AnalyticsEvent["attribution_confidence"]) => value === "verified_network" ? "Verified network" : value === "organization_hint" ? "Organization hint" : "Unattributed";

function Stat({ label, value, detail }: { label: string; value: string | number; detail: string }) {
  return <div className="rounded-lg border border-border bg-card/40 p-4"><div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div><div className="mt-2 text-2xl font-semibold tabular-nums text-foreground">{value}</div><div className="mt-1 text-xs text-muted-foreground">{detail}</div></div>;
}

function SignIn({ onSignedIn }: { onSignedIn: (user: User) => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setError("");
    const result = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (result.error || !result.data.user) { setError(result.error?.message ?? "Sign in failed"); return; }
    onSignedIn(result.data.user);
  };
  return (
    <section className="mx-auto mt-10 max-w-md rounded-xl border border-border bg-card/40 p-6">
      <ShieldCheck className="h-7 w-7 text-primary" aria-hidden="true" />
      <h2 className="mt-4 text-lg font-semibold text-foreground">Administrator sign in</h2>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">Company activity, shortened networks and verified CIDR records are private. Sign in with an administrator account to view them.</p>
      <form onSubmit={submit} className="mt-5 grid gap-3">
        <Input type="email" required autoComplete="email" placeholder="Email" value={email} onChange={(event) => setEmail(event.target.value)} />
        <Input type="password" required autoComplete="current-password" placeholder="Password" value={password} onChange={(event) => setPassword(event.target.value)} />
        <Button disabled={busy}>{busy ? "Signing in…" : "Sign in"}</Button>
      </form>
      {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
    </section>
  );
}

function csvCell(value: unknown) { return `"${String(value ?? "").replaceAll('"', '""')}"`; }
function exportEvents(events: AnalyticsEvent[]) {
  const columns = ["occurred_at", "company_slug", "attribution_confidence", "event_type", "path", "target", "referrer_host", "utm_source", "utm_medium", "utm_campaign", "network_prefix", "organization", "asn", "session_key", "expires_at"];
  const csv = [columns.join(","), ...events.map((event) => columns.map((column) => csvCell(event[column as keyof AnalyticsEvent])).join(","))].join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = url; anchor.download = `company-intelligence-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(anchor); anchor.click(); anchor.remove(); URL.revokeObjectURL(url);
}

export function CompanyIntelligencePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "verified_network" | "organization_hint">("all");
  useEffect(() => {
    void supabase.auth.getUser().then(({ data }) => { setUser(data.user); setAuthReady(true); });
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") setUser(session?.user ?? null);
    });
    return () => listener.subscription.unsubscribe();
  }, []);
  const intelligence = useQuery({
    queryKey: ["company-intelligence"],
    queryFn: () => getCompanyIntelligence(),
    enabled: authReady && !!user,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const data = intelligence.data;
  const registryQuery = useQuery({
    queryKey: ["company-intelligence-registry"],
    enabled: !!data,
    queryFn: async () => {
      const response = await fetch("/canton/data/registry.json");
      if (!response.ok) throw new Error("Registry snapshot unavailable");
      return (await response.json() as { projects?: RegistryCompany[] }).projects ?? [];
    },
    staleTime: 60 * 60_000,
  });
  const githubQuery = useQuery({
    queryKey: ["company-intelligence-github"],
    enabled: !!data,
    queryFn: async () => {
      const response = await fetch("/canton/data/registry-gh.json");
      if (!response.ok) throw new Error("GitHub snapshot unavailable");
      return (await response.json() as { gh?: Record<string, { repos?: number; score?: number }> }).gh ?? {};
    },
    staleTime: 60 * 60_000,
  });
  const events = useMemo(() => data?.events ?? [], [data]);
  const companies = useMemo(() => registryQuery.data ?? [], [registryQuery.data]);
  const companyMap = useMemo(() => new Map(companies.map((company) => [company.id, company])), [companies]);
  const summaries = useMemo(() => summarizeCompanies(events), [events]);
  const visibleSummaries = useMemo(() => summaries.filter((summary) => filter === "all" || (filter === "verified_network" ? summary.verified : events.some((event) => event.company_slug === summary.slug && event.attribution_confidence === "organization_hint"))), [summaries, filter, events]);
  const selectedSummary = summaries.find((summary) => summary.slug === selected) ?? null;
  const selectedEvents = selected ? events.filter((event) => event.company_slug === selected) : events.filter((event) => event.company_slug);
  const acquisition = useMemo(() => countBy(events.filter((event) => event.company_slug && event.event_type === "page_view").map(acquisitionLabel)), [events]);
  const github = githubQuery.data ?? {};
  const companyName = (slug: string | null) => slug ? companyMap.get(slug)?.name ?? slug : "Unattributed";

  const signOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/", replace: true });
  };

  return (
    <main className="py-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2"><h1 className="text-2xl font-semibold text-foreground">Company Intelligence</h1><span className="rounded-md border border-primary px-2 py-0.5 text-[11px] uppercase tracking-wide text-primary">Private</span></div>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">Consent-based company network attribution across the Project Registry, with acquisition sources, on-site actions and public GitHub context.</p>
        </div>
        {user && <Button variant="outline" onClick={() => void signOut()}>Sign out</Button>}
      </div>
      {!authReady && <p className="mt-8 text-sm text-muted-foreground">Checking administrator access…</p>}
      {authReady && !user && <SignIn onSignedIn={(nextUser) => { setUser(nextUser); void queryClient.invalidateQueries({ queryKey: ["company-intelligence"] }); }} />}
      {authReady && !!user && intelligence.isPending && <p className="mt-8 text-sm text-muted-foreground">Loading private company activity…</p>}
      {authReady && !!user && intelligence.isError && <section className="mt-8 max-w-2xl rounded-xl border border-border bg-card/40 p-5"><h2 className="text-base font-semibold text-foreground">Administrator access required</h2><p className="mt-2 text-sm leading-6 text-muted-foreground">This account is signed in but has no administrator role. No company analytics records have been returned.</p></section>}
      {data && <Dashboard data={data} companies={companies} companyMap={companyMap} github={github} events={events} summaries={summaries} visibleSummaries={visibleSummaries} selected={selected} setSelected={setSelected} selectedSummary={selectedSummary} selectedEvents={selectedEvents} acquisition={acquisition} filter={filter} setFilter={setFilter} companyName={companyName} refreshing={intelligence.isFetching} refresh={async () => { await intelligence.refetch(); }} />}
    </main>
  );
}

function Dashboard({ data, companies, companyMap, github, events, summaries, visibleSummaries, selected, setSelected, selectedSummary, selectedEvents, acquisition, filter, setFilter, companyName, refreshing, refresh }: {
  data: CompanyIntelligenceData;
  companies: RegistryCompany[];
  companyMap: Map<string, RegistryCompany>;
  github: Record<string, { repos?: number; score?: number }>;
  events: AnalyticsEvent[];
  summaries: ReturnType<typeof summarizeCompanies>;
  visibleSummaries: ReturnType<typeof summarizeCompanies>;
  selected: string | null;
  setSelected: (slug: string | null) => void;
  selectedSummary: ReturnType<typeof summarizeCompanies>[number] | null;
  selectedEvents: AnalyticsEvent[];
  acquisition: ReturnType<typeof countBy>;
  filter: "all" | "verified_network" | "organization_hint";
  setFilter: (filter: "all" | "verified_network" | "organization_hint") => void;
  companyName: (slug: string | null) => string;
  refreshing: boolean;
  refresh: () => Promise<unknown>;
}) {
  const sessions = new Set(events.map((event) => event.session_key)).size;
  const verifiedCompanies = summaries.filter((summary) => summary.verified).length;
  return <>
    <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
      <p className="text-xs text-muted-foreground">30-day window · Updated {when(data.generatedAt)} · {events.length.toLocaleString()} events</p>
      <div className="flex gap-2"><Button variant="outline" size="sm" disabled={!events.length} onClick={() => exportEvents(events)}><Download className="mr-2 h-4 w-4" />Export CSV</Button><Button variant="outline" size="sm" disabled={refreshing} onClick={() => void refresh()}><RefreshCw className="mr-2 h-4 w-4" />{refreshing ? "Refreshing…" : "Refresh"}</Button></div>
    </div>
    <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Stat label="Attributed companies" value={summaries.length} detail="Registry-linked organizations" />
      <Stat label="Consented tab sessions" value={sessions} detail="Not returning-visitor identities" />
      <Stat label="Verified companies" value={verifiedCompanies} detail="Matched to an active CIDR" />
      <Stat label="Active CIDR records" value={data.networks.filter((network) => network.active).length} detail="Administrator verified" />
    </div>
    <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.65fr)_minmax(280px,1fr)]">
      <GoldenNetwork companies={visibleSummaries} registry={companyMap} github={github} selected={selected} onSelect={setSelected} />
      <section className="rounded-xl border border-border bg-card/40 p-5">
        <h2 className="text-base font-semibold text-foreground">Acquisition sources</h2>
        <p className="mt-1 text-sm text-muted-foreground">First observed source for each attributed tab session.</p>
        <div className="mt-4 space-y-3">{acquisition.slice(0, 10).map((source) => {
          const max = acquisition[0]?.count ?? 1;
          return <div key={source.label}><div className="flex justify-between gap-3 text-sm"><span className="truncate text-foreground">{source.label}</span><span className="tabular-nums text-muted-foreground">{source.count}</span></div><div className="mt-1 h-1.5 rounded bg-muted"><div className="h-full rounded bg-primary" style={{ width: `${source.count / max * 100}%` }} /></div></div>;
        })}</div>
        {!acquisition.length && <p className="mt-4 text-sm text-muted-foreground">No attributed acquisition data yet.</p>}
        <div className="mt-6 border-t border-border pt-4 text-xs leading-5 text-muted-foreground">Attribution identifies a possible organization network, not an individual. Organization hints are weaker than verified CIDR matches.</div>
      </section>
    </div>

    <section className="mt-6 rounded-xl border border-border bg-card/40 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-base font-semibold text-foreground">Registry company activity</h2><p className="mt-1 text-sm text-muted-foreground">Select a row to focus the network map and activity timeline.</p></div><div className="flex rounded-md border border-border p-1">{(["all", "verified_network", "organization_hint"] as const).map((value) => <button key={value} type="button" onClick={() => setFilter(value)} className={`rounded px-2.5 py-1 text-xs ${filter === value ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}>{value === "all" ? "All" : value === "verified_network" ? "Verified" : "Hints"}</button>)}</div></div>
      <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[800px] text-left text-sm"><thead className="text-xs text-muted-foreground"><tr className="border-b border-border"><th className="py-2 pr-4 font-medium">Company</th><th className="py-2 pr-4 font-medium">Confidence</th><th className="py-2 pr-4 font-medium">Sessions</th><th className="py-2 pr-4 font-medium">Views / events</th><th className="py-2 pr-4 font-medium">GitHub repos</th><th className="py-2 font-medium">Last activity</th></tr></thead><tbody>
        {visibleSummaries.map((summary) => <tr key={summary.slug} onClick={() => setSelected(summary.slug)} className={`cursor-pointer border-b border-border/60 hover:bg-accent/50 ${selected === summary.slug ? "bg-accent/50" : ""}`}><td className="py-3 pr-4 font-medium text-foreground">{companyName(summary.slug)}</td><td className="py-3 pr-4 text-muted-foreground">{summary.verified ? "Verified network" : "Organization hint"}</td><td className="py-3 pr-4 tabular-nums text-foreground">{summary.sessions.size}</td><td className="py-3 pr-4 tabular-nums text-foreground">{summary.pageViews} / {summary.events}</td><td className="py-3 pr-4 tabular-nums text-foreground">{github[summary.slug]?.repos ?? 0}</td><td className="py-3 text-muted-foreground">{when(summary.lastSeen)}</td></tr>)}
      </tbody></table>{!visibleSummaries.length && <p className="py-8 text-center text-sm text-muted-foreground">No company activity matches this filter yet.</p>}</div>
    </section>

    {selectedSummary && <section className="mt-6 rounded-xl border border-primary bg-card/40 p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-lg font-semibold text-foreground">{companyName(selectedSummary.slug)}</h2><p className="mt-1 text-sm text-muted-foreground">{selectedSummary.sessions.size} sessions · {selectedSummary.events} events · Sources: {[...selectedSummary.sources].join(", ")}</p></div><Button variant="outline" size="sm" onClick={() => setSelected(null)}>Clear selection</Button></div><div className="mt-3 flex flex-wrap gap-4 text-sm text-muted-foreground"><span>GitHub: {github[selectedSummary.slug]?.repos ?? 0} repos · score {(github[selectedSummary.slug]?.score ?? 0).toFixed(1)}</span>{companyMap.get(selectedSummary.slug)?.website && <a className="text-primary hover:underline" href={companyMap.get(selectedSummary.slug)?.website ?? undefined} target="_blank" rel="noreferrer">Company website</a>}</div></section>}

    <section className="mt-6 rounded-xl border border-border bg-card/40 p-5"><h2 className="text-base font-semibold text-foreground">{selectedSummary ? `${companyName(selectedSummary.slug)} activity` : "Attributed activity timeline"}</h2><div className="mt-3 divide-y divide-border">{selectedEvents.slice(0, 100).map((event) => <div key={event.id} className="grid gap-2 py-3 text-sm md:grid-cols-[150px_minmax(0,1fr)_150px_180px]"><span className="text-muted-foreground">{when(event.occurred_at)}</span><span className="min-w-0 text-foreground"><span className="font-medium">{event.event_type.replaceAll("_", " ")}</span> · {event.path}{event.target ? ` → ${event.target}` : ""}</span><span className="text-muted-foreground">{confidence(event.attribution_confidence)}</span><span className="font-mono text-xs text-muted-foreground">{event.network_prefix}</span></div>)}</div>{!selectedEvents.length && <p className="py-6 text-sm text-muted-foreground">No attributed actions are available yet.</p>}</section>

    <div className="mt-6"><NetworkRegistry networks={data.networks} companies={companies} onChanged={refresh} /></div>
    <section className="mt-6 rounded-xl border border-border bg-card/40 p-5"><h2 className="text-base font-semibold text-foreground">Data governance & handling</h2><div className="mt-4 grid gap-4 text-sm leading-6 text-muted-foreground md:grid-cols-2 xl:grid-cols-4"><p><strong className="text-foreground">No full IPs.</strong> The server keeps a salted HMAC-SHA256 hash and IPv4 /24 or IPv6 /48 prefix. Full addresses are discarded.</p><p><strong className="text-foreground">Consent first.</strong> Collection starts only after a visitor accepts company analytics. Rejecting stores no company-attribution event.</p><p><strong className="text-foreground">Limited retention.</strong> Events expire after 30 days. Cached RIPE organization hints expire after seven days; failed lookups expire after one hour.</p><p><strong className="text-foreground">Restricted access.</strong> Only server-verified administrators can read events or manage CIDRs. Exports contain no IP hash and no individual profile.</p></div></section>
  </>;
}
