/* Official Canton news feeds (CantonNews.org + canton.network blog/news), pulled
   on a schedule into feed_items so every new article reaches Intelligence and the
   Signal Feed; the rewrite job then writes our attributed summary. */
import sources from "./feed-sources.json";

/** Official Canton feeds: every item is relevant. */
export const RSS_FEEDS = [
  { url: "https://cantonnews.org/feed", host: "cantonnews.org" },
  { url: "https://www.canton.network/blog/rss.xml", host: "canton.network" },
  { url: "https://www.canton.network/news/rss.xml", host: "canton.network" },
];
/** Major crypto/fintech outlets plus news searches: only items that name Canton or a Registry company are kept. */
export const CRYPTO_FEEDS = [
  { url: "https://www.coindesk.com/arc/outboundfeeds/rss/", host: "coindesk.com" },
  { url: "https://cointelegraph.com/rss", host: "cointelegraph.com" },
  { url: "https://www.theblock.co/rss.xml", host: "theblock.co" },
  { url: "https://decrypt.co/feed", host: "decrypt.co" },
  { url: "https://blockworks.co/feed", host: "blockworks.co" },
  { url: "https://cryptoslate.com/feed/", host: "cryptoslate.com" },
  { url: "https://bitcoinmagazine.com/.rss/full/", host: "bitcoinmagazine.com" },
  { url: "https://thedefiant.io/api/feed", host: "thedefiant.io" },
  { url: "https://www.dlnews.com/arc/outboundfeeds/rss/", host: "dlnews.com" },
  { url: "https://www.ledgerinsights.com/feed/", host: "ledgerinsights.com" },
  { url: "https://cryptonews.com/news/feed/", host: "cryptonews.com" },
  { url: "https://beincrypto.com/feed/", host: "beincrypto.com" },
  { url: "https://u.today/rss", host: "u.today" },
  { url: "https://www.finextra.com/rss/headlines.aspx", host: "finextra.com" },
  { url: "https://www.bing.com/news/search?q=%22Canton+Network%22&format=rss&setlang=en-US&cc=US", host: "bing" },
  { url: "https://www.bing.com/news/search?q=%22Canton+Coin%22&format=rss&setlang=en-US&cc=US", host: "bing" },
  { url: "https://www.bing.com/news/search?q=%22Digital+Asset%22+Daml+OR+Canton&format=rss&setlang=en-US&cc=US", host: "bing" },
];
const CANTON_RE = /\b(canton network|canton coin|canton foundation|global synchronizer|digital asset holdings|daml)\b/i;
const GENERIC = new Set(["circle","block","chain","bridge","vault","index","alpha","delta","prime","nexus","apex","core","node","lock","nuts","rize","oasis","swift","pillar","anchor","fusion","origin","matrix","quantum","summit","harbor","atlas"]);
/** Big or common-word names: only kept when the story also names Canton, so general market news doesn't flood Signals. */
const NEEDS_CANTON = new Set(["kraken","gemini","ripple","microsoft","fidelity","nasdaq","robinhood","mastercard","vanguard","deloitte","capgemini","bybit","bitget","kucoin","upbit","bithumb","bitkub","bitrue","lbank","chainlink","galaxy","ledger","catalyst","elliptic","hyperliquid","layerzero","wormhole","paxos","euroclear","euronext","coinbase","binance","standard chartered","nomura","vodafone","worldpay","republic","titan","zenith","float","copper","derive","squid","sherlock","validity","blueprint","minted","transcend","jubilee","rocky","stardust","pulsar","prometheus","moonshot","doomsday","lattice","magna","maestro","sanctum","umbra","allocate","obligate","unhedged","tradeweb","token terminal","alchemy","ethena","talos","taurus","saxon","canal","alpaca","kaiko","nansen","glassnode","certik","bitstamp","bitpanda","bitgo","fireblocks","figment","falconx","wintermute","keyrock","icapital","uphold","premia","marex","cartesi","centrifuge","walletconnect","openzeppelin","immunefi","hacken","halborn","slowmist","peckshield","quantstamp","coinshares","21shares","blockdaemon","everstake","polychain","goldsky","redstone","transak","turnkey","zerohash","coincover","goldman sachs","jpmorgan","bnp paribas","hsbc","citi","dtcc","broadridge","s&p global","moody's","visa","cboe","digital asset","circle","block"]);
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const COMPANIES = ((sources as { projects: { id: string; name: string }[] }).projects)
  .filter((p) => p.name.length >= 5 && !GENERIC.has(p.name.toLowerCase()))
  .map((p) => ({ id: p.id, brand: NEEDS_CANTON.has(p.name.toLowerCase()), re: new RegExp(`(^|[^A-Za-z0-9])${esc(p.name)}([^A-Za-z0-9]|$)`) }));

