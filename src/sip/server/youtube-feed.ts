// @ts-nocheck
// Daily-cached YouTube feed.
// Pulls the last 30 days of videos from two specific channels:
//   - MSTR Today & the Treasury Titans (UC6xtdOXCITDK3tCm4Yi4wiw)
//   - Treasury Titans: Bitcoin News    (UCp-TeIUMbWoY0Vvq53Z0OKQ)
// Cached in-memory per isolate for ~24h to minimize quota usage.
const corsHeaders = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };

const YOUTUBE_API_KEY = process.env["YOUTUBE_API_KEY"];
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24h
const WINDOW_DAYS = 30;

type CacheEntry = { at: number; data: unknown };
const cache = new Map<string, CacheEntry>();

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ",
  ndash: "–", mdash: "—", hellip: "…",
  lsquo: "\u2018", rsquo: "\u2019", ldquo: "\u201C", rdquo: "\u201D",
};
function decodeEntities(s: string): string {
  if (!s) return "";
  return s.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (m, e: string) => {
    if (e[0] === "#") {
      const hex = e[1] === "x" || e[1] === "X";
      const code = parseInt(e.slice(hex ? 2 : 1), hex ? 16 : 10);
      try { return Number.isFinite(code) ? String.fromCodePoint(code) : m; } catch { return m; }
    }
    return NAMED_ENTITIES[e.toLowerCase()] ?? m;
  });
}

const CHANNELS: { key: string; id?: string; handle?: string; label: string }[] = [
  { key: "strategy", handle: "strategysoftware", label: "Strategy" },
  { key: "mstr_today", id: "UC6xtdOXCITDK3tCm4Yi4wiw", label: "MSTR Today" },
  { key: "crypto_banter", handle: "CryptoBanterGroup", label: "Crypto Banter" },
  { key: "adam_livingston", handle: "AdamLivingstonBTC", label: "Adam Livingston" },
  { key: "bitcoin_magazine", handle: "BitcoinMagazine", label: "Bitcoin Magazine" },
  { key: "milk_road_daily", handle: "milkroaddaily", label: "Milk Road Daily" },
  { key: "coin_bureau", handle: "CoinBureau", label: "Coin Bureau" },
  { key: "into_cryptoverse", handle: "benjaminjcowen", label: "Into The Cryptoverse" },
  { key: "bankless", handle: "Bankless", label: "Bankless" },
  { key: "invest_answers", handle: "InvestAnswers", label: "InvestAnswers" },
  { key: "digital_asset_news", handle: "DigitalAssetNews", label: "Digital Asset News" },
  { key: "unchained", handle: "UnchainedCrypto", label: "Unchained" },
  { key: "simply_bitcoin", handle: "simplybitcoin", label: "Simply Bitcoin" },
];

// Cache resolved channel metadata (id + uploads playlist) to avoid repeat lookups.
const channelMetaCache = new Map<string, { id: string; uploads: string }>();
async function resolveChannelMeta(ch: { id?: string; handle?: string }): Promise<{ id: string; uploads: string }> {
  const cacheKey = ch.id ?? (ch.handle ? `@${ch.handle}` : "");
  const cached = channelMetaCache.get(cacheKey);
  if (cached) return cached;
  const url = new URL("https://www.googleapis.com/youtube/v3/channels");
  url.searchParams.set("part", "contentDetails");
  if (ch.id) url.searchParams.set("id", ch.id);
  else if (ch.handle) url.searchParams.set("forHandle", ch.handle);
  else throw new Error("Channel missing id and handle");
  url.searchParams.set("key", YOUTUBE_API_KEY!);
  const res = await fetch(url.toString());
  if (!res.ok) throw new Error(`YouTube channel resolve ${res.status}: ${await res.text()}`);
  const json = await res.json();
  const item = json.items?.[0];
  const id = item?.id;
  const uploads = item?.contentDetails?.relatedPlaylists?.uploads;
  if (!id || !uploads) throw new Error(`Could not resolve channel ${cacheKey}`);
  const meta = { id, uploads };
  channelMetaCache.set(cacheKey, meta);
  return meta;
}

