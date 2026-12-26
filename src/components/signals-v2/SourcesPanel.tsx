import { useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import SOURCES from "@/data/infiniti-sources.json";
import type { V2Search } from "./SignalsV2";

type Src = { name: string; url: string; host: string; kind: "web" | "github" };
const ALL = SOURCES as Src[];
const PER = 100;

/** Every company and publisher the Infiniti feed watches, searchable by name, website or host. */
export function SourcesPanel({ search, base }: { search: V2Search; base: "/signals-v2" }) {
  const navigate = useNavigate({ from: "/signals-v2/" });
  const [q, setQ] = useState(search.sq ?? "");
  const [page, setPage] = useState(1);
  useEffect(() => setQ(search.sq ?? ""), [search.sq]);
  const set = (patch: Partial<V2Search>) => navigate({ to: base, replace: true, search: (s: V2Search) => ({ ...s, tab: "sources", ...patch }) as never });
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return ALL.filter((s) => (!search.sk || s.kind === search.sk) && (!t || `${s.name} ${s.url}`.toLowerCase().includes(t)));
  }, [q, search.sk]);
  useEffect(() => setPage(1), [q, search.sk]);
  const pages = Math.ceil(rows.length / PER);
  const web = ALL.filter((s) => s.kind === "web").length;
  return (
    <>
      <div className="v2-box v2-bar">
        <input type="search" value={q} onChange={(e) => { setQ(e.target.value); set({ sq: e.target.value.trim() || undefined }); }} placeholder="Search sources, companies, websites" aria-label="Search sources" />
        <select value={search.sk ?? ""} onChange={(e) => set({ sk: (e.target.value || undefined) as V2Search["sk"] })} aria-label="Filter by type"><option value="">All types</option><option value="web">Websites</option><option value="github">GitHub organisations</option></select>
        <button className="v2-btn" onClick={() => { setQ(""); set({ sq: undefined, sk: undefined }); }}>Reset</button>
        <span className="v2-count">{q || search.sk ? `${rows.length.toLocaleString()} matching sources` : `${ALL.length.toLocaleString()} sources`}</span>
      </div>
      <section className="v2-box">
        <h2>Infiniti feed sources</h2>
        <p className="v2-sub">{web.toLocaleString()} websites and {(ALL.length - web).toLocaleString()} GitHub organisations. Briefings are written only from the websites, each one attributed to its original page.</p>
        <div className="v2-scroll"><table>
          <thead><tr><th>Source</th><th>Website</th><th>Type</th><th className="n">Signals</th></tr></thead>
          <tbody>{rows.slice((page - 1) * PER, page * PER).map((s) => (
            <tr key={s.url}><td>{s.name}</td><td><a href={s.url} target="_blank" rel="noopener noreferrer">{s.kind === "github" ? s.url.replace("https://", "") : s.host}</a></td>
              <td><span className={"v2-dot" + (s.kind === "github" ? " gh" : "")} />{s.kind === "github" ? "GitHub" : "Website"}</td>
              <td className="n"><a href={`${base}?q=${encodeURIComponent(s.name)}`}>Search</a></td></tr>
          ))}</tbody>
        </table></div>
        {!rows.length && <p className="v2-empty">No sources match “{q}”.</p>}
      </section>
      {pages > 1 && <nav className="v2-pages">{Array.from({ length: pages }, (_, i) => i + 1).map((n) => <button key={n} className={n === page ? "on" : ""} onClick={() => setPage(n)}>{n}</button>)}</nav>}
    </>
  );
}
