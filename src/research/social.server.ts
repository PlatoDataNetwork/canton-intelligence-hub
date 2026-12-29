/* Social publisher: each X account gets one "Canton Briefings" thread at :00, and @CantonSignals also at :30
   (no single "Canton Signals" posts on X), from a week-long queue of stories it never carried, else one older Canton story
   labelled "From the archive". Only stories whose page opens are posted, on every channel. Telegram/LinkedIn also get up to 4 single signals and an hourly briefing. Bounded, single-flight, deduplicated per channel in social_posts; a channel that rejects its
   credentials is paused until it is reconnected. No AI is used: copy comes from the published feed. */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { ARCHIVE_REST_MS, BRIEFING_HEADLINES, QUEUE_LOOKBACK_MS, SIGNALS_PER_RUN, SOCIAL_DEDUPE_WINDOW_MS, X_BRIEFING_HEADLINES, articleUrl, briefingSlotKeyFor, fitsX, formatBriefingPost, formatSignalPost, isXChannel, pickSignals, postsSignals, publishedWithin, rowsForChannel, storyKeys, usedStories, type Channel, type FeedRow } from "@/lib/social-briefing";
import { feedSlug } from "@/lib/feed-slug";
import { findFeedStory, readyFeedUrls } from "@/lib/server/feed-story.server";
import { GATE_CONFIG } from "@/site/story-gate-site";
import { xPostParts } from "@/lib/social-x";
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
  // @CantonSignals: the same copy as @infinitimarkets, at :00 and :30; may reuse the same X developer app keys.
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

const HOUR = 3600_000;
/** Telegram and LinkedIn single signals come from the last six hours. */
const SIGNAL_LOOKBACK_MS = 6 * HOUR;
const PAGE = 1000;
const ARCHIVE_PAGE = 200;
const ARCHIVE_PAGES = 15;
/** Link checks for one post, the time each may take, and the time all choosing in a run may take: sending needs the rest. */
const MAX_CHECKS = 12;
const CHECK_MS = 6_000;
const CHOOSE_MS = 12_000;

type Prior = { kind: string; dedupe_key: string; item_urls: string[] | null; body: string | null; status: string; created_at: string };
type Skipped = { title: string; link: string; reason: string };
type Job = { kind: "signal" | "briefing"; key: string; urls: string[]; text: string };
type Plan = { jobs: Job[]; source: "queue" | "past hour" | "archive" | "none"; waiting: number; stories: FeedRow[]; skipped: Skipped[] };
/** What one run shares between its channels, so a story is looked up once. */
type Run = { now: Date; feed: FeedRow[]; deadline: number; checks: Map<string, Promise<string | null>> };

/** Published stories (never GitHub, never the crypto desk) in a span of time, newest first. A failed read stops the run: it must not look like "nothing to post". */
async function readStories(from: Date | null, to: Date, start = 0, size = PAGE): Promise<{ read: number; rows: FeedRow[] }> {
  let q = db.from("feed_items").select("url,title,description,source_type,published_at").neq("source_type", "github")
    .is("meta->>desk", null) // general crypto news (desk "crypto") is never posted, nor does it take up any of these rows
    .lte("published_at", to.toISOString());
  if (from) q = q.gte("published_at", from.toISOString());
  const { data, error } = await q.order("published_at", { ascending: false }).order("id").range(start, start + size - 1);
  if (error) throw new Error(`Stories could not be read: ${error.message}`);
  const rows = (data ?? []) as FeedRow[];
  const ready = await readyFeedUrls(rows.map((r) => r.url));
  return { read: rows.length, rows: rows.filter((r) => ready.has(r.url)) };
}

/** Posts of one account, all of them or since a moment. A failed read throws, so an unknown history never leads to a repeat. */
async function readPrior(channel: Channel, statuses: string[], since?: Date): Promise<Prior[]> {
  const out: Prior[] = [];
  for (;;) {
    let q = db.from("social_posts").select("kind,dedupe_key,item_urls,body,status,created_at").eq("channel", channel).in("status", statuses);
    if (since) q = q.gte("created_at", since.toISOString());
    const { data, error } = await q.order("created_at", { ascending: false }).order("id").range(out.length, out.length + PAGE - 1);
    if (error) throw new Error(`Earlier posts could not be read: ${error.message}`);
    if (!data?.length) return out;
    out.push(...data);
  }
}

/** Why a story cannot be linked, or null when its public page opens: the page's own lookup must choose this very story, and the live address must answer 200. */
async function linkProblem(row: FeedRow): Promise<string | null> {
  const story = await findFeedStory(feedSlug(row.title));
  if (story.status !== "ok") return story.status === "missing" ? "no published article at this address" : "story lookup failed";
  if (story.item.url !== row.url) return "the address opens another story";
  const r = await fetch(articleUrl(row.title), { headers: { "User-Agent": "CantonSignals-LinkCheck/1.0" }, redirect: "follow", signal: AbortSignal.timeout(CHECK_MS) });
  await r.body?.cancel();
  return r.status === 200 ? null : `page answered ${r.status}`;
}

