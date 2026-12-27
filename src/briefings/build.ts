/** Builds one company briefing from what the site already holds. Pure: the page and the PDF both use its result. */
import companies from "./companies.json";

export const BRIEFING_BASE = "/infiniti/signals/research/briefing";
export const COMPANIES = companies as readonly { id: string; slug: string }[];
export const briefingPath = (slug: string) => `${BRIEFING_BASE}/${slug}`;
/** Accepts the address name or the registry id, so an old or guessed link still finds its company. */
export const findCompany = (key: string) => { const k = key.toLowerCase(); return COMPANIES.find((c) => c.slug === k) ?? COMPANIES.find((c) => c.id === k); };

type Fact = { value?: unknown };
export type Company = {
  id: string; name: string; website?: string | null; logo?: string | null; tagline?: { text?: string } | null; last_verified?: string; verification?: string;
  descriptions?: { source?: string; url?: string; text?: string }[]; facts?: Record<string, Fact>; categories?: string[]; roles?: string[]; news?: number[];
  sources?: { name?: string; url?: string; fetched_at?: string; checked_at?: string }[];
};
export type RegistryData = { projects: Company[]; relationships: { a: string; b: string; kind: string }[]; news: { url: string; title: string; published?: string | null }[] };
export type Story = { title: string; url: string; date: string; source: string };
export type Github = { accounts: number; repos: number; stars: number; lastPush: string | null; observedAt: string | null; url: string };
export type Briefing = {
  slug: string; name: string; registryId: string; tagline: string; category: string; website: string | null; logo: string | null;
  about: { text: string; source: string }; canton: string | null; listing: string; roles: string[]; facts: { label: string; value: string }[]; missing: string[];
  stories: Story[]; storyTotal: number; peers: { name: string; slug: string | null }[]; github: Github | null; sources: { name: string; url: string }[]; profileDate: string | null; builtAt: string;
};

