import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Activity, Eye, Heart, Link2, MessageCircle, Repeat2 } from "lucide-react";
import { loadRegistryData, type Project } from "@/components/dashboard/registry-data";
import { getXData } from "@/xdata/x-data.functions";
import { legacyBundle } from "@/xdata/x-history";
import { engagement } from "@/xdata/x-data";
import { SocialAccountCard } from "./SocialAccountCard";
import { POSTURES, PLATFORMS, attachLive, linkHosts, platformLabel, socialAccounts, type SocialProject } from "./social-pulse";
import "./social-pulse.css";

const n = (v: number | null | undefined) => (typeof v === "number" ? v.toLocaleString("en-US") : "—");
const pct = (v: number, d = 2) => `${(v * 100).toFixed(d)}%`;
const when = (s: string) => new Date(s).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

const toSocial = (p: Project): SocialProject => ({
  id: p.id, name: p.name, logo: p.logo, focus: p.focus,
  blurb: p.card?.blurb || p.tagline?.text || p.descriptions[0]?.text,
  links: p.links, adoption: { news_mentions: p.adoption?.news_mentions ?? 0 }, relationship_count: p.relationship_count,
});

/**
 * One company's social pulse, shown inside its own page's Social tab: the X accounts the
 * directories publish for it, its channel presence, and — only where we read the account from X —
 * its real post metrics and extractions. Nothing here is a hand-entered figure.
 */
