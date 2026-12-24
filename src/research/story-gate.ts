/* Editorial gate for the Signal Feed. Runs in plain code before any AI call, so a story that fails costs nothing.
   A story is written and published only when it is ABOUT the network or ABOUT a Registry company.
   Being posted on a Registry company's website is not enough on its own. Pure and tested; no I/O. */

/** `distinctive`: the name is not an ordinary word, so any letter case counts on the company's own site. */
export type GateCompany = { id: string; name: string; distinctive?: boolean };
export type GateStory = { url: string; host: string; title: string; description: string; body?: string; projectIds: string[]; ownSite: boolean; publishedAt?: string | null };
export type GateVerdict = { ok: boolean; score: number; reason: string };
export type GateConfig = {
  /** Names the network itself, e.g. /\bSolana\b|\$SOL\b/i */
  network: RegExp;
  /** The network's own publishers: always on topic. */
  officialHosts: RegExp;
  /** Registry ids that are general news publishers: their posts must be about the network or another company. */
  mediaIds: ReadonlySet<string>;
};

/** Stories older than this are background, not signals. */
export const GATE_MAX_AGE_MS = 14 * 86_400_000;
export const GATE_MIN_BODY = 900;

/* Page types that are not news, whoever they mention. */
const LOW_VALUE_TITLE = /\b(price (prediction|forecast|analysis|today)|technical analysis|how to (buy|sell|swap|stake|use|get|set up|create|connect|withdraw|deposit|install|add|choose)|(best|top) \d+|\d+ (best|top|ways|things|reasons|tips)|what (is|are)\b|beginner'?s guide|complete guide|ultimate guide|step[- ]by[- ]step|promo code|referral code|coupon|giveaway|sponsored|quiz|horoscope|weekly (recap|roundup|digest)|daily (recap|roundup|digest)|(will|could|can) .{2,40} (hit|reach|surge|soar|crash)|(price|rally|bulls|bears) (eyes?|targets?)|news today|latest .{0,30}news|live updates|top stories|\d+ (major|key|big) (developments|stories|events))\b/i;
/* Automated trade calls some company feeds publish: never news, and not something we repeat. */
const TRADE_CALL = /^\W*(enter|exit|long|short|buy|sell)\b.*(\d+% confidence|\/(usdc|usdt|usd1|sol)\b)/i;
/* Sites that only relist other publishers' stories; the original is used instead. */
const RELISTERS = /(^|\.)(newsnow\.co\.uk|newsnow\.com|bitrss\.com|newsminimalist\.com|cryptonews\.net|pluang\.com)$/i;
/* A Registry company's news belongs here when it concerns digital assets, not its films, games or headsets. */
const DIGITAL_ASSETS = /\b(crypto\w*|blockchains?|on-?chain|stablecoins?|token(s|i[sz]\w+)?|web3|defi|wallets?|bitcoin|ethereum|staking|validators?|smart contracts?|digital assets?|custody|NFTs?|DEX|layer[- ][12]|mainnet|protocol)\b/i;
const ANNOUNCEMENT = /\b(introduc\w+|announc\w+|launch\w*|partner\w*|now (live|available|supports?)|goes live|is here|raises?|acquir\w+|integrat\w+|upgrade|release[sd]?|v\d+\.\d+|joins?|expands?)\b/i;
const LOW_VALUE_HOST = /^(support|help|docs?|status|learn|academy|wiki|developers?|api)\./i;
const LOW_VALUE_PATH = /\/(support|help|help-center|docs|learn|academy|glossary|faq|careers|jobs|legal|terms|privacy|tag|category|author)\//i;

/* Other networks and coins. A headline that names several of them is about the market, not about this network. */
const OTHER_NETWORKS: Record<string, RegExp> = {
  bitcoin: /\b(Bitcoin|BTC)\b/g, ethereum: /\b(Ethereum|Ether|ETH)\b/g, xrp: /\b(XRP|Ripple)\b/g, solana: /\b(Solana|SOL)\b/g, cardano: /\b(Cardano|ADA)\b/g,
  avalanche: /\b(Avalanche|AVAX)\b/g, dogecoin: /\b(Dogecoin|DOGE)\b/g, bnb: /\b(BNB|BSC)\b/g, sui: /\b(Sui|SUI)\b/g, tron: /\b(Tron|TRON|TRX)\b/g, litecoin: /\b(Litecoin|LTC)\b/g,
  polygon: /\bPolygon\b/g, hyperliquid: /\b(Hyperliquid|HYPE)\b/g, chainlink: /\bLINK\b/g, polkadot: /\bPolkadot\b/g, hedera: /\b(Hedera|HBAR)\b/g, stellar: /\b(Stellar|XLM)\b/g, monad: /\bMonad\b/g, zcash: /\b(Zcash|ZEC)\b/g,
};

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const cache = new Map<string, RegExp>();
/** Case-sensitive whole-name match, so "Gate", "Save" or "Meta" never match ordinary words. */
function nameRe(name: string, anyCase = false) {
  const key = (anyCase ? "i:" : "c:") + name;
  let re = cache.get(key);
  if (!re) { re = new RegExp(`(?<![A-Za-z0-9])${esc(name)}(?![A-Za-z0-9])`, anyCase ? "gi" : "g"); cache.set(key, re); }
  return re;
}
const count = (text: string, re: RegExp) => (text.match(new RegExp(re.source, re.flags.includes("g") ? re.flags : re.flags + "g")) ?? []).length;
/** "Fidelity | 0% fee" and "Kiln1" style directory labels are reduced to the name people write. */
export const shortName = (name: string) => name.split(/\s[|•·-]\s|\s*[([]/)[0]!.replace(/[^\p{L}\p{N}.&' ]+/gu, " ").replace(/\s+/g, " ").trim();

/** The other networks a text names; the site's own network is never one of them, whichever ticker is used. */
const othersIn = (text: string, network: RegExp) => Object.entries(OTHER_NETWORKS)
  .filter(([name, re]) => !network.test(name[0]!.toUpperCase() + name.slice(1)) && (text.match(re) ?? []).length > 0).map(([, re]) => re);
/** True when the headline names other networks too and the text returns to this one rarely, or less often than to another. */
function onlyListed(head: string, body: string, network: RegExp) {
  const others = othersIn(head, network);
  if (!others.length || !body) return false; // decided once the source text has been read
  const own = count(body, network);
  return own < 3 || own < Math.max(...others.map((re) => count(body, re)));
}

/** Judges one story from its headline, summary and, when known, its text. */
export function judgeStory(s: GateStory, companies: GateCompany[], cfg: GateConfig, now = Date.now()): GateVerdict {
  const no = (reason: string): GateVerdict => ({ ok: false, score: 0, reason });
  const at = Date.parse(s.publishedAt ?? "");
  if (!at) return no("undated");
  if (now - at > GATE_MAX_AGE_MS) return no("older than 14 days");
  if (cfg.officialHosts.test(s.host)) return { ok: true, score: 100, reason: "network publisher" };
  let path = "";
  try { path = new URL(s.url).pathname; } catch { return no("invalid link"); }
  if (LOW_VALUE_HOST.test(s.host) || LOW_VALUE_PATH.test(path)) return no("reference page, not news");
  if (RELISTERS.test(s.host)) return no("relisted from another publisher");
  if (TRADE_CALL.test(s.title)) return no("automated trade call");
  if (s.title.trim().split(/\s+/).length < 3) return no("no real headline");
  if (LOW_VALUE_TITLE.test(s.title)) return no("guide, list or price-prediction page");

  const head = `${s.title}\n${s.description}`, body = s.body ?? "";
  if (body && body.length < GATE_MIN_BODY) return no("too little source text");
  const inTitle = cfg.network.test(s.title), inHead = inTitle || cfg.network.test(s.description), inBody = count(body, cfg.network);
  const named = companies.filter((c) => s.projectIds.includes(c.id) && !cfg.mediaIds.has(c.id))
    .map((c) => ({ name: shortName(c.name), anyCase: s.ownSite && !!c.distinctive })).filter((n) => n.name.length >= 3);
  const most = (text: string) => Math.max(0, ...named.map((n) => count(text, nameRe(n.name, n.anyCase))));
  const companyTitle = most(s.title) > 0, companyHead = companyTitle || most(s.description) > 0, companyBody = most(body);

  // 1. The network is the subject, or the story returns to it.
  const listed = othersIn(s.title, cfg.network).length > 0;
  if ((inTitle || inHead) && onlyListed(inTitle ? s.title : head, body, cfg.network)) return no("network only listed among others");
  if (inTitle) return { ok: true, score: (listed ? 45 : 80) + (companyHead ? 10 : 0), reason: "network in headline" };
  if (inHead || inBody >= 3) return { ok: true, score: 60 + (companyHead ? 15 : 0), reason: "network named in story" };
  // 2. A Registry company is the subject, in news about digital assets.
  if (named.length && DIGITAL_ASSETS.test(`${head}\n${body.slice(0, 4000)}`)) {
    const bonus = inBody ? 10 : 0;
    if (companyTitle) return { ok: true, score: 50 + bonus, reason: "company in headline" };
    if (s.ownSite && ANNOUNCEMENT.test(s.title)) return { ok: true, score: 40 + bonus, reason: "company's own announcement" };
    if (companyHead && (inBody || (s.ownSite && companyBody >= 2))) return { ok: true, score: 35 + bonus, reason: "company in summary" };
  }
  return no("not about the network or a Registry company");
}

const words = (t: string) => new Set(t.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").split(/\s+/).filter((w) => w.length > 3));
/** True when two headlines cover the same event. */
export function sameEvent(a: string, b: string) {
  const x = words(a), y = words(b), small = Math.min(x.size, y.size);
  if (small < 4) return false;
  let shared = 0; for (const w of x) if (y.has(w)) shared++;
  return shared / small >= 0.7;
}

export const DAILY_MAX = 40;
export const DAILY_MAX_PER_HOST = 3;
export type Candidate = { url: string; host: string; title: string; score: number; publishedAt: string };
/** Best stories first, within the day's limits, one per event. `today` holds what was already written in the last 24 hours. */
export function pickStories(candidates: Candidate[], today: { host: string; title: string }[], limit: number) {
  const perHost = new Map<string, number>(), titles = today.map((t) => t.title), out: Candidate[] = [];
  for (const t of today) perHost.set(t.host, (perHost.get(t.host) ?? 0) + 1);
  let room = Math.min(limit, DAILY_MAX - today.length);
  for (const c of [...candidates].sort((a, b) => b.score - a.score || Date.parse(b.publishedAt) - Date.parse(a.publishedAt))) {
    if (room <= 0) break;
    if ((perHost.get(c.host) ?? 0) >= DAILY_MAX_PER_HOST || titles.some((t) => sameEvent(t, c.title))) continue;
    out.push(c); room--; titles.push(c.title); perHost.set(c.host, (perHost.get(c.host) ?? 0) + 1);
  }
  return out;
}
