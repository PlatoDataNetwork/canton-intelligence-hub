import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { ExternalLink, RefreshCw } from "lucide-react";
import { X_VIDEO_IDS, type XVideoId, X_VIDEO_CACHE_MS, X_VIDEO_METRICS, type XVideoSnapshot } from "./x-video-data";

type XWidgets = { widgets: { createTweet: (id: string, target: HTMLElement, options: Record<string, unknown>) => Promise<HTMLElement | undefined> } };
let widgetLoader: Promise<XWidgets> | undefined;
function widgets(): Promise<XWidgets> {
  const w = window as unknown as { twttr?: XWidgets };
  if (w.twttr?.widgets?.createTweet) return Promise.resolve(w.twttr);
  return widgetLoader ??= new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[src="https://platform.x.com/widgets.js"]');
    const script = existing ?? document.createElement("script");
    const timer = window.setTimeout(() => { widgetLoader = undefined; reject(new Error("X embed unavailable")); }, 10_000);
    const ready = () => { window.clearTimeout(timer); if (w.twttr?.widgets?.createTweet) resolve(w.twttr); else { widgetLoader = undefined; reject(new Error("X embed unavailable")); } };
    script.addEventListener("load", ready, { once: true });
    script.addEventListener("error", () => { window.clearTimeout(timer); widgetLoader = undefined; reject(new Error("X embed unavailable")); }, { once: true });
    if (!existing) { script.src = "https://platform.x.com/widgets.js"; script.async = true; document.head.append(script); }
  });
}

export function XVideoResults() {
  return <div className="seo-grid">{X_VIDEO_IDS.map((id) => <XVideoPost key={id} id={id} />)}</div>;
}

function XVideoPost({ id }: { id: XVideoId }) {
  const url = `https://x.com/cantonsignals/status/${id}`;
  const host = useRef<HTMLDivElement>(null);
  const [embedError, setEmbedError] = useState(false);
  const [embedLoaded, setEmbedLoaded] = useState(false);
  const q = useQuery({ queryKey: ["x-video-results", id], queryFn: async (): Promise<XVideoSnapshot> => {
    const r = await fetch(`/api/public/x-video-results?id=${id}`, { signal: AbortSignal.timeout(20_000) });
    if (!r.ok) throw new Error("X results are unavailable on this host.");
    return r.json();
  }, staleTime: X_VIDEO_CACHE_MS, retry: false, refetchOnWindowFocus: true });
  useEffect(() => {
    let cancelled = false;
    const target = host.current;
    if (!target) return;
    void widgets().then((x) => cancelled ? undefined : x.widgets.createTweet(id, target, { conversation: "none", dnt: true, align: "center", theme: document.documentElement.classList.contains("dark") ? "dark" : "light" })).then((el) => { if (!cancelled) { setEmbedError(!el); setEmbedLoaded(Boolean(el)); } }).catch(() => { if (!cancelled) setEmbedError(true); });
    return () => { cancelled = true; target.replaceChildren(); };
  }, [id]);
  return <section className="seo-x-video seo-grid" aria-label={`X video post results ${id}`}>
    <div className="seo-section-heading"><div><h2>{id === X_VIDEO_IDS[0] ? "Latest X video" : "Featured X video"}</h2><p className="seo-mut">@CantonSignals · Public post results from X</p></div><div className="seo-traffic-controls"><Button asChild variant="outline"><a href={url} target="_blank" rel="noreferrer"><ExternalLink />Open post on X</a></Button><Button variant="outline" disabled={q.isFetching} onClick={() => void q.refetch()}><RefreshCw className={q.isFetching ? "animate-spin" : ""} />Refresh X results</Button></div></div>
    <div className="seo-grid g2"><div className="seo-x-embed"><div ref={host} />{!embedLoaded && <p className="seo-mut" role="status">{embedError ? "X could not load the video here. Use Open post on X to watch it." : "Loading the original X post and video…"}</p>}</div><div className="seo-grid seo-x-summary">
      {q.isLoading && <p role="status" className="seo-mut">Loading X results…</p>}
      {(q.error || q.data?.error) && <p role="alert" className="seo-mut">{q.data?.error ?? "X results are unavailable on this host. Try Refresh X results."}{q.data?.fetchedAt ? " Last successful counts are retained below." : " No counts are being estimated."}</p>}
      <div className="seo-x-metrics">{X_VIDEO_METRICS.map((m) => <section className="seo-card kpi" key={m.key}><div className="l">{m.label}</div><div className="v">{q.data?.metrics[m.key]?.toLocaleString("en-US") ?? "—"}</div></section>)}</div>
      <p className="seo-mut">{q.data?.fetchedAt ? `Last successful X read: ${new Date(q.data.fetchedAt).toLocaleString("en-US", { timeZone: "UTC" })} UTC.` : "No successful X read yet."} Counts are cached for five minutes; refresh retrieves the latest available snapshot. A dash means X did not provide that metric.</p>
      <p className="seo-mut">Lifetime public post counts, not a paid-boost breakdown. Spend, paid impressions, video completion and watch time are not included. These figures are separate from website activity below.</p>
    </div></div>
  </section>;
}