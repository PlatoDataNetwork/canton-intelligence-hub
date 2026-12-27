/**
 * Social Pulse domain: the X operating model for the Canton ecosystem — identify, track, publish.
 *
 * IDENTIFY is free: every X account here comes from a link a source directory already published,
 * so the directory covers all 441 accounts without a single X API read.
 * TRACK is metered: live post metrics come from the X API, which charges per read, so only the
 * accounts in the tracked bundle carry likes, reposts and impressions. Every other card states
 * presence and evidence instead of a number — never a hand-entered figure (src/xdata/AGENTS.md).
 */
import type { XAccountData, XDataBundle, XPost } from "@/xdata/x-data";
import { engagement, summarize } from "@/xdata/x-data";
import type { SocialDeveloper } from "./developer-accounts";

export type SocialLink = { type: string; url: string };
export type SocialProject = {
  id: string; name: string; logo?: string | undefined; focus?: string | undefined;
  /** The card line the Registry already writes for this company; the page supplies it. */
  blurb?: string | undefined;
  links: SocialLink[];
  adoption?: { news_mentions?: number } | undefined;
  relationship_count?: number | undefined;
};

/** Channels a source directory publishes, in the order the page shows them. */
export const PLATFORMS: ReadonlyArray<readonly [string, string]> = [
  ["x", "X"], ["linkedin", "LinkedIn"], ["discord", "Discord"], ["telegram", "Telegram"],
  ["youtube", "YouTube"], ["medium", "Medium"], ["blog", "Blog"], ["docs", "Docs"],
];
const PLATFORM_KEYS = new Set(PLATFORMS.map(([k]) => k));
export const platformLabel = (key: string) => PLATFORMS.find(([k]) => k === key)?.[1] ?? key;

/**
 * Posture — talking against building, the one cross-read that needs no X API call.
 * Kept from the original Social Pulse because it is the page's most-used filter.
 */
export const POSTURES = {
  amplified: ["Amplified", "Social channels and public code — talking and building in the open."],
  broadcast: ["Broadcaster", "Social channels but no public code linked — narrative ahead of visible engineering."],
  quiet: ["Quiet builder", "Public code but no social channel — building without a megaphone."],
  dark: ["Dark", "Neither social channels nor public code linked from any directory."],
} as const;
export type Posture = keyof typeof POSTURES;

export function postureOf(social: boolean, code: boolean): Posture {
  if (social && code) return "amplified";
  if (social) return "broadcast";
  return code ? "quiet" : "dark";
}

/**
 * A public X or legacy Twitter profile URL, lowercased. Rejects post links, reserved paths and
 * any other host, so a directory typo can never invent an account.
 */
export function xHandle(url: unknown): string | null {
  if (typeof url !== "string" || !url) return null;
  let parsed: URL;
  try { parsed = new URL(url); } catch { return null; }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
  if (!/^(?:www\.|mobile\.)?(?:x|twitter)\.com$/i.test(parsed.hostname)) return null;
  const path = parsed.pathname.replace(/^\/+|\/+$/g, "");
  const handle = /^@?([A-Za-z0-9_]{1,15})$/.exec(path)?.[1];
  if (!handle) return null;
  // Reserved paths X serves itself; none of them is a company account.
  if (RESERVED.has(handle.toLowerCase())) return null;
  return handle.toLowerCase();
}
const RESERVED = new Set(["home", "search", "explore", "i", "intent", "share", "hashtag", "settings", "login", "signup", "messages", "notifications", "compose", "about", "privacy", "tos", "status"]);

/** The one account tracked and read live from the X API (its own sign-in). */
export const OWNED_HANDLES = new Set(["cantonsignals"]);
/** Our accounts that are never read at all: not tracked, and never picked by the paid directory sweep either. */
export const UNREAD_HANDLES = new Set(["infinitimarkets", "infinitisignals"]);
/** Handles the directory sweep skips: the tracked one (read in full elsewhere) and the ones we deliberately do not pay to read. */
export const SWEEP_SKIP_HANDLES = new Set([...OWNED_HANDLES, ...UNREAD_HANDLES]);