const FACTS = ["Legal Name", "Founded", "Headquarters", "Founders", "Team Size"] as const;
const LABEL: Record<string, string> = { "Legal Name": "Legal name", "Team Size": "Team size" };
const ROLES: Record<string, string> = { "Apps (All)": "App provider", "Apps (Featured)": "Featured app provider", "Canton Foundation Member": "Canton Foundation member", "Super Validator": "Super validator", "Service Provider": "Service provider", "Financial Institutions": "Financial institution", "Market Infrastructure": "Market infrastructure", "Industry Bodies": "Industry body" };
const LISTING: Record<string, string> = { listed_by_both: "Listed in the official Canton directory and in an independent one.", official_only: "Listed in the official Canton directory.", independent_only: "Listed in an independent Canton directory, not the official one." };
/** The network and its governing body: every member shares coverage with them, so naming them says nothing. */
const NETWORK = new Set(["global-synchronizer", "global-synchronizer-foundation", "canton-foundation"]);
const web = (u: unknown): string | null => (typeof u === "string" && /^https?:\/\//.test(u) ? u : null);
const tidy = (s: string | undefined) => (s ?? "").replace(/\s+/g, " ").trim();

/** Whole sentences up to a length, so nothing is cut mid-thought. */
export function sentences(text: string, max: number): string {
  const t = tidy(text); if (t.length <= max) return t;
  const head = t.slice(0, max), end = Math.max(head.lastIndexOf(". "), head.lastIndexOf("! "), head.lastIndexOf("? "));
  return end > max * 0.35 ? head.slice(0, end + 1) : `${head.slice(0, head.lastIndexOf(" ")).replace(/[,;:\s]+$/, "")}…`;
}

/** Names that are ordinary words, or that headlines spell another way. */
const SPELLINGS: Record<string, RegExp> = {
  send: /^Send (?!\w+ing\b)|\bSend (Wallet|Connect|App|Foundation)\b/, p2p: /\bP2P(\.org| Staking)/i, ledger: /(?<![Dd]istributed |[Ss]hared )\bLedger\b(?! Repo)/,
  "j-p-morgan": /\bJ\.?P\.? ?Morgan\b/i, "sg-forge": /\bSG[- ]?Forge\b|G\w+rale[- ]Forge/i, "london-stock-exchange": /\bLSEG\b|London Stock Exchange/i,
};
/** Whether a headline is really about the company and Canton. One-word names must match their capitals, so "copper" the metal is not Copper. */
export function namesCompany(title: string, c: { id: string; name: string }): boolean {
  if (title.length < 20 || !/\bCanton\b|\bCC\b|\bCNTN\b|super validator|global synchronizer/i.test(title.replace(/Canton Signals/g, "")) || /\.\.\.|…|\s\|\s/.test(title)) return false;
  const re = SPELLINGS[c.id] ?? new RegExp(`(?<![\\p{L}\\p{N}])${c.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}])`, /\s/.test(c.name) ? "iu" : "u");
  return re.test(title);
}

export const roleNames = (c: Company) => [...new Set((c.roles ?? []).map((x) => ROLES[x] ?? x))];

/** Official Canton news plus the site's own stories, one per headline, newest first. The briefing and its index card both read this list. */
export function mergeStories(c: Company, r: RegistryData, stories: Story[] = []): Story[] {
  const seen = new Set<string>();
  return [...(c.news ?? []).flatMap((i): Story[] => { const n = r.news[i]; return n && web(n.url) ? [{ title: tidy(n.title), url: n.url, date: (n.published ?? "").slice(0, 10), source: "Canton Network" }] : []; }), ...stories]
    .filter((s) => { const k = s.title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().slice(0, 60); return k && !seen.has(k) && !!seen.add(k); }).sort((a, b) => b.date.localeCompare(a.date));
}

/** How many of a company's newest stored stories a briefing reads. The index reads the same number, so it never shows an older one. */
export const STORY_ROWS = 30;
export type FeedRow = { title: string | null; url: string; host: string | null; published_at: string | null; project_ids?: string[] | null };
/** The site's own stories that name the company in the headline. Search-result titles cut with "..." or "|" are left out. */
export function feedStories(rows: FeedRow[], c: { id: string; name: string }): Story[] {
  const host = (h: string | null) => (h ?? "").replace(/^www\./, "");
  return rows.filter((x) => x.title && /^https?:\/\//.test(x.url) && namesCompany(x.title, c))
    .map((x) => ({ title: x.title ?? "", url: x.url, date: (x.published_at ?? "").slice(0, 10), source: host(x.host) === "canton.w3ai.io" ? "Canton Signals" : host(x.host) }));
}

export type BriefingRow = { slug: string; name: string; category: string; line: string; logo: string | null; website: string | null; roles: string[]; headline: Story | null };
/** The index cards. `feed` is the newest stored stories across all companies, newest first; each company reads only its newest STORY_ROWS, as its briefing does. */
export function briefingRows(r: RegistryData, feed: FeedRow[] = []): BriefingRow[] {
  const by = new Map(r.projects.map((p) => [p.id, p])), mine = new Map<string, FeedRow[]>(COMPANIES.map((e) => [e.id, []]));
  for (const row of feed) for (const id of row.project_ids ?? []) { const list = mine.get(id); if (list && list.length < STORY_ROWS) list.push(row); }
  return COMPANIES.flatMap((e) => {
    const c = by.get(e.id); if (!c) return [];
    return [{ slug: e.slug, name: c.name, category: c.categories?.[0] ?? "Uncategorised", line: tidy(c.tagline?.text), logo: web(c.logo), website: web(c.website), roles: roleNames(c), headline: mergeStories(c, r, feedStories(mine.get(e.id) ?? [], c))[0] ?? null }];
  });
}

export function buildBriefing(entry: { id: string; slug: string }, r: RegistryData, extra: { stories?: Story[]; github?: Github | null; now?: number } = {}): Briefing | null {
  const c = r.projects.find((p) => p.id === entry.id); if (!c) return null;
  const said = (c.descriptions ?? []).filter((d) => tidy(d.text)), official = said.find((d) => d.source === "canton.network");
  const best = [...said].sort((a, b) => tidy(b.text).length - tidy(a.text).length)[0], tagline = tidy(c.tagline?.text);
  const about = best ? { text: sentences(best.text ?? "", 620), source: best.source ?? "" } : { text: tagline || "The registry holds no description for this company yet.", source: tagline ? "canton.network" : "" };
  const canton = official && official !== best ? sentences(official.text ?? "", 260) : null;
  const facts = FACTS.flatMap((k) => { const v = c.facts?.[k]?.value; return typeof v === "string" && tidy(v) ? [{ label: LABEL[k] ?? k, value: sentences(v, 110) }] : []; });
  const all = mergeStories(c, r, extra.stories);
  const near = new Map<string, number>();
  for (const e of r.relationships) if (e.kind !== "canton_network" && e.kind !== "mentioned_in_profile" && (e.a === c.id || e.b === c.id)) { const o = e.a === c.id ? e.b : e.a; if (!NETWORK.has(o)) near.set(o, (near.get(o) ?? 0) + 1); }
  const peers = [...near].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 8).flatMap(([id]) => { const p = r.projects.find((x) => x.id === id); return p ? [{ name: p.name, slug: COMPANIES.find((x) => x.id === id)?.slug ?? null }] : []; });
  const have = new Set(facts.map((f) => f.label)), dates = (c.sources ?? []).map((s) => (s.checked_at ?? s.fetched_at ?? "").slice(0, 10)).filter(Boolean).sort();
  return {
    slug: entry.slug, name: c.name, registryId: c.id, tagline, category: c.categories?.[0] ?? "Uncategorised", website: web(c.website), logo: web(c.logo), about, canton,
    listing: LISTING[c.verification ?? ""] ?? "Listed in the Canton registry.", roles: roleNames(c), facts,
    missing: FACTS.map((k) => LABEL[k] ?? k).filter((k) => !have.has(k)), stories: all.slice(0, 5), storyTotal: all.length, peers, github: extra.github ?? null,
    sources: (c.sources ?? []).flatMap((s) => (web(s.url) ? [{ name: s.name ?? "Source", url: s.url as string }] : [])), profileDate: dates.at(-1) ?? c.last_verified ?? null, builtAt: new Date(extra.now ?? Date.now()).toISOString(),
  };
}

export const longDate = (iso: string) => { const d = new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso); return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }); };
export const githubLine = (g: Github) => `${g.repos.toLocaleString("en-US")} public ${g.repos === 1 ? "repository" : "repositories"}, ${g.stars.toLocaleString("en-US")} ${g.stars === 1 ? "star" : "stars"}${g.lastPush ? `, last updated ${longDate(g.lastPush.slice(0, 10))}` : ""}. Covers all of its public work, not only Canton.`;
export const missingLine = (b: Briefing) => (b.missing.length ? `Not in the registry: ${b.missing.join(", ").toLowerCase()}.` : "");
