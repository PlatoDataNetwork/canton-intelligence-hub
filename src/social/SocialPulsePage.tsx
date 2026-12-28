import { useMemo, useState } from "react";
import { getRouteApi, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Activity, Download, ExternalLink, Eye, Heart, LayoutGrid, Link2, List, MessageCircle, Radio, Repeat2, Search, Send, Users } from "lucide-react";
import { PageHeader } from "@/components/site/PageHeader";
import { Input } from "@/components/ui/input";
import { KitSelect } from "@/components/ui/kit-select";
import { Button } from "@/components/ui/button";
import { loadRegistryData, type Project } from "@/components/dashboard/registry-data";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { getXData } from "@/xdata/x-data.functions";
import { legacyBundle } from "@/xdata/x-history";
import { engagement, summarize, type XAccountData, type XPost } from "@/xdata/x-data";
import { filterPosts, type AccountPost, type PostFilters } from "@/xdata/x-filters";
import { getSocialSweep } from "./social-sweep.functions";
import { projectHref } from "@/site/registry-site";
import { SocialAccountCard } from "./SocialAccountCard";
import { SOCIAL_LANES, socialLaneFromSlug, socialLaneSlug, type SocialLane } from "./social-lanes";
import {
  PINNED_HANDLES, POSTURES, PLATFORMS, attachLive, channelCoverage, companyPostures, filterAccounts, linkHosts,
  ownedOnlyAccounts, platformLabel, postingClock, publishingCadence, pulseSummary, sectorPresence,
  socialAccounts, sortAccounts, topPosts, SORTS,
  type BrandAccount, type Posture, type SocialProject,
} from "./social-pulse";
import { mergeDeveloperAccounts, socialDevelopersQuery } from "./developer-accounts";
import { SCOPES, SCOPE_LABELS } from "@/developers/data";
import "./social-pulse.css";

const route = getRouteApi("/_dashboard/social");
const regQuery = queryOptions({ queryKey: ["registry-data"], queryFn: loadRegistryData, staleTime: 60 * 60_000 });

const n = (v: number | null | undefined) => (typeof v === "number" ? v.toLocaleString("en-US") : "—");
const pct = (v: number, d = 1) => `${(v * 100).toFixed(d)}%`;
const when = (s?: string) => (s ? new Date(s).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "—");

/** The same ranking choices the X Data page offers, so a post ranks identically on both pages. */
const RANKS = [["recent", "Newest"], ["engagement", "Most engaged"], ["impressions", "Most viewed"],
  ["likes", "Most liked"], ["reposts", "Most reposted"], ["replies", "Most replies"],
  ["saves", "Most saved"], ["clicks", "Most clicked"], ["rate", "Top rate"]] as const;

/** Exports the stream exactly as filtered and ranked on screen. */
function exportStream(posts: AccountPost[]) {
  const keys = ["handle", "id", "createdAt", "kind", "text", "impressions", "engagements", "likes", "reposts", "replies", "quotes", "bookmarks", "linkClicks", "profileClicks"] as const;
  const quote = (v: unknown) => `"${String(v ?? "").replaceAll('"', '""')}"`;
  const rows = posts.map((p) => [p.handle, p.id, p.createdAt, p.reply ? "reply" : "post", p.text, p.impressions,
    engagement(p), p.likes, p.reposts, p.replies, p.quotes, p.bookmarks, p.linkClicks ?? "", p.profileClicks ?? ""]);
  const csv = [keys.join(","), ...rows.map((r) => r.map(quote).join(","))].join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url; a.download = "canton-social-pulse-posts.csv"; a.click();
  URL.revokeObjectURL(url);
}

function Kpi({ l, v, s, accent }: { l: string; v: React.ReactNode; s?: React.ReactNode; accent?: boolean }) {
  return <div className="sp-kpi"><div className="l">{l}</div><div className={`v${accent ? " accent" : ""}`}>{v}</div>{s && <div className="s">{s}</div>}</div>;
}

function Lane({ title, lede, children }: { title: string; lede: string; children?: React.ReactNode }) {
  return <div className="sp-lane"><div><h2>{title}</h2><p>{lede}</p></div>{children}</div>;
}

/** Downloads the directory exactly as filtered, so the identify lane is portable. */
function exportAccounts(accounts: BrandAccount[]) {
  const keys = ["handle", "companies", "developers", "developer_scopes", "organizations", "channels", "posture", "pulse", "owned", "tracked", "followers", "posts_read", "likes", "reposts", "replies", "impressions"] as const;
  const quote = (v: unknown) => `"${String(v ?? "").replaceAll('"', '""')}"`;
  const rows = accounts.map((a) => [a.handle, a.companies.map((c) => c.name).join("; "), (a.developers ?? []).map((d) => d.name).join("; "), [...new Set((a.developers ?? []).map((d) => d.scope))].join("; "), [...new Set((a.developers ?? []).flatMap((d) => d.organizations))].join("; "), a.channels.join("; "), a.posture, a.pulseBreakdown ? a.pulse : "", a.owned, !!a.live,
    a.live?.followers ?? "", a.live?.posts.length ?? "", a.live?.metrics.likes ?? "", a.live?.metrics.reposts ?? "", a.live?.metrics.replies ?? "", a.live?.metrics.impressions ?? ""]);
  const csv = [keys.join(","), ...rows.map((r) => r.map(quote).join(","))].join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url; a.download = "canton-social-pulse-accounts.csv"; a.click();
  URL.revokeObjectURL(url);
}

