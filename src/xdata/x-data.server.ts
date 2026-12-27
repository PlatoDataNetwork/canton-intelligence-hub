/* Public X account reads for the Social Pulse directory sweep (readPublicAccount). The owned
   @CantonSignals record is x-history.server.ts; no other owned account is read anywhere. */
import { xBearer } from "@/research/x-oauth2.server";
import type { XAccountData, XPost } from "./x-data";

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

const bearerCaller: Caller = async (path) => read(API + path, { Authorization: `Bearer ${await xBearer("CantonSignals")}` });

const USER_FIELDS = "public_metrics,profile_image_url,description,created_at,verified";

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