/** Registry companies named in a story (case-sensitive name match) and whether Canton itself is named. */
export function matchCompanies(text: string) {
  const canton = CANTON_RE.test(text);
  const hits = COMPANIES.filter((c) => c.re.test(text));
  const ids = hits.map((c) => c.id);
  return { canton, ids, relevant: canton || hits.some((c) => !c.brand) };
}
export const RSS_RESYNC_MS = 60 * 60_000;

const decode = (s: string) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&amp;/g, "&");
const strip = (s: string) => decode(s).replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
const tag = (x: string, t: string) => x.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`))?.[1] ?? "";

export function parseRss(xml: string, feedHost: string) {
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, x]) => {
    let host = feedHost;
    let url = strip(tag(x!, "link"));
    // News-search items wrap the original article; keep the publisher's own URL and host.
    const wrapped = url.includes("bing.com/news/apiclick") ? new URL(url).searchParams.get("url") : null;
    if (wrapped) { url = wrapped; try { host = new URL(wrapped).hostname.replace(/^www\./, ""); } catch { /* keep */ } }
    const date = Date.parse(strip(tag(x!, "pubDate")));
    const image = x!.match(/<media:content[^>]*url="([^"]+)"/)?.[1];
    return { url, title: strip(tag(x!, "title")), description: strip(tag(x!, "description")).slice(0, 600), host, published_at: date ? new Date(date).toISOString() : null, image };
  }).filter((i) => i.url.startsWith("http") && i.title && !/\/today$/.test(i.url));
}

export async function syncRss(db: any, hashId: (s: string) => string, timeoutMs = 2000) {
  const get = async (f: { url: string; host: string }) => {
    try {
      const r = await fetch(f.url, { headers: { "User-Agent": "Mozilla/5.0 (compatible; CantonSignals/1.0)" }, signal: AbortSignal.timeout(timeoutMs) });
      return r.ok ? parseRss(await r.text(), f.host) : [];
    } catch { return []; }
  };
  const [official, crypto] = await Promise.all([Promise.all(RSS_FEEDS.map(get)), Promise.all(CRYPTO_FEEDS.map(get))]);
  const picked = [
    ...official.flat().map((i) => ({ ...i, ids: [] as string[], feed: "rss" })),
    ...crypto.flat().flatMap((i) => { const m = matchCompanies(`${i.title} ${i.description}`); return m.relevant ? [{ ...i, ids: m.ids, feed: "crypto-rss" }] : []; }),
  ];
  const rows = [...new Map(picked.map((i) => [i.url, i])).values()].map((i) => ({ id: hashId(i.url.split("#")[0]!.split("?")[0]!.replace(/\/$/, "").toLowerCase()), url: i.url, title: i.title, description: i.description, host: i.host, source_type: i.feed === "rss" ? "web" : "news", project_ids: i.ids, published_at: i.published_at, meta: { feed: i.feed, ...(i.image ? { image: i.image } : {}) } }));
  if (!rows.length) return 0;
  const { data: have } = await db.from("feed_items").select("id").in("id", rows.map((r) => r.id));
  const known = new Set((have ?? []).map((r: { id: string }) => r.id));
  const fresh = rows.filter((r) => !known.has(r.id));
  // Only new rows are written, and never over a stored one (a parallel run could have just saved it with our headline).
  if (fresh.length) { const { error } = await db.from("feed_items").upsert(fresh, { onConflict: "id", ignoreDuplicates: true }); if (error) throw error; }
  return fresh.length;
}