export type BrandAccount = {
  handle: string;
  developers?: SocialDeveloper[];
  /** Every registry company that publishes this handle; shared handles appear once. */
  companies: Array<{ id: string; name: string; logo?: string | undefined; focus?: string | undefined; blurb?: string | undefined }>;
  /** Distinct platform keys published across those companies. */
  channels: string[];
  posture: Posture;
  code: boolean;
  news: number;
  relationships: number;
  owned: boolean;
  /** 0–100 percentile blend; see scoreAccounts. */
  pulse: number;
  /** The three percentiles averaged into pulse; absent for brands outside the directory. */
  pulseBreakdown?: { channels: number; news: number; relationships: number; population: number };
  /** Live X metrics, present only for a tracked account. */
  live?: LiveAccount | undefined;
};

export type LiveAccount = {
  name?: string | undefined; avatar?: string | undefined; description?: string | undefined;
  followers?: number | undefined; following?: number | undefined; listed?: number | undefined;
  postCount?: number | undefined;
  fetchedAt: string; error?: string | undefined; staleReason?: string | undefined;
  metrics: ReturnType<typeof summarize>;
  posts: XPost[];
  entities: Entities;
};

/**
 * Builds the account directory: one record per unique handle, carrying every company that
 * publishes it. `hasCode` tells the builder which company ids link public repositories.
 */
export function socialAccounts(projects: SocialProject[], hasCode: (id: string) => boolean = () => false): BrandAccount[] {
  const byHandle = new Map<string, BrandAccount>();
  for (const p of projects) {
    const links = Array.isArray(p.links) ? p.links : [];
    const handles = new Set<string>();
    for (const l of links) { const h = xHandle(l?.url); if (h) handles.add(h); }
    if (!handles.size) continue;
    const channels = [...new Set(links.map((l) => l?.type).filter((t): t is string => typeof t === "string" && PLATFORM_KEYS.has(t)))];
    const code = hasCode(p.id);
    for (const handle of handles) {
      const existing = byHandle.get(handle);
      const company = { id: p.id, name: p.name, logo: p.logo, focus: p.focus, blurb: p.blurb };
      if (existing) {
        existing.companies.push(company);
        existing.channels = [...new Set([...existing.channels, ...channels])];
        existing.code ||= code;
        existing.news += p.adoption?.news_mentions ?? 0;
        existing.relationships += p.relationship_count ?? 0;
      } else {
        byHandle.set(handle, {
          handle, companies: [company], channels, code,
          news: p.adoption?.news_mentions ?? 0, relationships: p.relationship_count ?? 0,
          owned: OWNED_HANDLES.has(handle), posture: "broadcast", pulse: 0,
        });
      }
    }
  }
  const accounts = [...byHandle.values()];
  for (const a of accounts) {
    a.posture = postureOf(a.channels.length > 0, a.code);
    a.channels.sort((x, y) => PLATFORMS.findIndex(([k]) => k === x) - PLATFORMS.findIndex(([k]) => k === y));
  }
  return scoreAccounts(accounts);
}

/**
 * Pulse score: the account's percentile against every other directory account on channel breadth,
 * indexed news and relationships, averaged. A percentile, never a verdict — it ranks accounts
 * against each other on public evidence only, and measures no audience figure.
 */
export function scoreAccounts(accounts: BrandAccount[]): BrandAccount[] {
  const axes: Array<(a: BrandAccount) => number> = [(a) => a.channels.length, (a) => a.news, (a) => a.relationships];
  const sorted = axes.map((f) => accounts.map(f).sort((x, y) => x - y));
  for (const a of accounts) {
    const components = axes.map((axis, i) => percentile(sorted[i]!, axis(a)));
    const total = components.reduce((sum, value) => sum + value, 0);
    a.pulseBreakdown = { channels: components[0]!, news: components[1]!, relationships: components[2]!, population: accounts.length };
    a.pulse = accounts.length ? Math.round(total / axes.length) : 0;
  }
  return accounts;
}

