/* X Data: reads profile + recent-post metrics for the two owned X accounts. Results are cached in
   feed_sync_state for CACHE_MS because the page is public and every X API read costs credits. */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { xBearer, xOAuthStatus } from "@/research/x-oauth2.server";
import type { XAccountData, XDataBundle, XPost } from "./x-data";

const db = supabaseAdmin as any;
const KEY = "x_data_snapshot";
const CACHE_MS = 30 * 60_000;
const API = "https://api.x.com";

type Caller = (path: string) => Promise<any>;

function oauth1Caller(): Caller | null {
  const consumerKey = process.env["X_CONSUMER_KEY"], consumerSecret = process.env["X_CONSUMER_SECRET"];
  const accessToken = process.env["X_ACCESS_TOKEN"], accessSecret = process.env["X_ACCESS_TOKEN_SECRET"];
  if (!consumerKey || !consumerSecret || !accessToken || !accessSecret) return null;
  const c = { consumerKey, consumerSecret, accessToken, accessSecret };
  return (path) => signedFetch(path, c);
}

async function signedFetch(path: string, c: { consumerKey: string; consumerSecret: string; accessToken: string; accessSecret: string }) {
  const { default: OAuth } = await import("oauth-1.0a");
  const { createHmac } = await import("node:crypto");
  const oauth = new OAuth({ consumer: { key: c.consumerKey, secret: c.consumerSecret }, signature_method: "HMAC-SHA1", hash_function: (b, k) => createHmac("sha1", k).update(b).digest("base64") });
  const url = API + path;
  const header = oauth.toHeader(oauth.authorize({ url, method: "GET" }, { key: c.accessToken, secret: c.accessSecret }));
  return read(url, { ...header });
}

async function read(url: string, headers: Record<string, string>) {
  const r = await fetch(url, { headers, signal: AbortSignal.timeout(15_000) });
  const raw = await r.text();
  if (!r.ok) throw new Error(`X [${r.status}] ${raw.slice(0, 200)}`);
  return JSON.parse(raw);
}

const bearerFor = (a: "CantonSignals" | "infinitisignals"): Caller => async (path) => read(API + path, { Authorization: `Bearer ${await xBearer(a)}` });
const bearerCaller = bearerFor("CantonSignals");

const USER_FIELDS = "public_metrics,profile_image_url,description,created_at,verified";
const TWEET_FIELDS = "public_metrics,created_at,referenced_tweets,non_public_metrics,organic_metrics";

async function account(handle: string, call: Caller | null, lookup = false): Promise<XAccountData> {
  const base = { handle, fetchedAt: new Date().toISOString() };
  if (!call) return { ...base, error: "Credentials are not configured" };
  try {
    const me = await call(lookup ? `/2/users/by/username/${handle}?user.fields=${USER_FIELDS}` : `/2/users/me?user.fields=${USER_FIELDS}`);
    const u = me.data;
    let tweets: any;
    try { tweets = await call(`/2/users/${u.id}/tweets?max_results=50&exclude=retweets&tweet.fields=${TWEET_FIELDS}`); }
    catch { tweets = await call(`/2/users/${u.id}/tweets?max_results=50&exclude=retweets&tweet.fields=public_metrics,created_at,referenced_tweets`); }
    const posts: XPost[] = (tweets.data ?? []).map((t: any) => ({
      id: t.id, text: String(t.text).replaceAll("&gt;", ">").replaceAll("&lt;", "<").replaceAll("&amp;", "&"), createdAt: t.created_at,
      likes: t.public_metrics?.like_count ?? 0, reposts: t.public_metrics?.retweet_count ?? 0,
      replies: t.public_metrics?.reply_count ?? 0, quotes: t.public_metrics?.quote_count ?? 0,
      bookmarks: t.public_metrics?.bookmark_count ?? 0,
      impressions: t.non_public_metrics?.impression_count ?? t.public_metrics?.impression_count ?? 0,
      reply: Boolean(t.referenced_tweets?.some((r: any) => r.type === "replied_to")),
      profileClicks: t.non_public_metrics?.user_profile_clicks ?? t.organic_metrics?.user_profile_clicks ?? null,
      linkClicks: t.non_public_metrics?.url_link_clicks ?? t.organic_metrics?.url_link_clicks ?? null,
    }));
    return {
      ...base, handle: u.username, name: u.name, avatar: u.profile_image_url, description: u.description,
      followers: u.public_metrics?.followers_count ?? 0, following: u.public_metrics?.following_count ?? 0,
      postCount: u.public_metrics?.tweet_count ?? 0, listed: u.public_metrics?.listed_count ?? 0, posts,
    };
  } catch (e) {
    return { ...base, error: e instanceof Error ? e.message.replace(/[A-Za-z0-9_-]{30,}/g, "[redacted]") : "Unavailable" };
  }
}

