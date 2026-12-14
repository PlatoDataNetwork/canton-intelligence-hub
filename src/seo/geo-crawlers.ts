// GEO tab logic: which AI and search crawlers this site's robots.txt lets in, and how many
// addresses its sitemaps list. Pure functions; the tab feeds them the live files.

export type Purpose = "search" | "user" | "training" | "other";
export type Crawler = { ua: string; purpose: Purpose };
/** `botric` lists the engine keys the Analytics snapshot scores for this assistant, when it scores any. */
export type Engine = { key: string; name: string; botric?: string[]; crawlers: Crawler[] };

export const PURPOSE_LABEL: Record<Purpose, string> = {
  search: "Search index",
  user: "User-requested fetch",
  training: "Model training",
  other: "Other",
};

export const ENGINES: Engine[] = [
  { key: "chatgpt", name: "ChatGPT", botric: ["gpt"], crawlers: [
    { ua: "OAI-SearchBot", purpose: "search" }, { ua: "ChatGPT-User", purpose: "user" },
    { ua: "GPTBot", purpose: "training" }, { ua: "OAI-AdsBot", purpose: "other" },
  ] },
  { key: "perplexity", name: "Perplexity", botric: ["perplexity"], crawlers: [
    { ua: "PerplexityBot", purpose: "search" }, { ua: "Perplexity-User", purpose: "user" },
  ] },
  { key: "google", name: "Gemini & Google", botric: ["gemini", "google_ai_overview"], crawlers: [
    { ua: "Googlebot", purpose: "search" }, { ua: "Google-Extended", purpose: "training" }, { ua: "GoogleOther", purpose: "other" },
  ] },
  { key: "claude", name: "Claude", botric: ["anthropic"], crawlers: [
    { ua: "Claude-SearchBot", purpose: "search" }, { ua: "Claude-User", purpose: "user" }, { ua: "ClaudeBot", purpose: "training" },
  ] },
  { key: "bing", name: "Bing & Copilot", crawlers: [{ ua: "Bingbot", purpose: "search" }] },
  { key: "duckduckgo", name: "DuckDuckGo", crawlers: [
    { ua: "DuckDuckBot", purpose: "search" }, { ua: "DuckAssistBot", purpose: "user" },
  ] },
  { key: "brave", name: "Brave", crawlers: [{ ua: "Bravebot", purpose: "search" }] },
  { key: "apple", name: "Apple", crawlers: [
    { ua: "Applebot", purpose: "search" }, { ua: "Applebot-Extended", purpose: "training" },
  ] },
  { key: "meta", name: "Meta AI", crawlers: [{ ua: "Meta-ExternalAgent", purpose: "training" }] },
  { key: "others", name: "Other AI", crawlers: [
    { ua: "Amazonbot", purpose: "search" }, { ua: "YouBot", purpose: "search" },
    { ua: "MistralAI-User", purpose: "user" }, { ua: "CCBot", purpose: "training" },
  ] },
];

type Rule = { allow: boolean; path: string };
export type Robots = { groups: { agents: string[]; rules: Rule[] }[]; sitemaps: string[] };

export function parseRobots(text: string): Robots {
  const groups: Robots["groups"] = [];
  const sitemaps: string[] = [];
  let current: Robots["groups"][number] | null = null;
  let lastWasAgent = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, "").trim();
    const m = /^([A-Za-z-]+)\s*:\s*(.*)$/.exec(line);
    if (!m) continue;
    const field = m[1]!.toLowerCase(), value = m[2]!.trim();
    if (field === "user-agent") {
      // Consecutive User-agent lines share one group.
      if (!current || !lastWasAgent) { current = { agents: [], rules: [] }; groups.push(current); }
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (field === "sitemap") { if (value) sitemaps.push(value); continue; }
    if ((field === "allow" || field === "disallow") && current) current.rules.push({ allow: field === "allow", path: value });
  }
  return { groups, sitemaps };
}

/** explicit = named in robots.txt and allowed; default = allowed by the catch-all rule; blocked = the site root is disallowed. */
export type Access = "explicit" | "default" | "blocked";

export function accessFor(robots: Robots, ua: string): Access {
  const name = ua.toLowerCase();
  const named = robots.groups.find((g) => g.agents.includes(name));
  const group = named ?? robots.groups.find((g) => g.agents.includes("*"));
  if (!group) return "default";
  // Only rules for the site root decide this; an empty Disallow allows everything.
  const root = group.rules.filter((r) => r.path === "/");
  const blocked = root.some((r) => !r.allow) && !root.some((r) => r.allow);
  return blocked ? "blocked" : named ? "explicit" : "default";
}

export type EngineAccess = { engine: Engine; crawlers: (Crawler & { access: Access })[]; status: "open" | "partial" | "blocked" };

export function engineAccess(robots: Robots): EngineAccess[] {
  return ENGINES.map((engine) => {
    const crawlers = engine.crawlers.map((c) => ({ ...c, access: accessFor(robots, c.ua) }));
    const blocked = crawlers.filter((c) => c.access === "blocked").length;
    return { engine, crawlers, status: blocked === 0 ? "open" : blocked === crawlers.length ? "blocked" : "partial" };
  });
}

export const countLocs = (xml: string): number => (xml.match(/<loc>/g) ?? []).length;

/** Child sitemap paths of a sitemap index, made relative so they load from whichever host serves the page. */
export function sitemapChildren(xml: string): string[] {
  if (!xml.includes("<sitemapindex")) return [];
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => {
    const loc = m[1]!.replace(/&amp;/g, "&");
    try { const u = new URL(loc); return u.pathname + u.search; } catch { return loc; }
  });
}

export function sitemapKind(path: string): "Pages" | "Registry" | "Stories" | "Other" {
  if (path.includes("sitemap-pages")) return "Pages";
  if (path.includes("sitemap-registry")) return "Registry";
  if (/sitemap-(feed|signals|activity)/.test(path)) return "Stories";
  return "Other";
}