export function CompanySocialPulse({ id }: { id: string }) {
  const reg = useQuery({ queryKey: ["registry-data"], queryFn: loadRegistryData, staleTime: 60 * 60_000 });
  const xFn = useServerFn(getXData);
  // The @CantonSignals record (the only tracked account), seen as the one-account bundle this page reads.
  const xq = useQuery({ queryKey: ["x-data"], queryFn: () => xFn(), select: legacyBundle, staleTime: 30 * 60_000, retry: false });

  const built = useMemo(() => {
    const projects = (reg.data?.projects ?? []).map(toSocial);
    if (!projects.length) return { accounts: [], mine: [], project: undefined as SocialProject | undefined };
    const accounts = socialAccounts(projects, (pid) => (reg.data?.gh[pid]?.repos ?? 0) > 0);
    attachLive(accounts, xq.data);
    return { accounts, mine: accounts.filter((a) => a.companies.some((c) => c.id === id)), project: projects.find((p) => p.id === id) };
  }, [reg.data, xq.data, id]);

  const [flipped, setFlipped] = useState<string | null>(null);
  const [saved, setSaved] = useState<Record<string, true>>(() => { try { return JSON.parse(localStorage.getItem("ci-soc-saved") || "{}"); } catch { return {}; } });
  const toggleSave = (h: string) => setSaved((o) => { const next = { ...o }; if (next[h]) delete next[h]; else next[h] = true; localStorage.setItem("ci-soc-saved", JSON.stringify(next)); return next; });

  if (reg.isPending) return <section className="card"><p className="sub">Loading this company's social pulse…</p></section>;
  if (reg.isError || !built.project) return null;

  const { mine, accounts, project } = built;
  const channels = [...new Set(project.links.filter((l) => PLATFORMS.some(([k]) => k === l.type)).map((l) => l.type))];
  const live = mine.map((a) => a.live).filter((l): l is NonNullable<typeof l> => !!l && !l.error);
  const posts = live.flatMap((l) => l.posts).sort((x, y) => y.createdAt.localeCompare(x.createdAt));
  const links = live.flatMap((l) => l.entities.links);
  const hashtags = [...new Set(live.flatMap((l) => l.entities.hashtags))];
  const impressions = live.reduce((s, l) => s + l.metrics.impressions, 0);
  const engagements = live.reduce((s, l) => s + l.metrics.engagements, 0);
  // Rank against every other account in the directory, so "ahead" means ahead of this ecosystem.
  const pulse = mine.length ? Math.round(mine.reduce((s, a) => s + a.pulse, 0) / mine.length) : 0;
  const posture = mine[0]?.posture;

  return (
    <section className="card sp sp-company" style={{ padding: "18px 20px" }} aria-label={`${project.name} social pulse`}>
      <div className="sp-lane">
        <div>
          <h2>Social Pulse</h2>
          <p>{mine.length
            ? `${mine.length} X account${mine.length === 1 ? "" : "s"} published for ${project.name} by the source directories, cross-read against every other account in the ecosystem.`
            : `No source directory publishes an X account for ${project.name}. Channel presence below is read from its directory profile; no handle is guessed from the name.`}</p>
        </div>
      </div>

      <div className="sp-kpis">
        <Kpi l="Channels published" v={`${channels.length} of ${PLATFORMS.length}`} s={channels.map(platformLabel).join(", ") || "none listed"} />
        <Kpi l="X accounts" v={n(mine.length)} accent={mine.length > 0} s={mine.map((a) => `@${a.handle}`).join(", ") || "none listed"} />
        <Kpi l="Pulse percentile" v={mine.length ? String(pulse) : "—"} s={`against ${n(accounts.length)} ecosystem accounts · channels, news, relationships`} />
        <Kpi l="Posture" v={posture ? POSTURES[posture][0] : "—"} s={posture ? POSTURES[posture][1] : "No X account to place."} />
        {live.length > 0 && <Kpi l="Engagement rate" v={impressions ? pct(engagements / impressions) : "—"} s={`${n(engagements)} engagements · ${n(impressions)} impressions`} accent />}
      </div>

      {mine.length > 0 && (
        <div className="rwa rwa-embed reg-rwc sp-cards" style={{ marginTop: 22 }}><div className="rw-grid">
          {mine.map((a) => (
            <SocialAccountCard key={a.handle} a={a} flipped={flipped === a.handle}
              onFlip={() => setFlipped(flipped === a.handle ? null : a.handle)}
              saved={!!saved[a.handle]} onSave={() => toggleSave(a.handle)}
              postureOn={false} onPosture={() => { window.location.href = `/social?tab=identify&posture=${a.posture}`; }} />
          ))}
        </div></div>
      )}

      {live.length > 0 && (
        <>
          <div className="sp-lane" style={{ marginTop: 24 }}>
            <div><h2>Published posts</h2><p>Every post X returned for this company's account, newest first, with the metrics X reported.</p></div>
          </div>
          <div className="sp-posts">{posts.slice(0, 20).map((post) => (
            <article className="sp-post" key={post.id}>
              <div className="sp-post-head"><span>{when(post.createdAt)}{post.reply ? " · Reply" : " · Post"}</span></div>
              <p>{post.text}</p>
              <footer>
                <span><Eye size={13} /> {n(post.impressions)}</span><span><Heart size={13} /> {n(post.likes)}</span>
                <span><Repeat2 size={13} /> {n(post.reposts)}</span><span><MessageCircle size={13} /> {n(post.replies)}</span>
                <span><Activity size={13} /> {n(engagement(post))}</span>
              </footer>
            </article>
          ))}</div>
          {links.length > 0 && (
            <>
              <div className="sp-lane" style={{ marginTop: 24 }}><div><h2>Extractions</h2><p>Outbound links and hashtags pulled from those posts.</p></div></div>
              <div className="sp-list"><div className="sp-scroll"><table>
                <thead><tr><th>Host linked</th><th className="n">Links</th></tr></thead>
                <tbody>{linkHosts(links).slice(0, 8).map((h) => <tr key={h.host}><td><Link2 size={13} /> {h.host}</td><td className="n">{n(h.count)}</td></tr>)}</tbody>
              </table></div></div>
              {hashtags.length > 0 && <div className="rwc-tags sp-back-tags">{hashtags.slice(0, 12).map((t) => <span key={t}>{t}</span>)}</div>}
            </>
          )}
        </>
      )}

      {mine.length > 0 && !live.length && (
        <p className="sp-note" style={{ marginTop: 18 }}>
          This account is identified from a directory link, not read from X. Likes, reposts and impressions need a metered X API read, so they are left blank rather than estimated.
        </p>
      )}
    </section>
  );
}

function Kpi({ l, v, s, accent }: { l: string; v: React.ReactNode; s?: React.ReactNode; accent?: boolean }) {
  return <div className="sp-kpi"><div className="l">{l}</div><div className={`v${accent ? " accent" : ""}`}>{v}</div>{s && <div className="s">{s}</div>}</div>;
}

/**
 * React owns only the empty slot the legacy company page leaves in its Social tab; the rest of that
 * tab (channel links, evidence, forum stats) stays as it is.
 */
export function CompanySocialPulseMount({ path }: { path: string }) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => {
    setSlot(null);
    if (!path.startsWith("/registry/") && !path.startsWith("/project/")) return;
    const find = () => setSlot(document.querySelector<HTMLElement>("#view [data-company-social]"));
    find();
    const root = document.querySelector(".ci-main");
    if (!root) return;
    const observer = new MutationObserver(find);
    observer.observe(root, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [path]);
  const id = slot?.dataset["companySocial"];
  return slot && id ? createPortal(<CompanySocialPulse key={id} id={id} />, slot) : null;
}
