import { useMemo, useState } from "react";
import { getRouteApi, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Activity, Download, Eye, Heart, LayoutGrid, Link2, List, MessageCircle, Radio, Repeat2, Search, Send, Users } from "lucide-react";
import { PageHeader } from "@/components/site/PageHeader";
import { Input } from "@/components/ui/input";
import { KitSelect } from "@/components/ui/kit-select";
import { Button } from "@/components/ui/button";
import { loadRegistryData, type Project } from "@/components/dashboard/registry-data";
import { getXData } from "@/xdata/x-data.functions";
import { engagement } from "@/xdata/x-data";
import { projectHref } from "@/site/registry-site";
import { SocialAccountCard } from "./SocialAccountCard";
import { SOCIAL_LANES, socialLaneFromSlug, socialLaneSlug, type SocialLane } from "./social-lanes";
import {
  POSTURES, PLATFORMS, attachLive, companyPostures, filterAccounts, linkHosts, ownedOnlyAccounts, platformLabel,
  publishingCadence, pulseSummary, socialAccounts, sortAccounts, topPosts, SORTS,
  type BrandAccount, type Posture, type SocialProject,
} from "./social-pulse";
import "./social-pulse.css";

const route = getRouteApi("/_dashboard/social");
const regQuery = queryOptions({ queryKey: ["registry-data"], queryFn: loadRegistryData, staleTime: 60 * 60_000 });

const n = (v: number | null | undefined) => (typeof v === "number" ? v.toLocaleString("en-US") : "—");
const pct = (v: number, d = 1) => `${(v * 100).toFixed(d)}%`;
const when = (s?: string) => (s ? new Date(s).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "—");

/** Deterministic angle per handle, so the pulse field is stable between renders and deploys. */
function hashAngle(handle: string) {
  let h = 2166136261;
  for (let i = 0; i < handle.length; i++) { h ^= handle.charCodeAt(i); h = Math.imul(h, 16777619); }
  return ((h >>> 0) % 36000) / 36000 * Math.PI * 2;
}

/**
 * The pulse field: every X account we hold, placed by its pulse percentile — the strongest signals
 * pull to the centre. Lime means we read this account live from X; grey means directory-listed only.
 */
function PulseField({ accounts, onPick }: { accounts: BrandAccount[]; onPick: (handle: string) => void }) {
  const dots = useMemo(() => accounts.map((a) => {
    const angle = hashAngle(a.handle);
    const radius = 46 - (a.pulse / 100) * 38;
    return {
      a, cx: 86 + Math.cos(angle) * radius * 1.72, cy: 50 + Math.sin(angle) * radius,
      r: 0.7 + Math.min(3, a.channels.length) * 0.42 + (a.live ? 1.2 : 0),
    };
  }).sort((x, y) => Number(!!x.a.live) - Number(!!y.a.live)), [accounts]);
  return (
    <div className="sp-field">
      <svg viewBox="0 0 172 100" role="img" aria-label={`Pulse field of ${accounts.length} Canton X accounts`}>
        {[38, 27, 16, 8].map((r) => <ellipse key={r} cx="86" cy="50" rx={r * 1.72} ry={r} fill="none" stroke="var(--line)" strokeWidth=".25" />)}
        {dots.map(({ a, cx, cy, r }) => (
          <circle key={a.handle} cx={cx} cy={cy} r={r}
            fill={a.live ? "var(--lime)" : "var(--ink3, #7d7d86)"}
            opacity={a.live ? 0.95 : 0.3 + (a.pulse / 100) * 0.4}
            onClick={() => onPick(a.handle)}>
            <title>{`@${a.handle}${a.companies[0] ? ` · ${a.companies[0].name}` : ""} · pulse ${a.pulse}${a.live ? " · read live from X" : " · directory listed"}`}</title>
          </circle>
        ))}
      </svg>
      <div className="sp-legend">
        <span><i style={{ background: "var(--lime)" }} /> Read live from X ({accounts.filter((a) => a.live).length})</span>
        <span><i style={{ background: "var(--ink3, #7d7d86)" }} /> Directory-listed ({accounts.filter((a) => !a.live).length})</span>
        <span>Nearer the centre = higher pulse percentile · dot size = channels published</span>
      </div>
    </div>
  );
}

