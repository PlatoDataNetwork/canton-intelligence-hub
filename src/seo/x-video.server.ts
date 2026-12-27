import { X_VIDEO_ID, X_VIDEO_CACHE_MS, X_VIDEO_SHAPE, publicXVideo, withoutXVideoVariants, type XVideoSnapshot, type XVideoId } from "./x-video-data";

// Allow-listed public posts only: never request or return organic/private/promoted metrics.
export async function fetchXVideo(token: string, fetcher: typeof fetch = fetch, id: XVideoId = X_VIDEO_ID) {
  const params = new URLSearchParams({ "tweet.fields": "public_metrics,author_id,created_at", expansions: "author_id,attachments.media_keys", "user.fields": "username,protected,name,profile_image_url,verified", "media.fields": "type,public_metrics,preview_image_url,duration_ms,width,height" });
  const r = await fetcher(`https://api.x.com/2/tweets/${id}?${params}`, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(12_000) });
  if (!r.ok) {
    const body = await r.text();
    console.error(`X video lookup failed [${r.status}]: ${body.slice(0, 500)}`);
    throw new Error(`X could not return this post (${r.status}).`);
  }
  return publicXVideo(await r.json(), id);
}

export async function readXVideo(id: XVideoId = X_VIDEO_ID): Promise<XVideoSnapshot> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as any;
  const key = `x_video_public_${id}`;
  const { data, error } = await db.from("feed_sync_state").select("value,updated_at").eq("key", key).maybeSingle();
  if (error) throw new Error("X results cache is unavailable.");
  const cached = data?.value ? withoutXVideoVariants(data.value as XVideoSnapshot) : undefined;
  // A snapshot saved before the post card fields existed is due once, whatever its age.
  if (cached && cached.shape === X_VIDEO_SHAPE && Date.now() - Date.parse(cached.attemptedAt) < X_VIDEO_CACHE_MS) return cached;
  const attemptedAt = new Date().toISOString();
  const pending: XVideoSnapshot = { ...cached, shape: X_VIDEO_SHAPE, fetchedAt: cached?.fetchedAt ?? null, metrics: cached?.metrics ?? {}, attemptedAt, error: "X results are refreshing. Try again shortly." };
  // Compare-and-set the observed row to share one paid read across visitors.
  const claim = data
    ? await db.from("feed_sync_state").update({ value: pending, updated_at: attemptedAt }).eq("key", key).eq("updated_at", data.updated_at).select("key")
    : await db.from("feed_sync_state").upsert({ key, value: pending, updated_at: attemptedAt }, { onConflict: "key", ignoreDuplicates: true }).select("key");
  if (claim.error) throw new Error("X results cache could not be updated.");
  if (!claim.data?.length) return pending;
  let result: XVideoSnapshot;
  try {
    const { xBearer } = await import("@/research/x-oauth2.server");
    const post = await fetchXVideo(await xBearer("CantonSignals"), fetch, id);
    // X omitting the video once must not erase the last good preview.
    result = { ...post, ...(!post.media && cached?.media ? { media: cached.media } : {}), shape: X_VIDEO_SHAPE, attemptedAt, fetchedAt: new Date().toISOString() };
  } catch (e) {
    console.error("X video results unavailable", e instanceof Error ? e.message : "Unknown failure");
    result = { ...pending, error: "X results are currently unavailable. Check the CantonSignals X authorization, API access or credit balance." };
  }
  const saved = await db.from("feed_sync_state").update({ value: result, updated_at: new Date().toISOString() }).eq("key", key).eq("updated_at", attemptedAt);
  if (saved.error) throw new Error("X results could not be saved.");
  return result;
}