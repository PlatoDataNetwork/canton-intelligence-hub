import { useQuery } from "@tanstack/react-query";
import { adminFetch } from "@/admin/admin-fetch";
import { engineOf } from "./crawler-match";

type Stats = {
  since: string | null; hits: number; pages: number;
  crawlers: { crawler: string; hits: number; pages: number; last_seen: string }[];
  days: { day: string; hits: number }[];
  paths: { path: string; hits: number; crawlers: number }[];
};

const PAL = ["c1", "c2", "c3", "c4", "c5", "c6"];
const fmt = (v: number) => v.toLocaleString("en-US");
const when = (iso: string) => new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

/** Real crawler page reads recorded by this site's server. Shows nothing invented: an empty record says so. */
export function CrawlerVisits() {
  const q = useQuery({
    queryKey: ["geo", "visits"],
    queryFn: async () => { const r = await adminFetch("/api/public/crawler-visits?days=30"); if (!r.ok) throw new Error(String(r.status)); return (await r.json()) as Stats; },
    staleTime: 60_000, retry: false,
  });
  const d = q.data;
  const crawlers = d?.crawlers ?? [];
  const daily = d?.days ?? [];
  const top = Math.max(1, ...crawlers.map((c) => c.hits));
  const peak = Math.max(1, ...daily.map((x) => x.hits));
  const sub = q.isLoading ? "reading…" : q.error ? "unavailable" : d?.since ? `recording since ${when(d.since)} · last 30 days` : "recording is on · nothing recorded yet";

  return <section className="seo-card">
    <h3>Crawler visits<small>{sub}</small></h3>
    {q.error ? <p className="seo-mut">The visit record could not be read right now.</p>
      : !q.isLoading && !crawlers.length ? <p className="seo-mut">No AI or search crawler has been recorded reading a page here yet. A visit appears within a minute of a catalogued crawler requesting a page from the server.</p>
      : <>
        <div className="seo-grid geo-three net-chain">
          <div><span>Page reads</span><b className="c4">{fmt(d?.hits ?? 0)}</b></div>
          <div><span>Crawlers seen</span><b className="c3">{fmt(crawlers.length)}</b></div>
          <div><span>Addresses read</span><b className="c1">{fmt(d?.pages ?? 0)}</b></div>
        </div>
        {daily.length > 1 && <div className="geo-days" aria-label="Page reads per day">{daily.map((x) => <i key={x.day} style={{ height: `${Math.max(6, (x.hits / peak) * 100)}%` }} title={`${x.day}: ${fmt(x.hits)}`} />)}</div>}
        <div className="seo-grid g2" style={{ marginTop: 14 }}>
          <div className="seo-scroll"><table className="seo-t geo-t"><thead><tr><th>Crawler</th><th>Engine</th><th className="r">Reads</th><th className="r">Addresses</th><th>Last seen</th></tr></thead><tbody>
            {crawlers.map((c, i) => <tr key={c.crawler}><td><code>{c.crawler}</code><div className="net-proj geo-vbar"><div className="bar"><i className={PAL[i % PAL.length]} style={{ width: `${(c.hits / top) * 100}%` }} /></div></div></td><td>{engineOf(c.crawler)}</td><td className="r">{fmt(c.hits)}</td><td className="r">{fmt(c.pages)}</td><td>{when(c.last_seen)}</td></tr>)}
          </tbody></table></div>
          <div className="seo-scroll"><table className="seo-t geo-t"><thead><tr><th>Most-read address</th><th className="r">Reads</th><th className="r">Crawlers</th></tr></thead><tbody>
            {(d?.paths ?? []).map((p) => <tr key={p.path}><td><a href={p.path} target="_blank" rel="noreferrer">{p.path}</a></td><td className="r">{fmt(p.hits)}</td><td className="r">{p.crawlers}</td></tr>)}
          </tbody></table></div>
        </div>
      </>}
    <p className="seo-mut" style={{ marginTop: 12 }}>Counted from the crawler's own User-Agent on requests that reach the server. Pages and files answered from the edge cache (including robots.txt and llms.txt) are not seen, so real crawling is at least this much.</p>
  </section>;
}