function checkLink(run: Run, row: FeedRow): Promise<string | null> {
  const known = run.checks.get(row.url);
  if (known) return known;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<string>((done) => { timer = setTimeout(() => done("page check timed out"), CHECK_MS); });
  const check = Promise.race([linkProblem(row).catch((e) => `page check failed: ${e instanceof Error ? e.message : e}`), late]).finally(() => clearTimeout(timer));
  run.checks.set(row.url, check);
  return check;
}

/** The newest `n` unposted stories whose pages open. One that fails is passed over, and does not block another copy of the same story. */
async function chooseOpen(run: Run, rows: FeedRow[], used: Set<string>, n: number, skipped: Skipped[]): Promise<FeedRow[]> {
  const chosen: FeedRow[] = [];
  let left = rows;
  for (let checks = 0; chosen.length < n && checks < MAX_CHECKS && Date.now() < run.deadline;) {
    const next = pickSignals(left, new Set([...used, ...chosen.flatMap(storyKeys)]), n - chosen.length);
    if (!next.length) break;
    checks += next.length;
    const problems = await Promise.all(next.map((row) => checkLink(run, row)));
    next.forEach((row, i) => {
      const reason = problems[i];
      if (reason) skipped.push({ title: row.title, link: articleUrl(row.title), reason });
      else chosen.push(row);
    });
    left = left.filter((row) => !next.includes(row));
  }
  return chosen;
}

/** One older Canton story the account has not carried lately, newest first. */
async function chooseArchive(run: Run, channel: Channel, used: Set<string>, skipped: Skipped[]): Promise<FeedRow[]> {
  const before = new Date(run.now.getTime() - QUEUE_LOOKBACK_MS);
  for (let page = 0, start = 0; page < ARCHIVE_PAGES && Date.now() < run.deadline; page++) {
    const { read, rows } = await readStories(null, before, start, ARCHIVE_PAGE);
    if (!read) break;
    start += read;
    const canton = rowsForChannel(rows, channel).filter((r) => (GATE_CONFIG.network.test(r.title) || GATE_CONFIG.network.test(r.description ?? "")) && fitsX(r, run.now, channel, true));
    const chosen = await chooseOpen(run, canton, used, 1, skipped);
    if (chosen.length) return chosen;
  }
  return [];
}

/** What an account would post now. Reads only: nothing is claimed, saved or sent. */
async function planChannel(run: Run, channel: Channel): Promise<Plan> {
  const { now } = run, rows = rowsForChannel(run.feed, channel), skipped: Skipped[] = [];
  if (isXChannel(channel)) {
    // A failed thread may have been posted in part, so its stories count as carried too.
    const prior = await readPrior(channel, ["sent", "pending", "failed"]);
    const used = usedStories(prior);
    const queue = pickSignals(rows.filter((r) => fitsX(r, now, channel)), used, Infinity);
    let source: Plan["source"] = "queue";
    let stories = await chooseOpen(run, rows.filter((r) => fitsX(r, now, channel)), used, X_BRIEFING_HEADLINES, skipped);
    if (!stories.length) {
      const rest = now.getTime() - ARCHIVE_REST_MS;
      stories = await chooseArchive(run, channel, usedStories(prior.filter((p) => Date.parse(p.created_at) >= rest)), skipped);
      source = stories.length ? "archive" : "none";
    }
    const jobs: Job[] = stories.length ? [{ kind: "briefing", key: briefingSlotKeyFor(channel, now), urls: stories.map((r) => r.url), text: formatBriefingPost(stories, now, channel, source === "archive") }] : [];
    return { jobs, source, waiting: queue.length, stories, skipped };
  }
  // Never repeat a story this account carried in any format during the past 24 hours.
  const used = usedStories(await readPrior(channel, ["sent", "pending"], new Date(now.getTime() - SOCIAL_DEDUPE_WINDOW_MS)));
  const hour = publishedWithin(rows, now, HOUR);
  const brief = await chooseOpen(run, hour, used, BRIEFING_HEADLINES, skipped);
  const signals = postsSignals(channel) ? await chooseOpen(run, publishedWithin(rows, now, SIGNAL_LOOKBACK_MS), new Set([...used, ...brief.flatMap(storyKeys)]), SIGNALS_PER_RUN, skipped) : [];
  // Briefing first: it is the post every account must get this slot.
  const jobs: Job[] = brief.length ? [{ kind: "briefing", key: now.toISOString().slice(0, 13), urls: brief.map((r) => r.url), text: formatBriefingPost(brief, now, channel) }] : [];
  for (const r of signals) jobs.push({ kind: "signal", key: r.url, urls: [r.url], text: formatSignalPost(r, now, channel) });
  return { jobs, source: brief.length ? "past hour" : "none", waiting: pickSignals(hour, used, Infinity).length, stories: [...brief, ...signals], skipped };
}

const startRun = async (now: Date): Promise<Run> => {
  const deadline = Date.now() + CHOOSE_MS;
  return { now, feed: (await readStories(new Date(now.getTime() - QUEUE_LOOKBACK_MS), now)).rows, deadline, checks: new Map() };
};

