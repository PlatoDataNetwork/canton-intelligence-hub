/* eslint-disable @typescript-eslint/no-explicit-any */
import type { BotricBundle } from "./botric.functions";
import { AiPlatformName } from "./AiPlatformIcon";
import { fmt, PAL, useGeoLive } from "./geo-live";

/** Headline GEO figures and per-engine visibility, shown at the top of Overview. */
export function GeoSummary({ d }: { d: BotricBundle }) {
  const { robots, crawlers, allowed, named, files, urls, done, passed, ready } = useGeoLive();
  const v = d.visibility ?? {};

  return <div className="seo-grid net geo">
    <div className="seo-grid g5">
      {([
        ["Technical readiness", done.length ? `${ready}%` : "—", `${passed} of ${done.length} live checks pass`, "c1"],
        ["GEO score", v.geoScore ?? "—", "Saved Botric run · rescan after deployment", "c4"],
        ["AI mention rate", v.mentionRate != null ? `${v.mentionRate}%` : "—", `${v.promptsTested ?? 0} prompts tested`, "c3"],
        ["Crawlers allowed", robots ? `${allowed}/${crawlers.length}` : "—", `${named} named in robots.txt`, "c6"],
        ["Addresses in sitemaps", files.length ? fmt(urls) : "—", files.every((f) => f.ok) ? `${files.length} sitemap files` : `partial: ${files.filter((f) => !f.ok).length} files failed`, "c5"],
      ] as const).map(([l, val, s, c]) => <section key={l} className={`seo-card kpi net-kpi ${c}`}><div className="l">{l}</div><div className="v">{val}</div><div className="s">{s}</div></section>)}
    </div>

    <section className="seo-card">
      <h3>Visibility by AI engine<small>latest Analytics run · share of tested answers that name Canton Signals</small></h3>
      <div className="geo-engines">{(v.engines ?? []).length ? (v.engines as any[]).map((e, i) => {
        const rate = e.total ? (e.mentioned / e.total) * 100 : 0;
        return <div key={e.engine} className={`geo-eng ${PAL[i % PAL.length]}`}>
          <div className="h"><AiPlatformName engine={e.engine} /><span>{e.mentioned}/{e.total} answers</span></div>
          <div className="geo-meter"><i style={{ width: `${rate}%` }} /></div>
          <div className="f">
            <div><span>Mention rate</span><b>{rate.toFixed(0)}%</b></div>
            <div><span>GEO score</span><b>{e.geoScore ?? "—"}</b></div>
          </div>
        </div>;
      }) : <p className="seo-mut">No per-engine results in the saved Analytics run yet.</p>}</div>
    </section>
  </div>;
}
