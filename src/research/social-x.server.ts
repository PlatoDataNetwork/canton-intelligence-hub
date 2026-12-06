import OAuth from "oauth-1.0a";
import { createHmac } from "node:crypto";
import { xPostParts } from "@/lib/social-x";

export type XCredentials = { consumerKey: string; consumerSecret: string; accessToken: string; accessSecret: string };
/** OAuth 2.0 user-context: returns a current access token (refreshing as needed). */
export type XBearer = { bearer: () => Promise<string> };
const API = "https://api.x.com";

/** Instantiated inside the cron handler; no credentials or pending requests survive a run. */
export function createXPublisher(auth: XCredentials | XBearer, request: typeof fetch = fetch, username = "infinitimarkets") {
  const credentials: XCredentials = "bearer" in auth ? { consumerKey: "-", consumerSecret: "-", accessToken: "-", accessSecret: "-" } : auth;
  const oauth = new OAuth({ consumer: { key: credentials.consumerKey, secret: credentials.consumerSecret }, signature_method: "HMAC-SHA1", hash_function: (base, key) => createHmac("sha1", key).update(base).digest("base64") });
  oauth.getNonce = () => crypto.randomUUID().replaceAll("-", "");
  const token = { key: credentials.accessToken, secret: credentials.accessSecret };
  let verified = false;

  async function call(path: string, method = "GET", body?: unknown) {
    const url = API + path;
    const signed: Record<string, string> = "bearer" in auth ? { Authorization: `Bearer ${await auth.bearer()}` } : { ...oauth.toHeader(oauth.authorize({ url, method }, token)) };
    const response = await request(url, {
      method, headers: { ...signed, ...(body ? { "Content-Type": "application/json" } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(15_000),
    });
    const raw = await response.text();
    if (!response.ok) {
      let safe = raw;
      for (const secret of Object.values(credentials)) if (secret.length > 1) safe = safe.replaceAll(secret, "[redacted]");
      throw Object.assign(new Error(`X [${response.status}] ${safe.slice(0, 1000)}`), { status: response.status });
    }
    return JSON.parse(raw) as { data?: { id?: string; username?: string; text?: string }; errors?: unknown[] };
  }

  async function verify() {
    const account = await call("/2/users/me");
    if (account.data?.username?.toLowerCase() !== username.toLowerCase()) throw Object.assign(new Error(`X credentials must belong to @${username}`), { status: 403 });
    verified = true;
    return account.data;
  }

  async function send(text: string, imageUrl: string) {
    if (!verified) await verify();
    const parts = xPostParts(text);
    if (!parts.length) throw new Error("No X post content");
    const image = await request(imageUrl, { signal: AbortSignal.timeout(15_000) });
    if (!image.ok) throw new Error(`X artwork unavailable [${image.status}]`);
    const bytes = await image.arrayBuffer();
    if (bytes.byteLength > 5 * 1024 * 1024) throw new Error("X artwork exceeds 5 MB");
    const media = await call("/2/media/upload", "POST", { media: Buffer.from(bytes).toString("base64"), media_category: "tweet_image" });
    if (!media.data?.id) throw new Error("X did not return an uploaded media ID");
    const ids: string[] = [];
    for (const part of parts) {
      const parent = ids.at(-1);
      const post = await call("/2/tweets", "POST", { text: part, ...(parent ? { reply: { in_reply_to_tweet_id: parent } } : { media: { media_ids: [media.data.id] } }) });
      if (!post.data?.id) throw new Error("X did not return a post ID");
      ids.push(post.data.id);
    }
    return ids.join(",");
  }
  return { verify, send, readPost: (id: string) => call(`/2/tweets/${encodeURIComponent(id)}?tweet.fields=attachments,entities,referenced_tweets`) };
}