/**
 * Reads one PUBLIC account we do not own — used by the rotating directory sweep.
 * Only public metrics come back: impressions, link clicks and profile clicks are owner-only, so
 * those stay null rather than being guessed. Billed per post returned, so `max` is the budget.
 */
export async function readPublicAccount(handle: string, max: number): Promise<XAccountData> {
  const call = oauth1Caller() ?? bearerCaller;
  const base = { handle, fetchedAt: new Date().toISOString() };
  try {
    const me = await call(`/2/users/by/username/${encodeURIComponent(handle)}?user.fields=${USER_FIELDS}`);
    const u = me.data;
    if (!u?.id) return { ...base, error: "No such account" };
    const limit = Math.max(5, Math.min(100, max));
    const tweets = await call(`/2/users/${u.id}/tweets?max_results=${limit}&exclude=retweets&tweet.fields=public_metrics,created_at,referenced_tweets`);
    const posts: XPost[] = (tweets.data ?? []).map((t: any) => ({
      id: t.id, text: String(t.text).replaceAll("&gt;", ">").replaceAll("&lt;", "<").replaceAll("&amp;", "&"), createdAt: t.created_at,
      likes: t.public_metrics?.like_count ?? 0, reposts: t.public_metrics?.retweet_count ?? 0,
      replies: t.public_metrics?.reply_count ?? 0, quotes: t.public_metrics?.quote_count ?? 0,
      bookmarks: t.public_metrics?.bookmark_count ?? 0,
      impressions: t.public_metrics?.impression_count ?? 0,
      reply: Boolean(t.referenced_tweets?.some((r: any) => r.type === "replied_to")),
      profileClicks: null, linkClicks: null,
    }));
    return {
      ...base, handle: u.username, name: u.name, avatar: u.profile_image_url, description: u.description,
      followers: u.public_metrics?.followers_count ?? 0, following: u.public_metrics?.following_count ?? 0,
      postCount: u.public_metrics?.tweet_count ?? 0, listed: u.public_metrics?.listed_count ?? 0, posts,
    };
  } catch (e) {
    return { ...base, error: e instanceof Error ? e.message.replace(/[A-Za-z0-9_-]{30,}/g, "[redacted]") : "Unavailable" };
  }
}

export async function readXData(force = false): Promise<XDataBundle> {
  const { data } = await db.from("feed_sync_state").select("value").eq("key", KEY).maybeSingle();
  const cached = data?.value as XDataBundle | undefined;
  const age = cached ? Date.now() - Date.parse(cached.generatedAt) : Infinity;
  if (cached && cached.accounts.length >= 3 && (age < CACHE_MS || (force && age < 5 * 60_000))) return cached;
  const accounts = await Promise.all([account("infinitimarkets", oauth1Caller()), account("CantonSignals", bearerCaller), account("infinitisignals", (await xOAuthStatus("infinitisignals").catch(() => ({ connected: false }))).connected ? bearerFor("infinitisignals") : oauth1Caller(), true)]);
  // Keep the previous good account if this read failed, so a credit/limit hiccup doesn't blank the page.
  const merged = accounts.map((a, i) => (a.error && cached?.accounts[i] && !cached.accounts[i]!.error && cached.accounts[i]!.handle.toLowerCase() === a.handle.toLowerCase() ? { ...cached.accounts[i]!, staleReason: a.error } : a));
  const bundle: XDataBundle = { generatedAt: new Date().toISOString(), accounts: merged };
  await db.from("feed_sync_state").upsert({ key: KEY, value: bundle, updated_at: bundle.generatedAt });
  return bundle;
}
