/* Two blocks of the AI-visibility section, both data-gated:
   - GeoSources: where the answers come from (domains the engines cite, citation counts) and the path to
     the reachable score (potential, the main blocker, milestones). From the SNES and QUCY geo runs.
   - SiteAudit: the crawl-based site audit behind AI visibility (seo collection), rebuilt from the SNES
     Geo.tsx "Site readiness for AI" in COPR's classes: kpi tiles, a table, Bars and Cols. */
import { useDash } from "./context";
import { cap, fmt, short } from "./lib";
import { Bars, Cols, Empty, Favicon } from "./ui";

const C = (c: string) => ({ "--c": c }) as React.CSSProperties;
const LEVEL: Record<string, string> = { critical: "bad", high: "warn", medium: "", low: "" };

export function GeoSources() {
  const { data, txt } = useDash();
  const g = [...data.geo].sort((a, b) => a.date.localeCompare(b.date)).at(-1);
  const has =
    !!g && (!!g.domains?.length || g.citations != null || !!g.potential || !!g.milestones?.length);
  if (!g || !has)
    return (
      <div className="panel mt" data-module="geo-sources">
        <h3>Where the answers come from</h3>
        <Empty title={g ? "No citation data in this run" : "No AI-visibility run yet"}>
          Audit tools that report cited domains, citation counts and a reachable score fill this in.
        </Empty>
      </div>
    );
  return (
    <div className="grid2 fill mt" data-module="geo-sources">
      <div className="panel">
        <h3>Where the answers come from</h3>
        <p className="note">Sites the engines cite in their answers, most cited first.</p>
        <div className="tiles mt" style={{ gridTemplateColumns: "repeat(3,minmax(0,1fr))" }}>
          <div className="tile">
            <span className="v">{fmt(g.citations ?? null)}</span>
            <span className="d">Citations in all answers</span>
          </div>
          <div className="tile">
            <span className="v">{fmt(g.target_citations ?? null)}</span>
            <span className="d">Of the company's own site</span>
          </div>
          <div className="tile">
            <span className="v">
              {g.citations && g.target_citations != null
                ? ((100 * g.target_citations) / g.citations).toFixed(1) + "%"
                : "—"}
            </span>
            <span className="d">Citation share</span>
          </div>
        </div>
        {g.domains?.length ? (
          <div className="tablebox mt">
            <table aria-label="Cited domains">
              <thead>
                <tr>
                  <th>Domain</th>
                  <th className="num">Citations</th>
                  <th className="num">Share</th>
                </tr>
              </thead>
              <tbody>
                {g.domains.slice(0, 10).map(([k, v]) => (
                  <tr key={k}>
                    <td className="acct">
                      <Favicon domain={k} />
                      {k}
                    </td>
                    <td className="num">{fmt(v)}</td>
                    <td className="num">
                      {g.citations ? ((100 * v) / g.citations).toFixed(1) + "%" : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty>This run does not list cited domains.</Empty>
        )}
      </div>
      <div className="rail">
        <div className="kpi">
          <span className="eyebrow">Reachable score</span>
          <span className="v">
            {g.potential ? g.potential.score : "—"}
            <small> / 100</small>
          </span>
          <div className="prog">
            <b style={{ width: `${g.potential?.score ?? 0}%` }} />
          </div>
          <span className="s">
            {g.potential
              ? `+${g.potential.gain ?? g.potential.score - g.score} from ${g.score}${g.potential.timeframe ? " · " + g.potential.timeframe : ""}`
              : "Not estimated in this run"}
          </span>
        </div>
        {g.blocker ? <div className="warnbox">{g.blocker}</div> : null}
        {txt.visibility?.corrections?.length ? (
          <div className="panel">
            <h3>Where the audit report is wrong</h3>
            <p className="note">Checked by hand against the company's own pages and filings.</p>
            <ol className="notes mt">
              {txt.visibility.corrections.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ol>
          </div>
        ) : null}
        <div className="panel">
          <h3>Milestones</h3>
          {g.milestones?.length ? (
            <div className="agenda mt">
              {g.milestones.map((m) => (
                <div className="ev" key={m.phase} style={C("var(--k-geo)")}>
                  <div className="m">{m.phase}</div>
                  <div className="t">{m.target}</div>
                  <div className="d">{m.expected_outcome}</div>
                </div>
              ))}
            </div>
          ) : (
            <Empty>No milestones in this run.</Empty>
          )}
        </div>
      </div>
    </div>
  );
}

export function SiteAudit() {
  const { data, cfg } = useDash();
  const a = [...data.seo].sort((x, y) => x.date.localeCompare(y.date)).at(-1);
  const head = (
    <div className="sec-head" style={{ marginTop: 20, marginBottom: 10 }}>
      <div>
        <h3>Site readiness for AI</h3>
        <p className="note">
          {a
            ? `Site audit of ${cfg.company.site} · ${short(a.date)} · ${a.pages} pages. What crawlers find: access, the llms.txt files, and how well each page describes itself.`
            : "What AI crawlers find on the company site."}
        </p>
      </div>
    </div>
  );
  if (!a)
    return (
      <div data-module="seo" id="seo">
        {head}
        <Empty className="panel" title="No site audit yet">
          A crawl of the company site (page scores, AI-crawler access, llms.txt, fixes) fills this
          in.
        </Empty>
      </div>
    );
  const json = a.categories?.find((c) => c.id === "jsonld");
  const bots = a.ai_bots;
  const kpis: [string, string, string][] = [
    [
      "Page score",
      `${a.score}`,
      `Grade ${a.grade}${a.range ? ` · pages ${a.range.min}–${a.range.max}` : ""}`,
    ],
    [
      "AI crawlers",
      bots ? `${bots.checked - (bots.blocked ?? 0)} / ${bots.checked}` : "—",
      bots
        ? `can read the site${bots.partial ? ` · ${bots.partial} with paths excluded` : ""}`
        : "Not checked",
    ],
    [
      "llms.txt",
      a.llms_txt ? (a.llms_full_txt ? "Both" : "Yes") : a.llms_txt === false ? "None" : "—",
      "llms.txt and llms-full.txt",
    ],
    [
      "Structured data",
      json ? `${json.score}` : "—",
      json ? "Average JSON-LD score" : "Not scored",
    ],
    [
      "robots.txt",
      a.robots?.score != null ? `${a.robots.score}` : "—",
      a.robots?.sitemap ? "Sitemap declared" : "No sitemap declared",
    ],
    [
      "Security headers",
      a.security?.score != null ? `${a.security.score}` : "—",
      a.security?.missing?.length ? `Missing ${a.security.missing.join(", ")}` : "None missing",
    ],
  ];
  const prio = a.priorities || [];
  return (
    <div data-module="seo" id="seo">
      {head}
      <div className="kpis" style={{ marginTop: 0 }}>
        {kpis.map(([l, v, s]) => (
          <div className="kpi" key={l}>
            <span className="eyebrow">{l}</span>
            <span className="v">{v}</span>
            <span className="s">{s}</span>
          </div>
        ))}
      </div>
      <div className="grid2 fill mt">
        <div className="tablebox">
          <table aria-label="Site fixes">
            <thead>
              <tr>
                <th>Priority</th>
                <th>Fix</th>
                <th>Check</th>
                <th className="num">Pages</th>
              </tr>
            </thead>
            <tbody>
              {!prio.length ? (
                <tr>
                  <td colSpan={4}>
                    <Empty>The audit lists no fixes.</Empty>
                  </td>
                </tr>
              ) : (
                prio.map((p) => (
                  <tr key={p.level + p.issue}>
                    <td>
                      <span className={"tag " + (LEVEL[p.level.toLowerCase()] ?? "")}>
                        {p.level}
                      </span>
                    </td>
                    <td className="acct">{p.issue}</td>
                    <td className="note">{p.category}</td>
                    <td className="num">{fmt(p.pages ?? null)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="rail">
          <div className="panel">
            <h3>Page score by check</h3>
            <p className="note">Average across audited pages, 0–100.</p>
            <div className="chart mt">
              <Bars
                rows={(a.categories || []).map((c) => ({ k: c.label, v: c.score }))}
                emptyMsg="The audit has no per-check scores."
                color="var(--sky)"
              />
            </div>
          </div>
          <div className="panel">
            <h3>Fixes by level</h3>
            <div className="chart mt">
              <Cols
                rows={Object.entries(a.fixes || {}).map(([k, v]) => ({ k: cap(k), v }))}
                emptyMsg="No fix counts."
                color="var(--k-video)"
              />
            </div>
            <h3 style={{ marginTop: 16 }}>Pages by grade</h3>
            <div className="chart mt">
              <Cols
                rows={Object.entries(a.grades || {})
                  .sort((x, y) => x[0].localeCompare(y[0]))
                  .map(([k, v]) => ({ k, v }))}
                emptyMsg="No grade counts."
                color="var(--good)"
              />
            </div>
            {a.health?.errors ? (
              <p className="note mt">
                {`${a.health.errors} broken page${a.health.errors > 1 ? "s" : ""}: ${(a.health.error_pages || []).map((u) => u.replace(/^https:\/\/(www\.)?/, "")).join(", ")}.`}
              </p>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