function Kpi({ l, v, s, accent }: { l: string; v: React.ReactNode; s?: React.ReactNode; accent?: boolean }) {
  return <div className="sp-kpi"><div className="l">{l}</div><div className={`v${accent ? " accent" : ""}`}>{v}</div>{s && <div className="s">{s}</div>}</div>;
}

function Lane({ title, lede, children }: { title: string; lede: string; children?: React.ReactNode }) {
  return <div className="sp-lane"><div><h2>{title}</h2><p>{lede}</p></div>{children}</div>;
}

/** Downloads the directory exactly as filtered, so the identify lane is portable. */
function exportAccounts(accounts: BrandAccount[]) {
  const keys = ["handle", "companies", "channels", "posture", "pulse", "owned", "tracked", "followers", "posts_read", "likes", "reposts", "replies", "impressions"] as const;
  const quote = (v: unknown) => `"${String(v ?? "").replaceAll('"', '""')}"`;
  const rows = accounts.map((a) => [a.handle, a.companies.map((c) => c.name).join("; "), a.channels.join("; "), a.posture, a.pulse, a.owned, !!a.live,
    a.live?.followers ?? "", a.live?.posts.length ?? "", a.live?.metrics.likes ?? "", a.live?.metrics.reposts ?? "", a.live?.metrics.replies ?? "", a.live?.metrics.impressions ?? ""]);
  const csv = [keys.join(","), ...rows.map((r) => r.map(quote).join(","))].join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url; a.download = "canton-social-pulse-accounts.csv"; a.click();
  URL.revokeObjectURL(url);
}

