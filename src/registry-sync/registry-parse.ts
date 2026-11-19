// Pure parsers for the directory check (tested in registry-parse.test.ts).
export const norm = (s?: string | null) => (s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
export function domainOf(u?: string | null) {
  if (!u) return "";
  try { const h = new URL(u.includes("://") ? u : `https://${u}`).hostname.toLowerCase(); return h.startsWith("www.") ? h.slice(4) : h; } catch { return ""; }
}
const SOCIAL = ["linkedin.com", "x.com", "twitter.com", "github.com", "t.me", "medium.com", "youtube.com", "discord"];
const isSocial = (d: string) => SOCIAL.some((s) => d.includes(s));
const decode = (s: string) => s.replace(/&amp;/g, "&").replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ");
const strip = (s: string) => decode(s.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();

export type Candidate = { id: string; name: string; logo?: string | undefined; url?: string | undefined; domain?: string | undefined; description?: string | undefined };

export function parseOfficialModals(html: string): Candidate[] {
  const out: Candidate[] = [];
  const re = /<div id="([a-z0-9-]+)" class="ecosystem-modal">([\s\S]*?)class="close-modal/g;
  for (let m; (m = re.exec(html)); ) {
    const body = m[2] ?? "";
    const name = strip(body.match(/<h3[^>]*>([\s\S]*?)<\/h3>/)?.[1] ?? "");
    if (!name) continue;
    const url = decode(body.match(/<a href="([^"]+)" target="_blank"/)?.[1] ?? "") || undefined;
    const d = domainOf(url);
    out.push({ id: m[1] ?? "", name, logo: body.match(/<img src="([^"]+)"[^>]*class="ecosystem-logo"/)?.[1],
      url, domain: d && !isSocial(d) ? d : undefined, description: strip(body.match(/ecosystem-description[^>]*>([\s\S]*?)<\/div>/)?.[1] ?? "") || undefined });
  }
  return out;
}

const NOT_COMPANIES = new Set(["compare", "directory", "map", "submit", "categories", "new", "search", "list"]);
export function cctoolsSlugs(xml: string) {
  return [...new Set([...xml.matchAll(/<loc>https:\/\/cctools\.network\/ecosystem\/([a-z0-9-]+)<\/loc>/g)].map((m) => m[1] ?? ""))].filter((s) => !NOT_COMPANIES.has(s));
}

function linkType(u: string) {
  const h = domainOf(u);
  for (const [k, t] of [["x.com", "x"], ["twitter.com", "x"], ["github.com", "github"], ["linkedin.com", "linkedin"], ["discord", "discord"], ["t.me", "telegram"], ["telegram", "telegram"], ["youtube", "youtube"], ["medium.com", "blog"]] as const)
    if (h.includes(k)) return t;
  return h.startsWith("docs.") || u.includes("/docs") ? "docs" : "website";
}

function shell(id: string, name: string, src: string, srcUrl: string, kind: string, now: string, links: string[], desc: string, logo?: string) {
  const site = links.find((u) => linkType(u) === "website");
  return {
    id, name, domain: domainOf(site) || undefined, logo: logo ?? null,
    sources: [{ name: src, kind, url: srcUrl, slug: id, fetched_at: now }],
    descriptions: desc ? [{ source: src, url: srcUrl, text: desc }] : [],
    links: links.map((u) => ({ type: linkType(u), url: u, source: src, source_url: srcUrl, extracted_at: now, status: "published_by_source_not_checked", checked_at: null, http: null })),
    facts: {} as Record<string, { value: string; source: string; url: string }>,
    roles: [] as string[], utilities: [] as string[], categories: ["Other"],
    tagline: desc ? { text: desc.slice(0, 220), source: src } : null,
    website: site ?? null, wiki_sections: {}, alternatives_listed: null, last_verified: now.slice(0, 10), unavailable: [] as string[], completeness: 20,
    adoption: { stage: "listed", stage_index: 0, evidence: { listed: [{ quote: `Listed in the ${kind}`, source: src, url: srcUrl }] }, basis: "source claims, rule-classified; not independently verified", news_mentions: 0 },
    news: [] as unknown[], relationship_count: 0,
    verification: kind === "official directory" ? "official_only" : "independent_only", added_by: "daily directory check", aliases: [] as { name: string }[],
  };
}

export function buildOfficialProject(c: Candidate, now: string) {
  return shell(c.id, c.name, "canton.network", "https://www.canton.network/ecosystem", "official directory", now, c.url ? [c.url] : [], c.description ?? "", c.logo);
}

const ROLE: Record<string, string> = { "featured app": "Apps (Featured)", "service provider": "Service Provider", validator: "Validator", "super validator": "Super Validator",
  "financial institution": "Financial Institutions", "foundation member": "Canton Foundation Member", "market infrastructure": "Market Infrastructure" };
const UTIL: Record<string, string> = { "tokenized assets": "Tokenized Assets", liquidity: "Liquidity", "developer tools": "Developer Tools", payments: "Payments", exchange: "Exchanges",
  dex: "Exchanges", wallet: "Wallets", interoperability: "Interoperability", stablecoin: "Stablecoins", custody: "Custody", compliance: "Compliance",
  analytics: "Data & Analytics", security: "Forensics & Security", "node operations": "NaaS Provider", lending: "Financing" };

export function buildCctoolsProject(slug: string, html: string, now: string) {
  const lds: Record<string, unknown>[] = [];
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) { try { lds.push(JSON.parse(decode(m[1] ?? ""))); } catch { /* skip */ } }
  const org = lds.find((x) => x["@type"] === "Organization") as any;
  if (!org?.name) return null;
  const url = `https://cctools.network/ecosystem/${slug}`;
  const faq = lds.find((x) => x["@type"] === "FAQPage") as any;
  const answers: string[] = (faq?.mainEntity ?? []).map((q: any) => q?.acceptedAnswer?.text).filter(Boolean);
  const desc = [...new Set([org.description ?? "", ...answers])].join(" ").trim();
  const logo = typeof org.logo === "string" ? org.logo : org.logo?.url;
  const p = shell(slug, String(org.name).trim(), "cctools.network", url, "independent directory", now, [...new Set<string>(org.sameAs ?? [])], desc, logo);
  const knows: string[] = org.knowsAbout ?? [];
  const kl = knows.map((k) => k.toLowerCase());
  p.roles = [...new Set(kl.filter((k) => ROLE[k]).map((k) => ROLE[k] as string))].sort();
  p.utilities = [...new Set(kl.filter((k) => UTIL[k]).map((k) => UTIL[k] as string))].sort();
  p.categories = knows.slice(0, 1).length ? knows.slice(0, 1) : ["Other"];
  for (const [label, val] of [["Legal Name", org.legalName], ["Founded", org.foundingDate], ["Headquarters", org.address?.addressLocality]] as const)
    if (val) p.facts[label] = { value: String(val), source: "cctools.network", url };
  if (org.description) p.tagline = { text: org.description, source: "cctools.network" };
  return p;
}