/** Share of the population below `value`, counting ties as half, as a 0–100 percentile. */
export function percentile(sortedValues: number[], value: number): number {
  const n = sortedValues.length;
  if (!n) return 0;
  let below = 0, equal = 0;
  for (const v of sortedValues) { if (v < value) below++; else if (v === value) equal++; }
  return Math.round((100 * below + 50 * equal) / n);
}

export type Entities = { links: string[]; hashtags: string[]; mentions: string[] };

/**
 * Extractions from post text: outbound links, hashtags and mentions, deduplicated and in the
 * order they first appear. t.co shorteners are kept as X returns them; nothing is resolved,
 * because resolving would mean fetching every link.
 */
export function extractEntities(texts: Iterable<string>): Entities {
  const links = new Set<string>(), hashtags = new Set<string>(), mentions = new Set<string>();
  for (const text of texts) {
    if (typeof text !== "string") continue;
    for (const m of text.matchAll(/https?:\/\/[^\s<>"')]+/g)) links.add(m[0].replace(/[.,;:!?]+$/, ""));
    for (const m of text.matchAll(/(?:^|[^\w&/])#(\w{1,100})/g)) hashtags.add("#" + m[1]!.toLowerCase());
    for (const m of text.matchAll(/(?:^|[^\w@/])@(\w{1,15})\b/g)) mentions.add("@" + m[1]!.toLowerCase());
  }
  return { links: [...links], hashtags: [...hashtags], mentions: [...mentions] };
}

/** Hosts an account links to most often — what it points its audience at. */
export function linkHosts(links: Iterable<string>): Array<{ host: string; count: number }> {
  const counts = new Map<string, number>();
  for (const link of links) {
    let host: string;
    try { host = new URL(link).hostname.replace(/^www\./, ""); } catch { continue; }
    counts.set(host, (counts.get(host) ?? 0) + 1);
  }
  return [...counts].map(([host, count]) => ({ host, count })).sort((a, b) => b.count - a.count || a.host.localeCompare(b.host));
}

/** Folds the live X bundle onto the matching directory accounts, in place. */
export function attachLive(accounts: BrandAccount[], bundle: XDataBundle | undefined): BrandAccount[] {
  for (const account of bundle?.accounts ?? []) {
    const handle = account.handle?.toLowerCase();
    if (!handle) continue;
    const match = accounts.find((a) => a.handle === handle);
    if (match) match.live = liveAccount(account);
  }
  return accounts;
}

export function liveAccount(account: XAccountData): LiveAccount {
  const posts = account.posts ?? [];
  return {
    name: account.name, avatar: account.avatar, description: account.description,
    followers: account.followers, following: account.following, listed: account.listed,
    postCount: account.postCount, fetchedAt: account.fetchedAt,
    error: account.error, staleReason: account.staleReason,
    metrics: summarize(posts), posts, entities: extractEntities(posts.map((p) => p.text)),
  };
}

/**
 * Tracked accounts the bundle carries but the directory does not list — our own brands that no
 * registry company publishes. They belong on the page as owned brands, so they are added here.
 */
export function ownedOnlyAccounts(accounts: BrandAccount[], bundle: XDataBundle | undefined): BrandAccount[] {
  const known = new Set(accounts.map((a) => a.handle));
  const extra: BrandAccount[] = [];
  for (const account of bundle?.accounts ?? []) {
    const handle = account.handle?.toLowerCase();
    if (!handle || known.has(handle)) continue;
    known.add(handle);
    extra.push({
      handle, companies: [], channels: ["x"], posture: "broadcast", code: false,
      news: 0, relationships: 0, owned: true, pulse: 0, live: liveAccount(account),
    });
  }
  return extra;
}

/**
 * Posture across every registry company, not only the ones with an X account — the account
 * directory can never contain a "quiet builder" or a "dark" company, because an account is only
 * here if a directory published its handle. Counting companies is what makes those two real.
 */
export function companyPostures(projects: SocialProject[], hasCode: (id: string) => boolean): Record<Posture, number> {
  const counts = { amplified: 0, broadcast: 0, quiet: 0, dark: 0 };
  for (const p of projects) {
    const social = (p.links ?? []).some((l) => PLATFORM_KEYS.has(l?.type ?? ""));
    counts[postureOf(social, hasCode(p.id))]++;
  }
  return counts;
}

export type Filters = { q?: string | undefined; posture?: string | undefined; channel?: string | undefined; focus?: string | undefined; tracked?: string | undefined; type?: string | undefined; scope?: string | undefined; organization?: string | undefined };

export function filterAccounts(accounts: BrandAccount[], f: Filters): BrandAccount[] {
  const q = (f.q ?? "").trim().toLowerCase();
  return accounts.filter((a) => {
    if (f.type === "developers" && !a.developers?.length) return false;
    if (f.type === "companies" && !a.companies.length) return false;
    if ((f.scope || f.organization) && !a.developers?.some((d) => (!f.scope || d.scope === f.scope) && (!f.organization || d.organizations.includes(f.organization)))) return false;
    if (f.posture && a.posture !== f.posture) return false;
    if (f.channel && !a.channels.includes(f.channel)) return false;
    if (f.focus && !a.companies.some((c) => c.focus === f.focus)) return false;
    if (f.tracked === "tracked" && !a.live) return false;
    if (f.tracked === "owned" && !a.owned) return false;
    if (f.tracked === "untracked" && a.live) return false;
    if (q && !`@${a.handle} ${a.companies.map((c) => c.name).join(" ")} ${a.live?.name ?? ""} ${(a.developers ?? []).map((d) => `${d.name} ${d.login ?? ""} ${d.organizations.join(" ")}`).join(" ")}`.toLowerCase().includes(q)) return false;
    return true;
  });
}

export const SORTS = [["pulse", "Sort: pulse score"], ["handle", "Sort: handle"], ["company", "Sort: company"], ["channels", "Sort: channels"], ["followers", "Sort: audience (tracked)"], ["engagement", "Sort: engagement (tracked)"]] as const;

/**
 * Accounts pinned to the head of every sort: the desk that publishes this page. Pinning is a
 * stated editorial choice, not a score — the card says so, so a reader is never left to think
 * the ranking put us first.
 */
export const PINNED_HANDLES = new Set(["cantonsignals"]);

export function sortAccounts(accounts: BrandAccount[], sort: string): BrandAccount[] {
  const name = (a: BrandAccount) => a.companies[0]?.name ?? a.developers?.[0]?.name ?? a.live?.name ?? a.handle;
  const cmp: Record<string, (a: BrandAccount, b: BrandAccount) => number> = {
    pulse: (a, b) => b.pulse - a.pulse || name(a).localeCompare(name(b)),
    handle: (a, b) => a.handle.localeCompare(b.handle),
    company: (a, b) => name(a).localeCompare(name(b)),
    channels: (a, b) => b.channels.length - a.channels.length || name(a).localeCompare(name(b)),
    // Tracked accounts hold the only real audience and engagement figures, so they sort first.
    followers: (a, b) => (b.live?.followers ?? -1) - (a.live?.followers ?? -1) || name(a).localeCompare(name(b)),
    engagement: (a, b) => (b.live?.metrics.engagements ?? -1) - (a.live?.metrics.engagements ?? -1) || name(a).localeCompare(name(b)),
  };
  const order = cmp[sort] ?? cmp["pulse"]!;
  const pin = (a: BrandAccount) => (PINNED_HANDLES.has(a.handle.toLowerCase()) ? 0 : 1);
  return [...accounts].sort((a, b) => pin(a) - pin(b) || order(a, b));
}

/** Ecosystem totals for the Pulse lane. Live figures count tracked accounts only. */
export function pulseSummary(accounts: BrandAccount[], projects: SocialProject[]) {
  const tracked = accounts.filter((a) => a.live && !a.live.error);
  const posts = tracked.flatMap((a) => a.live!.posts);
  const withSocial = projects.filter((p) => (p.links ?? []).some((l) => PLATFORM_KEYS.has(l?.type ?? "")));
  const byPosture = Object.fromEntries(Object.keys(POSTURES).map((k) => [k, accounts.filter((a) => a.posture === k).length])) as Record<Posture, number>;
  return {
    accounts: accounts.length,
    companies: new Set(accounts.flatMap((a) => a.companies.map((c) => c.id))).size,
    projects: projects.length,
    socialShare: projects.length ? withSocial.length / projects.length : 0,
    tracked: tracked.length,
    followers: tracked.reduce((s, a) => s + (a.live!.followers ?? 0), 0),
    metrics: summarize(posts),
    entities: extractEntities(posts.map((p) => p.text)),
    byPosture,
  };
}

/** Best posts across every tracked account, by total engagement. */
export function topPosts(accounts: BrandAccount[], limit = 12): Array<{ handle: string; post: XPost; score: number }> {
  return accounts
    .flatMap((a) => (a.live?.posts ?? []).map((post) => ({ handle: a.handle, post, score: engagement(post) })))
    .sort((x, y) => y.score - x.score || y.post.createdAt.localeCompare(x.post.createdAt))
    .slice(0, limit);
}

/** Posts per UTC day across tracked accounts, oldest first — the publishing cadence. */
export function publishingCadence(accounts: BrandAccount[], days = 28, now = Date.now()) {
  const out: Array<{ day: string; posts: number; replies: number; engagements: number; impressions: number }> = [];
  const posts = accounts.flatMap((a) => a.live?.posts ?? []);
  for (let i = days - 1; i >= 0; i--) {
    const day = new Date(now - i * 86_400_000).toISOString().slice(0, 10);
    const list = posts.filter((p) => p.createdAt.slice(0, 10) === day);
    out.push({
      day,
      posts: list.filter((p) => !p.reply).length,
      replies: list.filter((p) => p.reply).length,
      engagements: list.reduce((s, p) => s + engagement(p), 0),
      impressions: list.reduce((s, p) => s + p.impressions, 0),
    });
  }
  return out;
}

/**
 * Channel coverage across the registry: how many companies publish each of the eight channels.
 * Free — every figure comes from links already on disk, so this costs no X API read.
 */
export function channelCoverage(projects: SocialProject[]): Array<{ key: string; label: string; companies: number; share: number }> {
  const counts = new Map<string, Set<string>>();
  for (const p of projects) {
    for (const l of p.links ?? []) {
      const k = l?.type ?? "";
      if (!PLATFORM_KEYS.has(k)) continue;
      (counts.get(k) ?? counts.set(k, new Set()).get(k)!).add(p.id);
    }
  }
  return PLATFORMS
    .map(([key, label]) => ({ key, label, companies: counts.get(key)?.size ?? 0, share: projects.length ? (counts.get(key)?.size ?? 0) / projects.length : 0 }))
    .filter((r) => r.companies > 0)
    .sort((a, b) => b.companies - a.companies);
}

/**
 * X presence by sector. Shows where the ecosystem is loud and where it is silent, which the
 * headline "452 accounts" hides: a sector can be large and almost entirely absent from X.
 */
export function sectorPresence(projects: SocialProject[], limit = 10): Array<{ focus: string; companies: number; onX: number; share: number }> {
  const rows = new Map<string, { companies: number; onX: number }>();
  for (const p of projects) {
    const focus = (p.focus || "").trim();
    if (!focus) continue;
    const row = rows.get(focus) ?? { companies: 0, onX: 0 };
    row.companies++;
    if ((p.links ?? []).some((l) => l?.type === "x" && xHandle(l.url))) row.onX++;
    rows.set(focus, row);
  }
  return [...rows.entries()]
    .map(([focus, r]) => ({ focus, ...r, share: r.companies ? r.onX / r.companies : 0 }))
    .sort((a, b) => b.companies - a.companies)
    .slice(0, limit);
}

/** Posts per UTC hour across the tracked sample — when this desk actually publishes. */
export function postingClock(posts: Iterable<{ createdAt: string }>): number[] {
  const hours = Array.from({ length: 24 }, () => 0);
  for (const p of posts) {
    const h = new Date(p.createdAt).getUTCHours();
    if (Number.isInteger(h) && h >= 0 && h < 24) hours[h]!++;
  }
  return hours;
}