/** Dry run: what the next run would post on one account. Never sends, claims a slot, takes the lock or saves anything. */
export async function previewSocial(channel: Channel = "x_canton", now = new Date()) {
  const interval = channel === "x_canton" ? HOUR / 2 : HOUR;
  const at = new Date((Math.floor(now.getTime() / interval) + 1) * interval);
  const slot = isXChannel(channel) ? briefingSlotKeyFor(channel, at) : at.toISOString().slice(0, 13);
  const [{ data: st }, { data: claimed }, plan] = await Promise.all([
    db.from("feed_sync_state").select("value").eq("key", "social").maybeSingle(),
    db.from("social_posts").select("id").eq("channel", channel).eq("kind", "briefing").eq("dedupe_key", slot).maybeSingle(),
    startRun(at).then((run) => planChannel(run, channel)),
  ]);
  return {
    dryRun: true, channel, slot, slotAlreadyClaimed: !!claimed,
    connected: !!senders()[channel], paused: ((st?.value ?? {}) as State).paused?.[channel] ?? null,
    source: plan.source, waiting: plan.waiting,
    stories: plan.stories.map((r) => ({ title: r.title, link: articleUrl(r.title), source_url: r.url, published_at: r.published_at })),
    skipped: plan.skipped,
    posts: plan.jobs.flatMap((job) => (isXChannel(channel) ? xPostParts(job.text) : [job.text])),
  };
}

export async function runSocial(now = new Date(), onlyChannel?: Channel) {
  const { data: st } = await db.from("feed_sync_state").select("value").eq("key", "social").maybeSingle();
  const state = (st?.value ?? {}) as State;
  if (state.lockUntil && state.lockUntil > now.getTime()) return { skipped: "locked" };
  const save = (v: State) => db.from("feed_sync_state").upsert({ key: "social", value: v, updated_at: new Date().toISOString() });
  await save({ ...state, lockUntil: now.getTime() + 4 * 60_000 });

  const channels = Object.entries(senders()).filter(([c]) => (!onlyChannel || c === onlyChannel) && !state.paused?.[c as Channel]) as [Channel, Sender][];
  if (!channels.length) { await save({ ...state, lockUntil: 0, lastRun: now.toISOString(), lastResult: "no connected channels" }); return { skipped: "no connected channels", paused: state.paused ?? {} }; }

  let run: Run;
  try {
    run = await startRun(now);
  } catch (e) {
    await save({ ...state, lockUntil: 0, lastRun: now.toISOString(), lastResult: String((e as Error).message ?? e).slice(0, 300) });
    throw e;
  }
  const paused = { ...(state.paused ?? {}) };
  let seq = state.seq ?? 0;
  type Tally = { sent: number; failed: number; lastError: string | null; source?: Plan["source"]; waiting?: number; skipped?: Skipped[] };
  const result: Record<string, Tally> = {};

  // The slot key plus the unique channel+kind+key claim gives each account exactly one
  // briefing per slot, even on retries/overlaps.
  // Channels run side by side so one slow account cannot use up the run and starve the others.
  await Promise.all(channels.map(async ([channel, send]) => {
    const tally: Tally = (result[channel] = { sent: 0, failed: 0, lastError: null });
    let jobs: Job[] = [];
    try {
      const plan = await planChannel(run, channel);
      jobs = plan.jobs;
      Object.assign(tally, { source: plan.source, waiting: plan.waiting, skipped: plan.skipped });
    } catch (e) {
      tally.lastError = String((e as Error).message ?? e).slice(0, 500);
      console.error("Social post could not be chosen", { channel, error: tally.lastError });
    }
    for (const job of jobs) {
      const image = socialBriefingImage(seq++);
      // Claim first: the unique key makes a second run skip this post instead of duplicating it.
      const { data: claim } = await db.from("social_posts").insert({ channel, kind: job.kind, dedupe_key: job.key, item_urls: job.urls, body: job.text, image_id: image.id }).select("id").maybeSingle();
      if (!claim) continue;
      try {
        const id = await send(job.text, MEDIA_HOST + image.asset.url);
        await db.from("social_posts").update({ status: "sent", platform_post_id: id, posted_at: new Date().toISOString() }).eq("id", claim.id);
        tally.sent++;
        console.info("Social post sent", { channel, kind: job.kind, slot: job.key, postId: id });
      } catch (e) {
        const status = (e as { status?: number }).status;
        const message = String((e as Error).message).slice(0, 500);
        await db.from("social_posts").update({ status: "failed", error: message }).eq("id", claim.id);
        tally.failed++;
        tally.lastError = message;
        console.error("Social post failed", { channel, kind: job.kind, slot: job.key, error: message.slice(0, 300) });
        if ((status === 401 || status === 403) && !/not signed in/i.test(String((e as Error).message))) { paused[channel] = `Access denied (${status}) at ${now.toISOString()}`; break; }
        if (status === 429) break;
      }
    }
  }));
  const out = { channels: result, paused };
  await save({ lockUntil: 0, paused, seq, lastRun: now.toISOString(), lastResult: out });
  return out;
}
