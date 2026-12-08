/* Social publisher: every 15 minutes posts up to 4 new article signals ("Canton Signals") to each
   connected channel, and at the top of each hour a "Canton Briefings" post of 6 headlines from the past
   hour. Bounded, single-flight, deduplicated per channel in social_posts; a channel that rejects its
   credentials is paused until it is reconnected. No AI is used: copy comes from the published feed. */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { briefingRows, briefingSlotKey, isXChannel, formatBriefingPost, formatSignalPost, pickSignals, rowsForChannel, type Channel, type FeedRow } from "@/lib/social-briefing";
import { socialBriefingImage } from "@/lib/social-media";
import { createXPublisher } from "./social-x.server";
import { xBearer } from "./x-oauth2.server";

const db = supabaseAdmin as any;
const GATEWAY = "https://connector-gateway.lovable.dev";
// Stable project address: survives project renames (the old named host 404ed artwork from Dec 7, 2026).
const MEDIA_HOST = "https://project--0010867a-6723-40dc-979c-6835a3042bf7.lovable.app";
type State = { lockUntil?: number; paused?: Partial<Record<Channel, string>>; seq?: number; lastRun?: string; lastResult?: unknown };

type Sender = (text: string, imageUrl: string) => Promise<string>;
async function gw(path: string, key: string, body: unknown, extra: Record<string, string> = {}) {
  const r = await fetch(`${GATEWAY}/${path}`, { method: "POST", headers: { Authorization: `Bearer ${process.env["LOVABLE_API_KEY"]}`, "X-Connection-Api-Key": key, "Content-Type": "application/json", ...extra }, body: JSON.stringify(body), signal: AbortSignal.timeout(15_000) });
  const text = await r.text();
  if (!r.ok) throw Object.assign(new Error(`[${r.status}] ${text.slice(0, 300)}`), { status: r.status });
  return { text, headers: r.headers };
}

/** Telegram/LinkedIn use connectors; X uses the explicitly supplied publishing credentials. */
function senders(): Partial<Record<Channel, Sender>> {
  const out: Partial<Record<Channel, Sender>> = {};
  const consumerKey = process.env["X_CONSUMER_KEY"];
  const consumerSecret = process.env["X_CONSUMER_SECRET"];
  const accessToken = process.env["X_ACCESS_TOKEN"];
  const accessSecret = process.env["X_ACCESS_TOKEN_SECRET"];
  const tg = process.env["TELEGRAM_API_KEY"];
  if (tg) out.telegram = async (text, photo) => {
    const chat_id = process.env["SOCIAL_TELEGRAM_CHAT"] || "@infinitimarkets";
    const res = text.length <= 1024
      ? await gw("telegram/sendPhoto", tg, { chat_id, photo, caption: text })
      : await gw("telegram/sendMessage", tg, { chat_id, text });
    const j = JSON.parse(res.text); if (!j.ok) throw new Error(j.description || "Telegram rejected the post");
    return String(j.result?.message_id ?? "");
  };
  const li = process.env["LINKEDIN_API_KEY"];
  if (li) out.linkedin = async (text) => {
    const me = await fetch(`${GATEWAY}/linkedin/v2/userinfo`, { headers: { Authorization: `Bearer ${process.env["LOVABLE_API_KEY"]}`, "X-Connection-Api-Key": li } });
    if (!me.ok) throw Object.assign(new Error(`[${me.status}] ${(await me.text()).slice(0, 200)}`), { status: me.status });
    const { sub } = (await me.json()) as { sub: string };
    const res = await gw("linkedin/v2/ugcPosts", li, { author: `urn:li:person:${sub}`, lifecycleState: "PUBLISHED", specificContent: { "com.linkedin.ugc.ShareContent": { shareCommentary: { text }, shareMediaCategory: "NONE" } }, visibility: { "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC" } }, { "X-Restli-Protocol-Version": "2.0.0" });
    return res.headers.get("x-restli-id") ?? "";
  };
  if (consumerKey && consumerSecret && accessToken && accessSecret) {
    out.x = createXPublisher({ consumerKey, consumerSecret, accessToken, accessSecret }).send;
  }
  // @CantonSignals: same schedule and copy as @infinitimarkets; may reuse the same X developer app keys.
  const cToken = process.env["CANTON_X_ACCESS_TOKEN"];
  const cSecret = process.env["CANTON_X_ACCESS_TOKEN_SECRET"];
  const cKey = process.env["CANTON_X_CONSUMER_KEY"] || consumerKey;
  const cKeySecret = process.env["CANTON_X_CONSUMER_SECRET"] || consumerSecret;
  if (process.env["CANTON_X_CLIENT_ID"]) {
    out.x_canton = createXPublisher({ bearer: () => xBearer("CantonSignals") }, fetch, "CantonSignals").send; // OAuth 2.0 (preferred)
  } else if (cKey && cKeySecret && cToken && cSecret) {
    out.x_canton = createXPublisher({ consumerKey: cKey, consumerSecret: cKeySecret, accessToken: cToken, accessSecret: cSecret }, fetch, "CantonSignals").send;
  }
  // @infinitisignals: briefings only, once its own access token pair is supplied.
  const iToken = process.env["INFINITISIGNALS_X_ACCESS_TOKEN"];
  const iSecret = process.env["INFINITISIGNALS_X_ACCESS_TOKEN_SECRET"];
  const iKey = process.env["INFINITISIGNALS_X_CONSUMER_KEY"] || consumerKey;
  const iKeySecret = process.env["INFINITISIGNALS_X_CONSUMER_SECRET"] || consumerSecret;
  if ((process.env["INFINITISIGNALS_X_CLIENT_ID"] || process.env["CANTON_X_CLIENT_ID"]) && !iToken) {
    out.x_infiniti = createXPublisher({ bearer: () => xBearer("infinitisignals") }, fetch, "infinitisignals").send; // OAuth 2.0 sign-in
  } else if (iKey && iKeySecret && iToken && iSecret) {
    out.x_infiniti = createXPublisher({ consumerKey: iKey, consumerSecret: iKeySecret, accessToken: iToken, accessSecret: iSecret }, fetch, "infinitisignals").send;
  }
  return out;
}

