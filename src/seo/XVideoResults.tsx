import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { BadgeCheck, ExternalLink, Play, RefreshCw } from "lucide-react";
import { X_VIDEO_IDS, type XVideoId, X_VIDEO_CACHE_MS, X_VIDEO_METRICS, type XVideoSnapshot, pickXVideoVariant, xDuration, xImageSized, xImageUrl, xPostParts, xVideoUrl } from "./x-video-data";

export function XVideoResults() {
  // Only one video plays at a time: starting one pauses the others.
  const [active, setActive] = useState<XVideoId | null>(null);
  return <div className="seo-grid">
    <link rel="preconnect" href="https://pbs.twimg.com" />
    {X_VIDEO_IDS.map((id, i) => <XVideoPost key={id} id={id} first={i === 0} active={active === id} onPlay={() => setActive(id)} />)}
  </div>;
}

const postDate = (iso: string) => `${new Date(iso).toLocaleString("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })} EST`;

function PostSkeleton() {
  return <div className="xv-card" role="status" aria-busy="true"><span className="sr-only">Loading post…</span>
    <div className="xv-head"><div className="xv-author"><span className="xv-avatar xv-skel animate-pulse" /><span><span className="xv-skel xv-skel-line animate-pulse block w-32" /><span className="xv-skel xv-skel-line animate-pulse block w-20 mt-2" /></span></div></div>
    <div className="grid gap-2"><span className="xv-skel xv-skel-line animate-pulse block w-full" /><span className="xv-skel xv-skel-line animate-pulse block w-4/5" /></div>
    <div className="xv-media animate-pulse" />
  </div>;
}

function PostCard({ url, data, first, active, onPlay }: { url: string; data: XVideoSnapshot | undefined; first: boolean; active: boolean; onPlay: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  // The file is chosen once at Play, so a later refresh never restarts playback.
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => { if (src) void video.current?.play().catch(() => undefined); }, [src]);
  useEffect(() => { if (!active) video.current?.pause(); }, [active]);
  const author = data?.author, media = data?.media;
  const preview = xImageUrl(media?.previewUrl), avatar = xImageUrl(author?.avatar);
  const ratio = media?.width && media.height ? media.width / media.height : undefined;
  const openOnX = <a href={url} target="_blank" rel="noreferrer">Open post on X</a>;
  const play = () => {
    const file = xVideoUrl(pickXVideoVariant(media?.variants ?? [], window.matchMedia("(max-width: 640px)").matches ? 720 : 1280));
    if (file) { setSrc(file); onPlay(); } else setFailed(true);
  };
  return <article className="xv-card">
    {author && <div className="xv-head">
      <a className="xv-author" href={`https://x.com/${author.username}`} target="_blank" rel="noreferrer">
        {avatar ? <img src={avatar.replace("_normal.", "_bigger.")} alt="" width={40} height={40} loading={first ? "eager" : "lazy"} decoding="async" /> : <span className="xv-avatar" />}
        <span><strong>{author.name}{author.verified && <BadgeCheck aria-label="Verified account" />}</strong><small>@{author.username}</small></span>
      </a>
      {data?.createdAt && <a className="xv-date" href={url} target="_blank" rel="noreferrer"><time dateTime={data.createdAt}>{postDate(data.createdAt)}</time></a>}
    </div>}
    {data?.text && <p className="xv-text">{xPostParts(data.text, Boolean(media)).map((part, i) => part.href ? <a key={i} href={part.href} target="_blank" rel="noreferrer nofollow">{part.text}</a> : part.text)}</p>}
    {preview && media ? <div className="xv-media" style={ratio ? { ["--xv-ratio" as string]: String(ratio) } : undefined}>
      {failed ? <div className="xv-note" role="alert"><span>This video could not be played here.</span>{openOnX}</div>
        : src ? <video ref={video} src={src} poster={xImageSized(preview, "medium")} controls playsInline preload="none" onPlay={onPlay} onError={() => setFailed(true)} />
        : <><img src={xImageSized(preview, "small")} srcSet={`${xImageSized(preview, "small")} 680w, ${xImageSized(preview, "medium")} 1200w`} sizes="(max-width: 900px) 100vw, 640px" alt="Video preview" width={media.width ?? 1280} height={media.height ?? 720} loading={first ? "eager" : "lazy"} fetchPriority={first ? "high" : "auto"} decoding="async" />
          <button type="button" className="xv-play" aria-label="Play video" onClick={play}><span><Play aria-hidden="true" /></span></button>
          {media.durationMs ? <span className="xv-duration">{xDuration(media.durationMs)}</span> : null}</>}
    </div> : <div className="xv-media xv-plain"><div className="xv-note"><span>{data?.fetchedAt ? "The video preview is not available yet." : "The post could not be loaded here."}</span>{openOnX}</div></div>}
  </article>;
}

function XVideoPost({ id, first, active, onPlay }: { id: XVideoId; first: boolean; active: boolean; onPlay: () => void }) {
  const url = `https://x.com/cantonsignals/status/${id}`;
  const q = useQuery({ queryKey: ["x-video-results", id], queryFn: async (): Promise<XVideoSnapshot> => {
    const r = await fetch(`/api/public/x-video-results?id=${id}`, { signal: AbortSignal.timeout(20_000) });
    if (!r.ok) throw new Error("X results are unavailable on this host.");
    return r.json();
  }, staleTime: X_VIDEO_CACHE_MS, retry: false, refetchOnWindowFocus: true });
  return <section className="seo-x-video seo-grid" aria-label={`X video post results ${id}`}>
    <div className="seo-section-heading"><div><h2>{id === X_VIDEO_IDS[0] ? "Latest X video" : "Featured X video"}</h2><p className="seo-mut">@CantonSignals · Public post results from X</p></div><div className="seo-traffic-controls"><Button asChild variant="outline"><a href={url} target="_blank" rel="noreferrer"><ExternalLink />Open post on X</a></Button><Button variant="outline" disabled={q.isFetching} onClick={() => void q.refetch()}><RefreshCw className={q.isFetching ? "animate-spin" : ""} />Refresh X results</Button></div></div>
    <div className="seo-grid g2">{q.isLoading ? <PostSkeleton /> : <PostCard url={url} data={q.data} first={first} active={active} onPlay={onPlay} />}<div className="seo-grid seo-x-summary">
      {(q.error || q.data?.error) && <p role="alert" className="seo-mut">{q.data?.error ?? "X results are unavailable on this host. Try Refresh X results."}{q.data?.fetchedAt ? " Last successful counts are retained below." : " No counts are being estimated."}</p>}
      <div className="seo-x-metrics">{X_VIDEO_METRICS.map((m) => <section className="seo-card kpi" key={m.key}><div className="l">{m.label}</div><div className="v">{q.data?.metrics[m.key]?.toLocaleString("en-US") ?? "—"}</div></section>)}</div>
      <p className="seo-mut">{q.data?.fetchedAt ? `Last successful X read: ${new Date(q.data.fetchedAt).toLocaleString("en-US", { timeZone: "UTC" })} UTC.` : "No successful X read yet."} Counts are cached for five minutes; refresh retrieves the latest available snapshot. A dash means X did not provide that metric.</p>
      <p className="seo-mut">Lifetime public post counts, not a paid-boost breakdown. Spend, paid impressions, video completion and watch time are not included. These figures are separate from website activity below.</p>
    </div></div>
  </section>;
}