export function SocialPulsePage() {
  const registry = useSuspenseQuery(regQuery).data;
  const xFn = useServerFn(getXData);
  // The live bundle is metered and may be unavailable; the directory must still render without it.
  const xq = useQuery({ queryKey: ["x-data"], queryFn: () => xFn(), staleTime: 30 * 60_000, retry: false });
  const search = route.useSearch();
  const navigate = route.useNavigate();
  const lane = socialLaneFromSlug(search.tab);
  const setLane = (next: SocialLane) => void navigate({ search: (p) => ({ ...p, tab: socialLaneSlug(next) }), resetScroll: false });
  const set = (k: "q" | "posture" | "channel" | "focus" | "tracked" | "sort", v: string) =>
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
    attachLive(built, xq.data);
    return [...ownedOnlyAccounts(built, xq.data), ...built];
  }, [projects, registry.gh, xq.data]);

  const summary = useMemo(() => pulseSummary(accounts, projects), [accounts, projects]);
  // Posture is counted over every registry company, not over the accounts: an account is in this
  // directory only because a directory published its handle, so it always has a channel.
  const postures = useMemo(() => companyPostures(projects, (id) => (registry.gh[id]?.repos ?? 0) > 0), [projects, registry.gh]);
  const tracked = useMemo(() => accounts.filter((a) => a.live), [accounts]);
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

  const rows = useMemo(() => sortAccounts(filterAccounts(accounts, search), search.sort || "pulse"), [accounts, search]);
  const channelCounts = useMemo(() => PLATFORMS.filter(([k]) => accounts.some((a) => a.channels.includes(k))), [accounts]);

  const jumpTo = (handle: string) => { setLane("Identify"); set("q", handle); };
  const cadenceMax = Math.max(1, ...cadence.map((d) => d.posts + d.replies));

  const counts: Record<SocialLane, number> = {
    Pulse: summary.accounts, Identify: rows.length, Tracking: tracked.length, Publishing: allPosts.length,
  };

  return (
    <main className="sp">
      <PageHeader as="header" eyebrow="Community intelligence" primary="Canton Social Pulse."
        secondary="Identify. Track. Publish."
        lede={`Every X account the Canton directories publish, read as one system: ${n(summary.accounts)} accounts across ${n(summary.companies)} of ${n(summary.projects)} registry companies. ${summary.tracked ? `Live post metrics cover the ${n(summary.tracked)} accounts we read from the X API; the rest are identified, not measured.` : "Live post metrics are unavailable right now, so every account is shown as identified, not measured."}`} />

      <div className="sp-tabs" role="tablist" aria-label="Social Pulse lanes">
        {SOCIAL_LANES.map((l) => (
          <button key={l} role="tab" aria-selected={lane === l} onClick={() => setLane(l)}>
            {l === "Pulse" ? <Activity size={15} /> : l === "Identify" ? <Search size={15} /> : l === "Tracking" ? <Radio size={15} /> : <Send size={15} />}
            {l}<span className="n">{n(counts[l])}</span>
          </button>
        ))}
      </div>

      {lane === "Pulse" && (
        <>
          <Lane title="The ecosystem's social footprint" lede="One dot per X account we hold for a Canton company, placed by its pulse percentile — channel breadth, indexed news and relationships, ranked against every other account. A percentile is a research prompt, not a verdict, and it measures no audience figure." />
          <PulseField accounts={accounts} onPick={jumpTo} />
          <div className="sp-kpis">
            <Kpi l="X accounts held" v={n(summary.accounts)} accent s={`across ${n(summary.companies)} registry companies`} />
            <Kpi l="Companies with a channel" v={pct(summary.socialShare, 0)} s={`of ${n(summary.projects)} registry companies publish at least one of ${PLATFORMS.length} channels`} />
            <Kpi l="Read live from X" v={n(summary.tracked)} s="accounts whose posts, likes and impressions are pulled from the X API" />
            <Kpi l="Audience tracked" v={n(summary.followers)} s="followers across tracked accounts; not unique people" />
            <Kpi l="Engagements in sample" v={n(summary.metrics.engagements)} s={`${n(summary.metrics.impressions)} impressions · ${summary.metrics.impressions ? pct(summary.metrics.rate, 2) : "—"} rate`} />
          </div>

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
            <Input type="search" placeholder="Search handle, company or profile name…" value={search.q || ""} onChange={(e) => { setLimit(48); set("q", e.target.value); }} />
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
              <option value="">Tracked and listed</option><option value="tracked">Read live from X</option><option value="owned">Our own brands</option><option value="untracked">Directory-listed only</option>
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
                  onPosture={() => { setLimit(48); set("posture", search.posture === a.posture ? "" : a.posture); }} />
              ))}
            </div></div>
          ) : (
            <div className="sp-list"><div className="sp-scroll"><table>
              <thead><tr><th>Account</th><th>Companies</th><th>Channels</th><th>Posture</th><th className="n">Followers</th><th className="n">Likes</th><th className="n">Reposts</th><th className="n">Replies</th><th className="n">Impressions</th><th className="n">Pulse</th></tr></thead>
              <tbody>{rows.slice(0, limit).map((a) => {
                const live = a.live && !a.live.error ? a.live : undefined;
                return (
                  <tr key={a.handle}>
                    <td><div className="sp-handle">
                      {live?.avatar || a.companies[0]?.logo
                        ? <img src={live?.avatar?.replace("_normal", "_400x400") || a.companies[0]!.logo} alt="" loading="lazy" />
                        : <span className="ph">{(a.companies[0]?.name ?? a.handle)[0]!.toUpperCase()}</span>}
                      <div><b><a href={`https://x.com/${a.handle}`} target="_blank" rel="noopener noreferrer">@{a.handle}</a></b>
                        <small>{live?.name || a.companies[0]?.name || "Unlisted brand"}</small></div>
                    </div></td>
                    <td>{a.companies.length
                      ? a.companies.slice(0, 2).map((c) => <Link key={c.id} className="sp-pill" to={projectHref(c.id) as "/"} search={{ tab: "social" }}>{c.name}</Link>)
                      : <span className="sp-pill own">Owned brand</span>}{a.companies.length > 2 && <span className="sp-pill">+{a.companies.length - 2}</span>}</td>
                    <td>{a.channels.map((c) => <span key={c} className="sp-pill">{platformLabel(c)}</span>)}</td>
                    <td>{POSTURES[a.posture][0]}</td>
                    {live
                      ? <><td className="n">{n(live.followers)}</td><td className="n">{n(live.metrics.likes)}</td><td className="n">{n(live.metrics.reposts)}</td><td className="n">{n(live.metrics.replies)}</td><td className="n">{n(live.metrics.impressions)}</td></>
                      : <td className="n na" colSpan={5}>Not read from X</td>}
                    <td className="n"><b>{a.pulse}</b></td>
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
                <Kpi l="Posts read" v={n(summary.metrics.posts)} s="X returns a recent sample, never a full history" />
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
          <Lane title="What we published" lede="Every post read from the tracked accounts, newest first, with the metrics X returned for it. This is the publishing record behind the pulse above." />
          <div className="sp-kpis">
            <Kpi l="Posts in record" v={n(allPosts.length)} accent s={`across ${n(tracked.length)} accounts`} />
            <Kpi l="Original posts" v={n(allPosts.filter((p) => !p.post.reply).length)} s={`${n(allPosts.filter((p) => p.post.reply).length)} replies`} />
            <Kpi l="Links published" v={n(summary.entities.links.length)} s={shortenedOnly ? "all via X's t.co shortener, which we do not resolve" : `to ${n(allHosts.length)} hosts`} />
            <Kpi l="Hashtags used" v={n(summary.entities.hashtags.length)} s={summary.entities.hashtags.slice(0, 4).join(" ") || "none"} />
            <Kpi l="Accounts mentioned" v={n(summary.entities.mentions.length)} s="distinct @handles across the sample" />
          </div>
          <Lane title="Cadence · 28 days" lede="Posts and replies per UTC day across every tracked account." />
          <div className="sp-field">
            <div className="sp-cadence">{cadence.map((d) => {
              const total = d.posts + d.replies;
              return <i key={d.day} data-empty={total === 0} style={{ height: `${Math.max(3, (total / cadenceMax) * 100)}%` }} title={`${d.day}: ${d.posts} post${d.posts === 1 ? "" : "s"}, ${d.replies} repl${d.replies === 1 ? "y" : "ies"}, ${n(d.engagements)} engagements`} />;
            })}</div>
            <div className="sp-cadence-axis"><span>{cadence[0]?.day}</span><span>{cadence.at(-1)?.day}</span></div>
          </div>
          {allPosts.length ? <div className="sp-posts">{allPosts.map(({ handle, post }) => (
            <article className="sp-post" key={`${handle}-${post.id}`}>
              <div className="sp-post-head"><span>@{handle} · {when(post.createdAt)}{post.reply ? " · Reply" : " · Post"}</span>
                <a href={`https://x.com/${handle}/status/${post.id}`} target="_blank" rel="noopener noreferrer">Open on X</a></div>
              <p>{post.text}</p>
              <footer>
                <span><Eye size={13} /> {n(post.impressions)}</span><span><Heart size={13} /> {n(post.likes)}</span>
                <span><Repeat2 size={13} /> {n(post.reposts)}</span><span><MessageCircle size={13} /> {n(post.replies)}</span>
                <span><Users size={13} /> {post.profileClicks == null ? "—" : n(post.profileClicks)} profile</span>
                <span><Link2 size={13} /> {post.linkClicks == null ? "—" : n(post.linkClicks)} link</span>
              </footer>
            </article>
          ))}</div> : <div className="sp-empty">No posts in the current snapshot.</div>}
        </>
      )}

      <p className="sp-count" style={{ marginTop: 26 }}>
        Accounts are identified from links the official Canton directory, the Canton Wiki and CCTools publish; none is guessed from a company name.
        Live figures come from the X API and cover only the accounts we read — X returns a recent post sample, not a full history, and impressions are cumulative at snapshot time.
        Pulse is a percentile against the other accounts here, not a verdict.
      </p>
    </main>
  );
}