export async function runSocial(now = new Date(), onlyChannel?: Channel) {
  const { data: st } = await db.from("feed_sync_state").select("value").eq("key", "social").maybeSingle();
  const state = (st?.value ?? {}) as State;
  if (state.lockUntil && state.lockUntil > now.getTime()) return { skipped: "locked" };
  const save = (v: State) => db.from("feed_sync_state").upsert({ key: "social", value: v, updated_at: new Date().toISOString() });
  await save({ ...state, lockUntil: now.getTime() + 4 * 60_000 });

  const channels = Object.entries(senders()).filter(([c]) => (!onlyChannel || c === onlyChannel) && !state.paused?.[c as Channel]) as [Channel, Sender][];
  if (!channels.length) { await save({ ...state, lockUntil: 0, lastRun: now.toISOString(), lastResult: "no connected channels" }); return { skipped: "no connected channels", paused: state.paused ?? {} }; }

  const since = new Date(now.getTime() - 6 * 3600_000).toISOString();
  const { data: rows } = await db.from("feed_items").select("url,title,description,source_type,published_at").neq("source_type", "github").gte("published_at", since).order("published_at", { ascending: false }).limit(200);
  const feed = (rows ?? []) as FeedRow[];
  const paused = { ...(state.paused ?? {}) };
  let seq = state.seq ?? 0;
  const result: Record<string, { sent: number; failed: number }> = {};

  // Briefing slots at :00 and :30 (Eastern and UTC half-hours align). The slot key plus the unique
  // channel+kind+key claim gives each account exactly one briefing per slot, even on retries/overlaps.
  const slotKey = briefingSlotKey(now);
  
  for (const [channel, send] of channels) {
    const rows = rowsForChannel(feed, channel);
    // Never repeat a story this account already carried in an earlier briefing.
    const { data: prior } = await db.from("social_posts").select("item_urls").eq("channel", channel).eq("kind", "briefing").eq("status", "sent").gte("created_at", new Date(now.getTime() - 12 * 3600_000).toISOString());
    const used = new Set<string>((prior ?? []).flatMap((p: { item_urls: string[] | null }) => p.item_urls ?? []));
    const brief = briefingRows(rows, now, used);
    const tally = (result[channel] = { sent: 0, failed: 0 });
    const { data: done } = await db.from("social_posts").select("dedupe_key").eq("channel", channel).eq("kind", "signal").gte("created_at", new Date(now.getTime() - 3 * 86400_000).toISOString());
    const posted = new Set<string>((done ?? []).map((d: { dedupe_key: string }) => d.dedupe_key));
    const jobs: { kind: "signal" | "briefing"; key: string; urls: string[]; text: string }[] = (channel === "x_infiniti" ? [] : pickSignals(rows, posted)).map((r) => ({ kind: "signal", key: r.url, urls: [r.url], text: formatSignalPost(r, now, channel) }));
    if (brief.length) jobs.push({ kind: "briefing", key: isXChannel(channel) ? slotKey : now.toISOString().slice(0, 13), urls: brief.map((r) => r.url), text: formatBriefingPost(brief, now, channel) });
    for (const job of jobs) {
      const image = socialBriefingImage(seq);
      // Claim first: the unique key makes a second run skip this post instead of duplicating it.
      const { data: claim } = await db.from("social_posts").insert({ channel, kind: job.kind, dedupe_key: job.key, item_urls: job.urls, body: job.text, image_id: image.id }).select("id").maybeSingle();
      if (!claim) continue;
      seq++;
      try {
        const id = await send(job.text, MEDIA_HOST + image.asset.url);
        await db.from("social_posts").update({ status: "sent", platform_post_id: id, posted_at: new Date().toISOString() }).eq("id", claim.id);
        tally.sent++;
        console.info("Social post sent", { channel, kind: job.kind, slot: job.key, postId: id });
      } catch (e) {
        const status = (e as { status?: number }).status;
        await db.from("social_posts").update({ status: "failed", error: String((e as Error).message).slice(0, 500) }).eq("id", claim.id);
        tally.failed++;
        console.error("Social post failed", { channel, kind: job.kind, slot: job.key, error: String((e as Error).message).slice(0, 300) });
        if ((status === 401 || status === 403) && !/not signed in/i.test(String((e as Error).message))) { paused[channel] = `Access denied (${status}) at ${now.toISOString()}`; break; }
        if (status === 429) break;
      }
    }
  }
  const out = { channels: result, paused };
  await save({ lockUntil: 0, paused, seq, lastRun: now.toISOString(), lastResult: out });
  return out;
}