// Uses playlistItems.list (1 unit / 50 items) against the channel's uploads playlist and
// paginates via nextPageToken until we hit maxResults, run out of pages, or (when a
// date cutoff is set) the playlist rolls past the publishedAfter window.
async function fetchChannelVideos(
  uploadsPlaylistId: string,
  publishedAfter: string | null,
  maxResults = 150,
) {
  const cutoff = publishedAfter ? new Date(publishedAfter).getTime() : 0;
  const collected: any[] = [];
  let pageToken: string | undefined = undefined;
  let pages = 0;
  const MAX_PAGES = 6; // 6 pages × 50 = up to 300 items scanned per channel

  while (collected.length < maxResults && pages < MAX_PAGES) {
    const url = new URL("https://www.googleapis.com/youtube/v3/playlistItems");
    url.searchParams.set("part", "snippet,contentDetails");
    url.searchParams.set("playlistId", uploadsPlaylistId);
    url.searchParams.set("maxResults", "50");
    if (pageToken) url.searchParams.set("pageToken", pageToken);
    url.searchParams.set("key", YOUTUBE_API_KEY!);
    const res = await fetch(url.toString());
    if (!res.ok) {
      const body = await res.text();
      throw new Error(`YouTube API ${res.status}: ${body}`);
    }
    const json = await res.json();
    const items = (json.items ?? []).map((it: any) => {
      const videoId = it.contentDetails?.videoId ?? it.snippet?.resourceId?.videoId;
      const publishedAt = it.contentDetails?.videoPublishedAt ?? it.snippet?.publishedAt ?? "";
      return {
        videoId,
        publishedAt,
        title: decodeEntities(it.snippet?.title ?? ""),
        description: decodeEntities(it.snippet?.description ?? ""),
        channel: decodeEntities(it.snippet?.videoOwnerChannelTitle ?? it.snippet?.channelTitle ?? ""),
        thumbnail:
          it.snippet?.thumbnails?.high?.url ||
          it.snippet?.thumbnails?.medium?.url ||
          it.snippet?.thumbnails?.default?.url ||
          "",
        url: videoId ? `https://www.youtube.com/watch?v=${videoId}` : "",
      };
    });

    let rolledPast = false;
    for (const v of items) {
      if (!v.videoId) continue;
      const ts = new Date(v.publishedAt).getTime();
      if (cutoff && ts < cutoff) { rolledPast = true; continue; }
      collected.push(v);
      if (collected.length >= maxResults) break;
    }

    pageToken = json.nextPageToken;
    pages += 1;
    if (!pageToken) break;
    // If we're filtering by date and this page already rolled past the cutoff,
    // subsequent pages are older still — stop paginating.
    if (cutoff && rolledPast) break;
  }

  return collected.slice(0, maxResults);
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    if (!YOUTUBE_API_KEY) {
      throw new Error("YOUTUBE_API_KEY is not configured");
    }

    const url = new URL(req.url);
    const topic = url.searchParams.get("topic") ?? "all";
    const cacheKey = `feed:${topic}`;
    const cached = cache.get(cacheKey);
    const httpCache = "public, max-age=900, s-maxage=3600, stale-while-revalidate=86400";
    if (cached && Date.now() - cached.at < CACHE_TTL_MS) {
      return new Response(
        JSON.stringify({ cached: true, ...(cached.data as object) }),
        { headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": httpCache } },
      );
    }

    const publishedAfter = new Date(
      Date.now() - WINDOW_DAYS * 24 * 60 * 60 * 1000,
    ).toISOString();

    const targets =
      topic === "all"
        ? CHANNELS
        : CHANNELS.filter((c) => c.key === topic);
    const channels = targets.length > 0 ? targets : CHANNELS;

    const groups: Record<string, unknown[]> = {};
    const channelErrors: Record<string, string> = {};
    for (const ch of channels) {
      try {
        const meta = await resolveChannelMeta(ch);
        // Date window disabled by default so all channels paginate consistently.
        groups[ch.key] = await fetchChannelVideos(meta.uploads, null, 150);
      } catch (chErr) {
        const msg = chErr instanceof Error ? chErr.message : "Unknown error";
        console.error(`youtube-feed: channel ${ch.key} failed: ${msg}`);
        groups[ch.key] = [];
        channelErrors[ch.key] = msg;
      }
    }

    // Build a merged, de-duplicated, date-sorted list.
    const seen = new Set<string>();
    const merged: any[] = [];
    for (const list of Object.values(groups)) {
      for (const v of list as any[]) {
        if (seen.has(v.videoId)) continue;
        seen.add(v.videoId);
        merged.push(v);
      }
    }
    merged.sort(
      (a, b) =>
        new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime(),
    );

    const payload = {
      groups,
      videos: merged,
      windowDays: WINDOW_DAYS,
      fetchedAt: new Date().toISOString(),
      channelErrors: Object.keys(channelErrors).length ? channelErrors : undefined,
    };
    // Only cache when we have at least some data to avoid pinning an empty response.
    if (merged.length > 0) cache.set(cacheKey, { at: Date.now(), data: payload });

    return new Response(JSON.stringify({ cached: false, ...payload }), {
      headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": httpCache },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error("youtube-feed error:", message);
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
};
export default handler;
