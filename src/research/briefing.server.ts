/* Runs every 15 minutes: turns the newest Registry/Canton signals into one Canton Signals Briefing
   (3-4 headlines) stored like a Muse briefing so every feed view, page and attribution box shows it. */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { feedSlug } from "@/lib/feed-slug";
import { hashId } from "./feed-sync.server";
import { BRIEF_MIN, buildBriefing, parseBullets, pickCandidates, sourceNameOf, type BriefCandidate } from "./briefing";

type State = { lockUntil?: number; used?: string[]; pausedReason?: string | undefined; pausedAt?: string; lastRun?: string; lastResult?: unknown };

const INSTRUCTIONS =
  "You are a journalist at Canton Signals writing a short briefing about the Canton Network ecosystem. " +
  "For each numbered source item write one bullet in your own words: a factual headline (max 12 words) and a one- or two-sentence summary " +
  "that faithfully rewrites the original article, does not embellish or take any liberties with the truth, keeps every name, figure and date accurate and adds nothing not in the item, written as a genuine news report in direct, factual voice with no 'according to' phrasing or in-line attribution of any kind (sources are credited separately below the article) and never naming 'Crypto Compass' or any other outlet. " +
  "Skip an item only if it has no real news. Output one line per bullet, exactly: headline ||| summary ||| item number. No other text.";

const statusOf = (e: unknown) => { const x = e as { statusCode?: number; status?: number; cause?: { statusCode?: number } }; return x?.statusCode ?? x?.status ?? x?.cause?.statusCode; };

export async function runBriefing(request: Request, opts: { resume?: boolean } = {}) {
  const db = supabaseAdmin;
  const now = new Date();
  const { data: st } = await db.from("feed_sync_state").select("value").eq("key", "briefing").maybeSingle();
  const state = (st?.value ?? {}) as State;
  if (state.pausedReason && !opts.resume) return { skipped: "paused", reason: state.pausedReason };
  if (state.lockUntil && state.lockUntil > now.getTime()) return { skipped: "locked" };
  const save = (v: State) => db.from("feed_sync_state").upsert({ key: "briefing", value: v as never, updated_at: new Date().toISOString() });
  await save({ ...state, pausedReason: undefined, lockUntil: now.getTime() + 4 * 60_000 });

  const used = new Set(state.used ?? []);
  const finish = async (result: Record<string, unknown>, extra: Partial<State> = {}) => {
    await save({ used: [...used].slice(-3000), lockUntil: 0, lastRun: now.toISOString(), lastResult: result, ...extra });
    return result;
  };

  const since = new Date(now.getTime() - 48 * 3600_000).toISOString();
  const { data, error } = await db.from("feed_items").select("id,url,title,description,host,source_type,project_ids,published_at,meta")
    .in("source_type", ["web", "news", "github"]).gte("published_at", since).order("published_at", { ascending: false }).limit(800);
  if (error) return finish({ error: error.message });
  const cands = pickCandidates((data ?? []) as BriefCandidate[], used);
  if (cands.length < BRIEF_MIN) return finish({ skipped: "not enough new signals", found: cands.length });

  const gw = (await import("@/lib/server/ai-gateway")).aiGateway();
  if (!gw) return finish({ error: "AI not configured" });
  const { createResponsesCall, RESEARCH_MODEL } = await import("./responses");
  const prompt = cands.map((c, i) => `${i + 1}. Source: ${sourceNameOf(c)}\nTitle: ${c.title}\nDetails: ${(c.description || "").slice(0, 900)}\nURL: ${c.url}`).join("\n\n");
  let text: string;
  try {
    const { result } = createResponsesCall(request, { ...gw, model: RESEARCH_MODEL }, [{ role: "user", content: prompt }], INSTRUCTIONS);
    text = await result.text;
  } catch (e) {
    const code = statusOf(e);
    if (code === 402 || code === 403) return finish({ paused: code }, { pausedReason: `AI gateway ${code}: ${(e as Error).message}`, pausedAt: now.toISOString() });
    return finish({ error: String((e as Error)?.message ?? e).slice(0, 300) });
  }
  const brief = buildBriefing(parseBullets(text, cands.length), cands, now);
  cands.forEach((c) => used.add(c.id)); // never reconsider these, even if the model skipped some
  if (!brief) return finish({ skipped: "too few valid headlines" });

  const slug = feedSlug(brief.title);
  const url = `https://canton.w3ai.io/feed/${slug}`;
  const description = brief.markdown.replace(/\*\*/g, "").replace(/\s+/g, " ").slice(0, 400);
  const published = now.toISOString();
  const item = { id: hashId("brief:" + url), url, title: brief.title, description, host: "canton.w3ai.io", source_type: "muse", project_ids: brief.projects, published_at: published,
    meta: { muse: true, kind: "briefing", generator: "canton-signals", slug, tags: ["Canton Network"], image: null, source_name: brief.sourceName, source_url: brief.sourceUrl, source_links: brief.links } };
  const article = { url, status: "ok", error: null, attempts: 1, article: { title: brief.title, description, language: "en", sourceUrl: brief.sourceUrl, publisher: brief.sourceName, statusCode: 200, publishedTime: published, modifiedTime: published, author: "Canton Signals", markdown: brief.markdown, truncated: false, rewritten: true, muse: true } };
  const a = await db.from("feed_items").upsert(item as never, { onConflict: "id" });
  if (a.error) return finish({ error: a.error.message });
  const b = await db.from("feed_articles").upsert(article as never, { onConflict: "url" });
  if (b.error) return finish({ error: b.error.message });
  return finish({ published: url, headlines: brief.links.length });
}