export function SocialPulsePage() {
  const registry = useSuspenseQuery(regQuery).data;
  const developersQuery = useQuery({ ...socialDevelopersQuery, retry: false });
  const xFn = useServerFn(getXData);
  // The live bundle is metered and may be unavailable; the directory must still render without it.
  // The @CantonSignals record (the only tracked account), seen as the one-account bundle this page reads.
  const xq = useQuery({ queryKey: ["x-data"], queryFn: () => xFn(), select: legacyBundle, staleTime: 30 * 60_000, retry: false });
  // The rotating directory sweep: posts read from registry companies we do not own, accumulated a
  // few accounts a day. Optional — the lane must still render when it is empty or unavailable.
  const sweepFn = useServerFn(getSocialSweep);
  const sq = useQuery({ queryKey: ["social-sweep"], queryFn: () => sweepFn(), staleTime: 30 * 60_000, retry: false });
  const search = route.useSearch();
  const navigate = route.useNavigate();
  const lane = socialLaneFromSlug(search.tab);
  const setLane = (next: SocialLane) => void navigate({ search: (p) => ({ ...p, tab: socialLaneSlug(next) }), resetScroll: false });
  const set = (k: "q" | "posture" | "channel" | "focus" | "tracked" | "sort" | "type" | "scope" | "organization", v: string) =>
    void navigate({ search: (p) => ({ ...p, [k]: v || undefined }), replace: true, resetScroll: false });

  const [view, setView] = useState<"grid" | "list">(() => (typeof localStorage !== "undefined" && localStorage.getItem("ci-socview") === "list" ? "list" : "grid"));
  const switchView = (v: "grid" | "list") => { setView(v); localStorage.setItem("ci-socview", v); };
  const [limit, setLimit] = useState(48);
  const [flipped, setFlipped] = useState<string | null>(null);
  const [saved, setSaved] = useState<Record<string, true>>(() => { try { return JSON.parse(localStorage.getItem("ci-soc-saved") || "{}"); } catch { return {}; } });
  const toggleSave = (h: string) => setSaved((o) => { const next = { ...o }; if (next[h]) delete next[h]; else next[h] = true; localStorage.setItem("ci-soc-saved", JSON.stringify(next)); return next; });

  const projects: SocialProject[] = useMemo(() => registry.projects.map((p: Project) => ({
    id: p.id, name: p.name, logo: p.logo, focus: p.focus,
    blurb: p.card?.blurb || p.tagline?.text || p.descriptions[0]?.text,
    links: p.links, adoption: { news_mentions: p.adoption?.news_mentions ?? 0 }, relationship_count: p.relationship_count,
  })), [registry]);

  const accounts = useMemo(() => {
    const built = socialAccounts(projects, (id) => (registry.gh[id]?.repos ?? 0) > 0);
    const merged = mergeDeveloperAccounts(built, developersQuery.data ?? []);
    attachLive(merged, xq.data);
    return [...ownedOnlyAccounts(merged, xq.data), ...merged];
  }, [projects, registry.gh, xq.data, developersQuery.data]);
  const filteredAccounts = useMemo(() => filterAccounts(accounts, search), [accounts, search]);
  const organizations = useMemo(() => [...new Set((developersQuery.data ?? []).flatMap((d) => d.organizations))].sort(), [developersQuery.data]);
  const developerCount = new Set(accounts.flatMap((a) => (a.developers ?? []).map((d) => d.id))).size;

  const allSummary = useMemo(() => pulseSummary(accounts, projects), [accounts, projects]);
  const summary = lane === "Pulse" ? pulseSummary(filteredAccounts, projects) : allSummary;
  // Posture is counted over every registry company, not over the accounts: an account is in this
  // directory only because a directory published its handle, so it always has a channel.
  const postures = useMemo(() => companyPostures(projects, (id) => (registry.gh[id]?.repos ?? 0) > 0), [projects, registry.gh]);
  // One definition of "tracked", matching pulseSummary: an account that errored is not measured,
  // so counting it here made the lane header and the lede disagree on the same screen.
  const tracked = useMemo(() => accounts.filter((a) => a.live && !a.live.error), [accounts]);
  const cadence = useMemo(() => publishingCadence(accounts, 28), [accounts]);
  const best = useMemo(() => topPosts(accounts, 10), [accounts]);
  const allPosts = useMemo(() => accounts.flatMap((a) => (a.live?.posts ?? []).map((post) => ({ handle: a.handle, post })))
    .sort((x, y) => y.post.createdAt.localeCompare(x.post.createdAt)), [accounts]);
  const allHosts = useMemo(() => linkHosts(summary.entities.links), [summary]);
  const hosts = allHosts.slice(0, 10);
  // X rewrites every outbound link as a t.co shortener and we do not resolve them, so a host list
  // that is only t.co is correct but says nothing — label it rather than let it read as a bug.
  const shortenedOnly = allHosts.length > 0 && allHosts.every((h) => h.host === "t.co");
  const sectors = useMemo(() => [...new Set(accounts.flatMap((a) => a.companies.map((c) => c.focus).filter(Boolean)))].sort() as string[], [accounts]);
  const siteQ = useQuery({ queryKey: ["site-stats"], queryFn: () => fetch("/canton/data/site-stats.json").then((r) => r.json()), staleTime: 60 * 60_000, retry: false });
  const overQ = useQuery({ queryKey: ["overview-stats"], queryFn: () => fetch("/api/public/overview-stats").then((r) => r.json()), staleTime: 10 * 60_000, retry: false });
  /**
   * What this desk publishes, read live from the same endpoints the Overview and Network tabs use,
   * so the card can never drift from them. A figure a source does not return is left out rather
   * than guessed, which is why each row is only added when it has a value.
   */
  const deskStats = useMemo(() => {
    const site = siteQ.data ?? {}, over = overQ.data?.stats ?? {};
    const own = accounts.find((x) => PINNED_HANDLES.has(x.handle.toLowerCase()));
    const rows: Array<[string, string]> = [];
    const add = (label: string, v: unknown) => { if (typeof v === "number" && isFinite(v)) rows.push([label, n(v)]); };
    add("Signals indexed", over.signals);
    add("News stories", over.news);
    add("Registry companies", site.projects);
    add("Repositories tracked", site.repositories);
    add("Developers", site.developers);
    add("X accounts mapped", summary.accounts);
    if (own?.live && !own.live.error) {
      add("Followers", own.live.followers);
      rows.push(["Engagement rate", own.live.metrics.impressions ? pct(own.live.metrics.engagements / own.live.metrics.impressions, 2) : "—"]);
    }
    return rows;
  }, [siteQ.data, overQ.data, accounts, summary.accounts]);

  const coverage = useMemo(() => channelCoverage(projects), [projects]);
  const sectors2 = useMemo(() => sectorPresence(projects, 10), [projects]);
  const leaders = useMemo(() => filteredAccounts.filter((a) => a.pulseBreakdown).sort((a, b) => b.pulse - a.pulse || a.handle.localeCompare(b.handle)).slice(0, 12), [filteredAccounts]);
  const clock = useMemo(() => postingClock(allPosts.map(({ post }) => post)), [allPosts]);
  const clockMax = Math.max(1, ...clock);

  // The post stream reuses the X Data page's own filter + summary logic, so the two pages can never
  // disagree about what a post scored. Filter state is local: the lane is already in the URL.
  const [pf, setPf] = useState<PostFilters>({ account: "all", query: "", days: "all", start: "", end: "", kind: "all", sort: "recent" });
  const setPf1 = (k: keyof PostFilters, v: string) => { setPf((o) => ({ ...o, [k]: v })); setPage(1); };
  const [postView, setPostView] = useState<"table" | "cards">("table");
  const [perPage, setPerPage] = useState<number | "all">("all");
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState<AccountPost | null>(null);
  /**
   * Owned accounts plus every company the rotation has read so far, as one list, so the stream
   * filters and ranks them all through the X Data page's own filterPosts.
   */
  const streamAccounts = useMemo(() => {
    const owned = xq.data?.accounts ?? [];
    if (!sq.data?.posts?.length) return owned;
    const byHandle = new Map<string, XPost[]>();
    for (const { handle, post } of sq.data.posts) {
      const k = handle.toLowerCase();
      (byHandle.get(k) ?? byHandle.set(k, []).get(k)!).push(post);
    }
    const meta = new Map(sq.data.accounts.map((a) => [a.handle.toLowerCase(), a]));
    const swept = [...byHandle.entries()]
      .filter(([k]) => !owned.some((o) => o.handle.toLowerCase() === k))
      .map(([k, posts]) => {
        const m = meta.get(k);
        return { handle: m?.handle ?? k, name: m?.name, avatar: m?.avatar, followers: m?.followers,
          postCount: m?.postCount, fetchedAt: m?.fetchedAt ?? sq.data!.generatedAt, posts } as XAccountData;
      })
      .sort((a, b) => a.handle.localeCompare(b.handle));
    return [...owned, ...swept];
  }, [xq.data, sq.data]);
  const sweptHandles = useMemo(() => new Set(streamAccounts.slice(tracked.length).map((a) => a.handle)), [streamAccounts, tracked.length]);
  const streamPosts = useMemo(
    () => filterPosts(streamAccounts, pf, xq.data?.generatedAt ?? sq.data?.generatedAt ?? new Date().toISOString()),
    [streamAccounts, pf, xq.data, sq.data],
  );
  const streamSummary = useMemo(() => summarize(streamPosts), [streamPosts]);
  // X returns impressions only for accounts we own, so a swept row's impression count is absent,
  // not zero. Rate is therefore computed over the owned rows alone — mixing them would divide the
  // whole stream's engagements by only part of its impressions and report a rate that is too high.
  const ownedStreamPosts = useMemo(() => streamPosts.filter((p) => !sweptHandles.has(p.handle)), [streamPosts, sweptHandles]);
  const ownedSummary = useMemo(() => summarize(ownedStreamPosts), [ownedStreamPosts]);
  const seen = (p: AccountPost) => !sweptHandles.has(p.handle);
  const size = perPage === "all" ? Math.max(1, streamPosts.length) : perPage;
  const pages = Math.max(1, Math.ceil(streamPosts.length / size));
  const curPage = Math.min(page, pages);
  const streamShown = perPage === "all" ? streamPosts : streamPosts.slice((curPage - 1) * size, curPage * size);

  const rows = useMemo(() => sortAccounts(filteredAccounts, search.sort || "pulse"), [filteredAccounts, search.sort]);
  const channelCounts = useMemo(() => PLATFORMS.filter(([k]) => accounts.some((a) => a.channels.includes(k))), [accounts]);

  const jumpTo = (handle: string) => { setLane("Identify"); set("q", handle); };
  const cadenceMax = Math.max(1, ...cadence.map((d) => d.posts + d.replies));

  const counts: Record<SocialLane, number> = {
    Pulse: summary.accounts, Identify: rows.length, Tracking: tracked.length,
    Publishing: streamAccounts.reduce((t, a) => t + (a.posts?.length ?? 0), 0),
  };

  return (
    <main className="sp">
      <PageHeader as="header" eyebrow="Community intelligence" primary="Canton Social Pulse."
        secondary="Identify. Track. Publish."
        lede={`Recorded company and developer X accounts, read as one system: ${n(accounts.length)} unique accounts, representing ${n(developerCount)} developers and ${n(new Set(accounts.flatMap((a) => a.companies.map((c) => c.id))).size)} registry companies. ${allSummary.tracked ? `Live post metrics cover the ${n(allSummary.tracked)} accounts we read from the X API; the rest are identified, not measured.` : "Live post metrics are unavailable right now, so every account is shown as identified, not measured."}`} />

      <div className="sp-tabs" role="tablist" aria-label="Social Pulse lanes">
        {SOCIAL_LANES.map((l) => (
          <button key={l} role="tab" aria-selected={lane === l} onClick={() => setLane(l)}>
            {l === "Pulse" ? <Activity size={15} /> : l === "Identify" ? <Search size={15} /> : l === "Tracking" ? <Radio size={15} /> : <Send size={15} />}
            {l}<span className="n">{n(counts[l])}</span>
          </button>
        ))}
      </div>

      {(lane === "Pulse" || lane === "Identify") && <>
        <div className="sp-filters" role="group" aria-label="Account directory filters">
          <KitSelect aria-label="Filter by account type" value={search.type || ""} onChange={(e) => { setLimit(48); set("type", e.target.value); }}>
            <option value="">Companies and developers</option><option value="companies">Company accounts</option><option value="developers">Developer accounts</option>
          </KitSelect>
          <KitSelect aria-label="Filter by developer scope" value={search.scope || ""} onChange={(e) => { setLimit(48); set("scope", e.target.value); }}>
            <option value="">All developer scopes</option>{SCOPES.map((scope) => <option key={scope} value={scope}>{SCOPE_LABELS[scope]}</option>)}
          </KitSelect>
          <KitSelect aria-label="Filter by developer organization" value={search.organization || ""} onChange={(e) => { setLimit(48); set("organization", e.target.value); }}>
            <option value="">All developer organizations</option>{organizations.map((org) => <option key={org} value={org}>{org}</option>)}
          </KitSelect>
          <Button variant="outline" onClick={() => { setLimit(48); void navigate({ search: { tab: socialLaneSlug(lane) }, replace: true, resetScroll: false }); }}>Clear filters</Button>
        </div>
        {developersQuery.isPending && <p className="sp-note">Loading recorded developer X accounts… Company accounts remain available.</p>}
        {developersQuery.isError && <p className="sp-note">Developer X accounts could not be loaded. Company accounts remain available.</p>}
      </>}

      {lane === "Pulse" && (
        <>
          <Lane title="The ecosystem's social footprint" lede="Company and developer X accounts from the public directories. Account filters apply to the totals and ranking; channel, sector and posture panels describe registry companies. Identifying an account is free — the handle is already in a published link — so these figures cover all of it, while the live metrics further down cover only the accounts we pay to read." />
          <div className="sp-tools"><Button variant="outline" onClick={() => setLane("Identify")}>Browse matching accounts ({n(rows.length)})</Button></div>
          <div className="sp-kpis">
            <Kpi l="X accounts held" v={n(summary.accounts)} accent s={`${n(summary.companies)} companies · ${n(new Set(filteredAccounts.flatMap((a) => (a.developers ?? []).map((d) => d.id))).size)} developers`} />
            <Kpi l="Companies with a channel" v={pct(summary.socialShare, 0)} s={`of ${n(summary.projects)} registry companies publish at least one of ${PLATFORMS.length} channels`} />
            <Kpi l="Read live from X" v={n(summary.tracked)} s="accounts whose posts, likes and impressions are pulled from the X API" />
            <Kpi l="Audience tracked" v={n(summary.followers)} s="followers across tracked accounts; not unique people" />
            <Kpi l="Engagements in sample" v={n(summary.metrics.engagements)} s={`${n(summary.metrics.impressions)} impressions · ${summary.metrics.impressions ? pct(summary.metrics.rate, 2) : "—"} rate`} />
          </div>

          <div className="sp-split">
            <section>
              <Lane title="Channel coverage" lede={`Which of the ${PLATFORMS.length} channels the ecosystem actually publishes, by company. Click a bar to filter the directory.`} />
              <div className="sp-bars">{coverage.map((c) => (
                <button key={c.key} type="button" aria-pressed={search.channel === c.key}
                  onClick={() => { set("channel", search.channel === c.key ? "" : c.key); setLimit(48); setLane("Identify"); }}>
                  <span>{c.label}</span>
                  <i><em style={{ width: `${(c.companies / (coverage[0]?.companies || 1)) * 100}%` }} /></i>
                  <b>{n(c.companies)}</b><small>{pct(c.share, 0)}</small>
                </button>
              ))}</div>
            </section>
            <section>
              <Lane title="Presence by sector" lede="How much of each sector publishes an X account. A big sector that is nearly silent on X is the gap worth knowing about." />
              <div className="sp-list"><div className="sp-scroll"><table>
                <thead><tr><th>Sector</th><th className="n">Companies</th><th className="n">On X</th><th className="n">Share</th></tr></thead>
                <tbody>{sectors2.map((r) => (
                  <tr key={r.focus}>
                    <td><button type="button" className="sp-linkish" onClick={() => { set("focus", search.focus === r.focus ? "" : r.focus); setLimit(48); setLane("Identify"); }}>{r.focus}</button></td>
                    <td className="n">{n(r.companies)}</td><td className="n">{n(r.onX)}</td>
                    <td className="n"><span className="sp-mini"><i style={{ width: `${r.share * 100}%` }} /></span>{pct(r.share, 0)}</td>
                  </tr>
                ))}</tbody>
              </table></div></div>
            </section>
          </div>

          <Lane title="Highest pulse" lede="The accounts that rank highest on channel breadth, indexed news and mapped relationships. Pulse is a percentile against the other accounts here — a research prompt, not a verdict, and it measures no audience figure." />
          {!leaders.length && <p className="sp-note">No company Pulse scores match these filters. Developer-only accounts are identified, not ranked against company news and relationships.</p>}
          <div className="sp-rank">{leaders.map((a, i) => (
            <button key={a.handle} type="button" onClick={() => jumpTo(a.handle)}>
              <span className="r">{i + 1}</span>
              <span className="h">@{a.handle}{a.live ? <em>live</em> : null}</span>
              <span className="c">{a.companies[0]?.name ?? "—"}{a.companies.length > 1 ? ` +${a.companies.length - 1}` : ""}</span>
              <span className="b"><i style={{ width: `${a.pulse}%` }} /></span>
              <b>{a.pulse}</b>
            </button>
          ))}</div>

          <Lane title="Posture — talking against building" lede={`All ${n(summary.projects)} registry companies, social channels cross-read against public code. The first two quadrants filter the account directory; the last two have no X account to list, which is the point of them.`} />
          <div className="sp-quad">
            {(Object.keys(POSTURES) as Posture[]).map((k) => {
              const listable = k === "amplified" || k === "broadcast";
              return listable ? (
                <button key={k} type="button" aria-pressed={search.posture === k}
                  onClick={() => { set("posture", search.posture === k ? "" : k); setLimit(48); setLane("Identify"); }}>
                  <b>{n(postures[k])}</b><em>{POSTURES[k][0]}</em><small>{POSTURES[k][1]}</small>
                </button>
              ) : (
                <div key={k} className="sp-quad-static">
                  <b>{n(postures[k])}</b><em>{POSTURES[k][0]}</em>
                  <small>{POSTURES[k][1]} No X account is published, so these companies cannot appear in the directory.</small>
                </div>
              );
            })}
          </div>
        </>
      )}

      {lane === "Identify" && (
        <>
          <Lane title={`${n(rows.length)} of ${n(accounts.length)} accounts`} lede="Every account here comes from a link a source directory already published — no handle is guessed from a company name, and identifying costs no X API read.">
            <div className="sp-tools" style={{ gridTemplateColumns: "auto auto" }}>
              <div className="vswitch" role="group" aria-label="Layout">
                <button type="button" className={view === "list" ? "on" : ""} aria-label="List view" title="List view" onClick={() => switchView("list")}><List size={16} /></button>
                <button type="button" className={view === "grid" ? "on" : ""} aria-label="Card view" title="Card view" onClick={() => switchView("grid")}><LayoutGrid size={16} /></button>
              </div>
              <Button variant="outline" size="sm" disabled={!rows.length} onClick={() => exportAccounts(rows)}><Download size={15} />Export CSV</Button>
            </div>
          </Lane>
          <div className="sp-tools" style={{ gridTemplateColumns: "1fr" }}>
            <Input type="search" placeholder="Search handle, company, developer or organization…" value={search.q || ""} onChange={(e) => { setLimit(48); set("q", e.target.value); }} />
          </div>
          <div className="sp-filters">
            <KitSelect aria-label="Filter by posture" value={search.posture || ""} onChange={(e) => { setLimit(48); set("posture", e.target.value); }}>
              <option value="">Any posture</option>{(Object.keys(POSTURES) as Posture[]).map((k) => <option key={k} value={k}>{POSTURES[k][0]}</option>)}
            </KitSelect>
            <KitSelect aria-label="Filter by channel" value={search.channel || ""} onChange={(e) => { setLimit(48); set("channel", e.target.value); }}>
              <option value="">Any channel</option>{channelCounts.map(([k, l]) => <option key={k} value={k}>Also on {l}</option>)}
            </KitSelect>
            <KitSelect aria-label="Filter by sector" value={search.focus || ""} onChange={(e) => { setLimit(48); set("focus", e.target.value); }}>
              <option value="">Any sector</option>{sectors.map((f) => <option key={f}>{f}</option>)}
            </KitSelect>
            <KitSelect aria-label="Filter by tracking state" value={search.tracked || ""} onChange={(e) => { setLimit(48); set("tracked", e.target.value); }}>
              <option value="">Tracked and listed</option><option value="tracked">Read live from X</option><option value="owned">Tracked brand (@CantonSignals)</option><option value="untracked">Directory-listed only</option>
            </KitSelect>
            <KitSelect aria-label="Sort accounts" value={search.sort || "pulse"} onChange={(e) => set("sort", e.target.value === "pulse" ? "" : e.target.value)}>
              {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </KitSelect>
          </div>
          {!rows.length ? <div className="sp-empty">No X account matches these filters.</div> : view === "grid" ? (
            <div className="rwa rwa-embed reg-rwc sp-cards"><div className="rw-grid">
              {rows.slice(0, limit).map((a) => (
                <SocialAccountCard key={a.handle} a={a} flipped={flipped === a.handle}
                  onFlip={() => setFlipped(flipped === a.handle ? null : a.handle)}
                  saved={!!saved[a.handle]} onSave={() => toggleSave(a.handle)}
                  postureOn={search.posture === a.posture}
                  onPosture={() => { setLimit(48); set("posture", search.posture === a.posture ? "" : a.posture); }}
                  deskStats={PINNED_HANDLES.has(a.handle.toLowerCase()) ? deskStats : undefined} />
              ))}
            </div></div>
          ) : (
            <div className="sp-list"><div className="sp-scroll"><table>
              <thead><tr><th>Account</th><th>Directory records</th><th>Channels</th><th>Posture</th><th className="n">Followers</th><th className="n">Likes</th><th className="n">Reposts</th><th className="n">Replies</th><th className="n">Impressions</th><th className="n">Pulse</th></tr></thead>
              <tbody>{rows.slice(0, limit).map((a) => {
                const live = a.live && !a.live.error ? a.live : undefined;
                return (
                  <tr key={a.handle}>
                    <td><div className="sp-handle">
                      {live?.avatar || a.companies[0]?.logo
                        ? <img src={live?.avatar?.replace("_normal", "_400x400") || a.companies[0]!.logo} alt="" loading="lazy" />
                        : <span className="ph">{(a.companies[0]?.name ?? a.handle)[0]!.toUpperCase()}</span>}
                      <div><b><a href={`https://x.com/${a.handle}`} target="_blank" rel="noopener noreferrer">@{a.handle}</a></b>
                        <small>{live?.name || a.companies[0]?.name || a.developers?.[0]?.name || "Unlisted brand"}</small></div>
                    </div></td>
                    <td>{a.companies.length
                      ? a.companies.slice(0, 2).map((c) => <Link key={c.id} className="sp-pill" to={projectHref(c.id) as "/"} search={{ tab: "social" }}>{c.name}</Link>)
                      : !a.developers?.length && <span className="sp-pill own">Owned brand</span>}{(a.developers ?? []).slice(0, 2).map((d) => <Link key={d.id} className="sp-pill" to="/developers/$devId" params={{ devId: d.id }}>{d.name}</Link>)}{a.companies.length > 2 && <span className="sp-pill">+{a.companies.length - 2}</span>}</td>
                    <td>{a.channels.map((c) => <span key={c} className="sp-pill">{platformLabel(c)}</span>)}</td>
                    <td>{POSTURES[a.posture][0]}</td>
                    {live
                      ? <><td className="n">{n(live.followers)}</td><td className="n">{n(live.metrics.likes)}</td><td className="n">{n(live.metrics.reposts)}</td><td className="n">{n(live.metrics.replies)}</td><td className="n">{n(live.metrics.impressions)}</td></>
                      : <td className="n na" colSpan={5}>Not read from X</td>}
                    <td className="n"><b>{a.pulseBreakdown ? a.pulse : "—"}</b></td>
                  </tr>
                );
              })}</tbody>
            </table></div></div>
          )}
          {rows.length > limit && <div className="sp-more"><Button variant="outline" onClick={() => setLimit(limit + 48)}>Show {Math.min(48, rows.length - limit)} more</Button></div>}
        </>
      )}

      {lane === "Tracking" && (
        <>
          <Lane title="Accounts read live from X" lede="Reading an account costs X API credits, so only these accounts carry real likes, reposts and impressions. Every other card on this page states presence and directory evidence instead of a number." />
          {xq.isError && <div className="sp-empty">The live X snapshot is unavailable right now, so no tracked metrics are shown. The account directory above is unaffected.</div>}
          {!xq.isError && !tracked.length && <div className="sp-empty">{xq.isPending ? "Loading the X snapshot…" : "No tracked account matched the directory."}</div>}
          {tracked.length > 0 && (
            <>
              <div className="sp-kpis">
                <Kpi l="Accounts tracked" v={n(tracked.length)} accent s={`snapshot ${when(xq.data?.generatedAt)}`} />
                <Kpi l="Posts read" v={n(summary.metrics.posts)} s="newest stored @CantonSignals posts; the full record is on the X Data page" />
                <Kpi l="Impressions" v={n(summary.metrics.impressions)} s="cumulative at snapshot time" />
                <Kpi l="Engagement rate" v={summary.metrics.impressions ? pct(summary.metrics.rate, 2) : "—"} s={`${n(summary.metrics.engagements)} engagements`} />
                <Kpi l="Extractions" v={n(summary.entities.links.length)} s={`links · ${n(summary.entities.hashtags.length)} hashtags · ${n(summary.entities.mentions.length)} mentions`} />
              </div>
              <div className="sp-list" style={{ marginBottom: 26 }}><div className="sp-scroll"><table>
                <thead><tr><th>Account</th><th className="n">Followers</th><th className="n">Posts on X</th><th className="n">Read</th><th className="n">Impressions</th><th className="n">Likes</th><th className="n">Reposts</th><th className="n">Replies</th><th className="n">Saves</th><th className="n">Link clicks</th><th className="n">Rate</th></tr></thead>
                <tbody>{tracked.map((a) => { const m = a.live!.metrics; return (
                  <tr key={a.handle}>
                    <td><div className="sp-handle"><div><b>@{a.handle}</b><small>{a.live!.error ? a.live!.error : a.live!.name || ""}</small></div></div></td>
                    <td className="n">{n(a.live!.followers)}</td><td className="n">{n(a.live!.postCount)}</td><td className="n">{n(m.posts)}</td>
                    <td className="n">{n(m.impressions)}</td><td className="n">{n(m.likes)}</td><td className="n">{n(m.reposts)}</td><td className="n">{n(m.replies)}</td>
                    <td className="n">{n(m.bookmarks)}</td><td className="n">{m.linkClicks == null ? <span className="na">—</span> : n(m.linkClicks)}</td>
                    <td className="n">{m.impressions ? pct(m.rate, 2) : <span className="na">—</span>}</td>
                  </tr>
                ); })}</tbody>
              </table></div></div>

              <Lane title="What these accounts point at" lede={shortenedOnly
                ? "X rewrites every outbound link as a t.co shortener. We extract the links but do not resolve them — that would mean fetching each one — so the destination host is not knowable from this sample."
                : "Every outbound link extracted from the posts we read, grouped by host."} />
              {hosts.length ? <div className="sp-list" style={{ marginBottom: 26 }}><div className="sp-scroll"><table>
                <thead><tr><th>Host</th><th className="n">Links in sample</th></tr></thead>
                <tbody>{hosts.map((h) => <tr key={h.host}><td>{h.host}</td><td className="n">{n(h.count)}</td></tr>)}</tbody>
              </table></div></div> : <div className="sp-empty">No outbound links in the loaded posts.</div>}

              <Lane title="Best posts in the sample" lede="Ranked by total engagement — likes, reposts, replies, quotes and saves." />
              <div className="sp-posts">{best.map(({ handle, post }) => (
                <article className="sp-post" key={`${handle}-${post.id}`}>
                  <div className="sp-post-head"><span>@{handle} · {when(post.createdAt)}{post.reply ? " · Reply" : ""}</span>
                    <a href={`https://x.com/${handle}/status/${post.id}`} target="_blank" rel="noopener noreferrer">Open on X</a></div>
                  <p>{post.text}</p>
                  <footer>
                    <span><Eye size={13} /> {n(post.impressions)}</span><span><Heart size={13} /> {n(post.likes)}</span>
                    <span><Repeat2 size={13} /> {n(post.reposts)}</span><span><MessageCircle size={13} /> {n(post.replies)}</span>
                    <span><Activity size={13} /> {n(engagement(post))} total</span>
                  </footer>
                </article>
              ))}</div>
            </>
          )}
        </>
      )}

      {lane === "Publishing" && (
        <>
          <Lane title="Live post stream" lede={sq.data
            ? `Posts from two sources, filtered and ranked by the X Data page's own logic. @CantonSignals, the one account we track, is read every 30 minutes with impressions and click metrics. Registry companies are read on a paid rotation — ${n(sq.data.cap)} accounts a day, ${n(sq.data.covered)} of ${n(sq.data.handles)} covered so far — and X returns only public metrics for them, so those rows carry likes, reposts, replies, quotes and saves but no impressions.`
            : `The newest stored @CantonSignals posts, with the metrics it returned for each one — the same record as the X Data page's post performance, filtered and ranked the same way. The directory rotation has not reported yet.`} />
          <div className="sp-kpis">
            <Kpi l="Posts in stream" v={n(streamPosts.length)} accent s={`of ${n(streamAccounts.reduce((t, a) => t + (a.posts?.length ?? 0), 0))} held · ${n(streamAccounts.length)} accounts`} />
            {sq.data && <Kpi l="Directory coverage" v={`${n(sq.data.covered)} / ${n(sq.data.handles)}`} s={`registry companies · ${n(sq.data.cap)} read a day · ${n(sq.data.totalReads)} reads so far · about $${sq.data.estimatedSpendUsd.toFixed(2)} spent`} />}
            <Kpi l="Engagements" v={n(streamSummary.engagements)} s="likes, reposts, replies, quotes and saves — every row in the stream" />
            <Kpi l="Impressions" v={n(ownedSummary.impressions)} s={sweptHandles.size ? `@CantonSignals only — X does not return impressions for the other ${n(sweptHandles.size)}` : "cumulative at snapshot time"} />
            <Kpi l="Engagement rate" v={ownedSummary.impressions ? pct(ownedSummary.rate, 2) : "—"} s="@CantonSignals only, so the rate is not diluted by rows with no impression count" />
          </div>

          <div className="sp-tools sp-tools-wide">
            <Input type="search" aria-label="Search posts" placeholder="Search post text or handle" value={pf.query} onChange={(e) => setPf1("query", e.target.value)} />
            <KitSelect aria-label="Account" value={pf.account} onChange={(e) => setPf1("account", e.target.value)}>
              <option value="all">All accounts in the stream</option>
              <optgroup label="Tracked — full metrics">
                {streamAccounts.filter((a) => !sweptHandles.has(a.handle)).map((a) => <option key={a.handle} value={a.handle}>@{a.handle}</option>)}
              </optgroup>
              {sweptHandles.size > 0 && (
                <optgroup label="Registry companies — public metrics only">
                  {streamAccounts.filter((a) => sweptHandles.has(a.handle)).map((a) => <option key={a.handle} value={a.handle}>@{a.handle}</option>)}
                </optgroup>
              )}
            </KitSelect>
            <KitSelect aria-label="Date range" value={pf.days} onChange={(e) => setPf1("days", e.target.value)}>
              <option value="all">All loaded posts</option><option value="7">Last 7 days</option>
              <option value="14">Last 14 days</option><option value="30">Last 30 days</option>
            </KitSelect>
            <KitSelect aria-label="Post type" value={pf.kind} onChange={(e) => setPf1("kind", e.target.value)}>
              <option value="all">Posts &amp; replies</option><option value="posts">Original posts</option><option value="replies">Replies only</option>
            </KitSelect>
            <KitSelect aria-label="Posts per page" value={String(perPage)} onChange={(e) => { setPerPage(e.target.value === "all" ? "all" : Number(e.target.value)); setPage(1); }}>
              <option value="all">Show all posts</option><option value="25">25 per page</option>
              <option value="50">50 per page</option><option value="100">100 per page</option>
            </KitSelect>
            <div className="sp-view">
              <Button variant="outline" size="icon" aria-label="Table view" aria-pressed={postView === "table"} onClick={() => setPostView("table")}><List size={15} /></Button>
              <Button variant="outline" size="icon" aria-label="Card view" aria-pressed={postView === "cards"} onClick={() => setPostView("cards")}><LayoutGrid size={15} /></Button>
              <Button variant="outline" size="sm" disabled={!streamPosts.length} onClick={() => exportStream(streamPosts)}><Download size={15} />CSV</Button>
            </div>
          </div>
          <div className="sp-ranks" role="group" aria-label="Rank posts by">
            {RANKS.map(([v, l]) => <button key={v} type="button" aria-pressed={pf.sort === v} onClick={() => setPf1("sort", v)}>{l}</button>)}
          </div>

          {!streamPosts.length ? (
            <div className="sp-empty">{xq.isPending ? "Loading the post stream…" : allPosts.length ? "No post matches these filters." : "No posts in the current snapshot."}</div>
          ) : postView === "table" ? (
            <div className="sp-list"><div className="sp-scroll"><table className="sp-stream">
              <thead><tr><th>Post</th>{["Views", "Engagements", "Likes", "Reposts", "Replies", "Saves", "Link clicks", "Rate"].map((h) => <th key={h} className="n">{h}</th>)}</tr></thead>
              <tbody>{streamShown.map((p) => (
                <tr key={`${p.handle}-${p.id}`}>
                  <td className="sp-stream-copy">
                    <button type="button" onClick={() => setDetail(p)}>{p.text}</button>
                    <small>@{p.handle} · {when(p.createdAt)} · {p.reply ? "Reply" : "Post"}</small>
                  </td>
                  <td className="n">{seen(p) ? n(p.impressions) : <span className="na" title="X does not return impressions for an account we do not own">—</span>}</td><td className="n">{n(engagement(p))}</td>
                  <td className="n">{n(p.likes)}</td><td className="n">{n(p.reposts)}</td>
                  <td className="n">{n(p.replies)}</td><td className="n">{n(p.bookmarks)}</td>
                  <td className="n">{p.linkClicks == null ? "—" : n(p.linkClicks)}</td>
                  <td className="n">{seen(p) && p.impressions ? pct(engagement(p) / p.impressions, 1) : "—"}</td>
                </tr>
              ))}</tbody>
            </table></div></div>
          ) : (
            <div className="sp-posts">{streamShown.map((p) => (
              <article className="sp-post" key={`${p.handle}-${p.id}`}>
                <div className="sp-post-head"><span>@{p.handle} · {when(p.createdAt)}{p.reply ? " · Reply" : " · Post"}</span>
                  <a href={`https://x.com/${p.handle}/status/${p.id}`} target="_blank" rel="noopener noreferrer">Open on X</a></div>
                <p>{p.text}</p>
                <footer>
                  <span><Eye size={13} /> {seen(p) ? n(p.impressions) : "—"}</span><span><Heart size={13} /> {n(p.likes)}</span>
                  <span><Repeat2 size={13} /> {n(p.reposts)}</span><span><MessageCircle size={13} /> {n(p.replies)}</span>
                  {seen(p)
                    ? <><span><Users size={13} /> {p.profileClicks == null ? "—" : n(p.profileClicks)} profile</span>
                        <span><Link2 size={13} /> {p.linkClicks == null ? "—" : n(p.linkClicks)} link</span></>
                    : <span className="na">public metrics only</span>}
                </footer>
                <button type="button" className="sp-linkish" onClick={() => setDetail(p)}>View every metric</button>
              </article>
            ))}</div>
          )}
          <div className="sp-pager">
            <span>{perPage === "all" ? `All ${n(streamPosts.length)} matching post${streamPosts.length === 1 ? "" : "s"}` : `${streamPosts.length ? (curPage - 1) * size + 1 : 0}\u2013${Math.min(curPage * size, streamPosts.length)} of ${n(streamPosts.length)}`}</span>
            {perPage !== "all" && (
              <span className="sp-view">
                <Button variant="outline" size="sm" disabled={curPage === 1} onClick={() => setPage(curPage - 1)}>Previous</Button>
                <em>Page {curPage} of {pages}</em>
                <Button variant="outline" size="sm" disabled={curPage >= pages} onClick={() => setPage(curPage + 1)}>Next</Button>
              </span>
            )}
          </div>

          <Lane title="Cadence · 28 days" lede="Posts and replies per UTC day across every tracked account." />
          <div className="sp-field">
            <div className="sp-cadence">{cadence.map((d) => {
              const total = d.posts + d.replies;
              return <i key={d.day} data-empty={total === 0} style={{ height: `${Math.max(3, (total / cadenceMax) * 100)}%` }} title={`${d.day}: ${d.posts} post${d.posts === 1 ? "" : "s"}, ${d.replies} repl${d.replies === 1 ? "y" : "ies"}, ${n(d.engagements)} engagements`} />;
            })}</div>
            <div className="sp-cadence-axis"><span>{cadence[0]?.day}</span><span>{cadence.at(-1)?.day}</span></div>
          </div>

          <Lane title="Publishing clock · UTC" lede="Which hours these accounts actually post in, across the whole loaded sample." />
          <div className="sp-field">
            <div className="sp-clock">{clock.map((c, h) => (
              <i key={h} data-empty={c === 0} style={{ height: `${Math.max(3, (c / clockMax) * 100)}%` }} title={`${String(h).padStart(2, "0")}:00 UTC — ${c} post${c === 1 ? "" : "s"}`} />
            ))}</div>
            <div className="sp-cadence-axis"><span>00:00</span><span>12:00</span><span>23:00</span></div>
          </div>

          <div className="sp-kpis" style={{ marginTop: 22 }}>
            <Kpi l="Links published" v={n(summary.entities.links.length)} s={shortenedOnly ? "all via X's t.co shortener, which we do not resolve" : `to ${n(allHosts.length)} hosts`} />
            <Kpi l="Hashtags used" v={n(summary.entities.hashtags.length)} s={summary.entities.hashtags.slice(0, 4).join(" ") || "none"} />
            <Kpi l="Accounts mentioned" v={n(summary.entities.mentions.length)} s="distinct @handles across the sample" />
          </div>

          <Sheet open={!!detail} onOpenChange={(open) => { if (!open) setDetail(null); }}>
            <SheetContent className="sp-detail w-full sm:max-w-xl">
              {detail && <>
                <SheetHeader><SheetTitle>Post details</SheetTitle>
                  <SheetDescription>@{detail.handle} · {when(detail.createdAt)} · {detail.reply ? "Reply" : "Post"}</SheetDescription></SheetHeader>
                <p className="sp-detail-text">{detail.text}</p>
                <div className="sp-kpis">
                  {([["Impressions", seen(detail) ? detail.impressions : null], ["Engagements", engagement(detail)], ["Likes", detail.likes],
                     ["Reposts", detail.reposts], ["Replies", detail.replies], ["Quotes", detail.quotes],
                     ["Saves", detail.bookmarks], ["Link clicks", seen(detail) ? detail.linkClicks : null],
                     ["Profile clicks", seen(detail) ? detail.profileClicks : null]] as const)
                    .map(([l, v]) => <Kpi key={l} l={l} v={v == null ? "—" : n(v)} />)}
                </div>
                <a className="sp-linkish" href={`https://x.com/${detail.handle}/status/${detail.id}`} target="_blank" rel="noopener noreferrer">
                  <ExternalLink size={14} /> Open the original post on X
                </a>
              </>}
            </SheetContent>
          </Sheet>
        </>
      )}

      <p className="sp-count" style={{ marginTop: 26 }}>
        Company accounts come from published Registry links; developer accounts come from recorded X handles or X profile links in the public developer directory. No account is guessed from a name or GitHub login.
        Live figures come from the X API and cover only the accounts we read — X returns a recent post sample, not a full history, and impressions are cumulative at snapshot time.
        Pulse compares company accounts on directory evidence, not audience size. Developer-only accounts have no company Pulse score.
      </p>
    </main>
  );
}
