/* Campaign report (SNES, 1.4.0): what one campaign's release reached, from the reports the campaign itself
   produces: the wire service's distribution report, paid amplification, the finance portals carrying it,
   and every publisher that ran it. Data-gated per campaign: it shows when the selected campaign has a
   report or placements; otherwise it keeps its place and says why.
   Counts the placement rows allow (placements by type and country, combined outlet reach) are computed;
   the provider's own aggregates (views, CTR, industry mix) are shown with the source they came from.
   No link that needs a token is rendered, and no file outside the dashboard's own public/ is offered
   (Lovable's /__l5e/ asset store is not served on Vercel). Images load lazily: they are content, and
   they must not hold up the page. */
import { useMemo, useState } from "react";

import { useDash } from "./context";
import { fmt, pct, publicHref } from "./lib";
import { Bars, Cols, Empty, ExtLink, Favicon, Seg } from "./ui";

const size = (b?: number) =>
  b == null
    ? ""
    : b >= 1e6
      ? `${(b / 1e6).toFixed(1)} MB`
      : `${Math.max(1, Math.round(b / 1e3))} KB`;
const mixRows = (m?: [string, number][]) => (m || []).map(([k, v]) => ({ k, v }));

export function CampaignReport() {
  const { data, campaign } = useDash();
  const [ptype, setPtype] = useState("all");
  const [q, setQ] = useState("");
  const rep = data.reports.find(
    (r) => r.campaign === campaign || (!r.campaign && data.campaigns.length < 2),
  );
  const rows = useMemo(
    () =>
      data.placements
        .filter((p) => p.campaign === campaign || !p.campaign)
        .sort((a, b) => (b.reach ?? 0) - (a.reach ?? 0)),
    [data.placements, campaign],
  );
  const head = (
    <div className="sec-head">
      <div>
        <span className="eyebrow">Campaign report</span>
        <h2 id="rep-h">What the release reached</h2>
        <p>
          {rep
            ? [rep.title, rep.window].filter(Boolean).join(" · ")
            : "Distribution, paid amplification and every publisher that ran the release, from the campaign's own reports."}
        </p>
      </div>
    </div>
  );
  if (!rep && !rows.length)
    return (
      <section id="r-report" data-module="report" aria-labelledby="rep-h">
        {head}
        <Empty className="panel" title="No campaign report yet">
          The wire service's placement report and any paid-amplification report fill this in
          (reports and placements).
        </Empty>
      </section>
    );

  const W = rep?.wire,
    P = rep?.paid;
  const types = [...new Set(rows.map((p) => p.type))];
  const byType = types.map((t) => ({ k: t, v: rows.filter((p) => p.type === t).length }));
  const countries = Object.entries(
    rows.reduce<Record<string, number>>((a, p) => {
      if (p.country) a[p.country] = (a[p.country] || 0) + 1;
      return a;
    }, {}),
  )
    .map(([k, v]) => ({ k, v }))
    .sort((a, b) => b.v - a.v)
    .slice(0, 8);
  const reach = rows.reduce((a, p) => a + (p.reach ?? 0), 0);
  const wirePlaced =
    W?.placements &&
    (W.placements.full ?? 0) + (W.placements.headline ?? 0) + (W.placements.social ?? 0);
  const needle = q.trim().toLowerCase();
  const shown = rows.filter(
    (p) =>
      (ptype === "all" || p.type === ptype) &&
      (!needle || [p.name, p.site, p.country].some((x) => x?.toLowerCase().includes(needle))),
  );

  const kpis: [string, string, string][] = [
    rows.length
      ? [
          "Publishers",
          fmt(rows.length),
          byType.map((t) => `${fmt(t.v)} ${t.k.toLowerCase()}`).join(" · "),
        ]
      : null,
    wirePlaced
      ? [
          "Placements reported",
          fmt(wirePlaced),
          [
            W!.placements!.full != null && `${fmt(W!.placements!.full)} full text`,
            W!.placements!.headline != null && `${fmt(W!.placements!.headline)} headline`,
          ]
            .filter(Boolean)
            .join(" · ") ||
            (W!.service ?? "Wire service"),
        ]
      : null,
    reach
      ? ["Combined reach, listed publishers", fmt(reach), "Audience of the outlets, not readers"]
      : null,
    W?.reach?.full != null || W?.reach?.headline != null
      ? [
          "Reach, as reported",
          fmt((W.reach.full ?? 0) + (W.reach.headline ?? 0)),
          W.reach.visits != null
            ? `${fmt(W.reach.visits)} monthly visits to those outlets`
            : (W.service ?? "Wire service"),
        ]
      : null,
    W?.views?.total != null
      ? [
          "Release views",
          fmt(W.views.total),
          [
            W.views.unique != null && `${fmt(W.views.unique)} unique`,
            W.views.search != null && `${fmt(W.views.search)} from search`,
          ]
            .filter(Boolean)
            .join(" · ") || "Total",
        ]
      : null,
    W?.clicks != null
      ? [
          "Link clicks",
          fmt(W.clicks),
          W.ctr != null ? `${pct(W.ctr)} click-through` : "From the release",
        ]
      : null,
    P?.total != null ? ["Paid impressions", fmt(P.total), P.service ?? "Paid amplification"] : null,
  ].filter((x): x is [string, string, string] => !!x);

  return (
    <section id="r-report" data-module="report" aria-labelledby="rep-h">
      {head}
      {kpis.length ? (
        <div
          className="tiles"
          style={{ gridTemplateColumns: "repeat(auto-fit,minmax(160px,1fr))" }}
          data-report-kpis
        >
          {kpis.map(([l, v, s]) => (
            <div className="tile" key={l}>
              <span className="v">{v}</span>
              <span className="d">{l}</span>
              <span className="c">{s}</span>
            </div>
          ))}
        </div>
      ) : null}

      <div className="grid2 fill mt">
        {rows.length ? (
          <div className="tablebox">
            <div className="filters" style={{ padding: "10px 12px 0" }}>
              <Seg
                label="Placement type"
                value={ptype}
                onChange={setPtype}
                hidden={types.length < 2}
                options={["all", ...types].map((t) => ({ v: t, l: t === "all" ? "All" : t }))}
              />
              {rows.length > 12 ? (
                <input
                  type="search"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search publishers"
                  aria-label="Search publishers"
                  style={{
                    font: "400 13px/1.3 var(--f-body)",
                    color: "var(--ink)",
                    background: "var(--surface)",
                    border: "1px solid var(--line)",
                    borderRadius: 8,
                    padding: "7px 10px",
                    minWidth: 0,
                    flex: "1 1 160px",
                  }}
                />
              ) : null}
            </div>
            <table aria-label="Publishers that ran the release">
              <thead>
                <tr>
                  <th>{`Publisher (${fmt(shown.length)})`}</th>
                  <th>Type</th>
                  <th>Country</th>
                  <th className="num">Reach</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((p) => {
                  const u = publicHref(p.url);
                  return (
                    <tr key={p.id}>
                      <td>
                        <div className="acct">
                          {u ? <ExtLink href={u}>{p.name}</ExtLink> : p.name}
                        </div>
                        <div className="note">
                          <Favicon domain={p.site} />
                          {p.site + (p.n && p.n > 1 ? ` · ${p.n} pickups` : "")}
                        </div>
                      </td>
                      <td>
                        <span className={"tag" + (/full/i.test(p.type) ? " good" : "")}>
                          {p.type}
                        </span>
                      </td>
                      <td className="note">{p.country || "—"}</td>
                      <td className="num">{fmt(p.reach ?? null)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty className="panel" title="No placement list">
            The wire service's spreadsheet of publishers fills this table (placements).
          </Empty>
        )}
        <div className="rail">
          {countries.length ? (
            <div className="panel">
              <h3>Publishers by country</h3>
              <p className="note">Counted from the placement list.</p>
              <div className="chart mt">
                <Bars rows={countries} emptyMsg="No countries." color="var(--sky)" />
              </div>
            </div>
          ) : null}
          {W?.countries?.length ? (
            <div className="panel" data-report-readers>
              <h3>Readers by country</h3>
              <p className="note">{`As reported · ${W.source || rep?.source || "wire service report"}`}</p>
              <div className="chart mt">
                <Bars
                  rows={[...W.countries]
                    .sort((a, b) => b[1] - a[1])
                    .slice(0, 8)
                    .map(([k, v]) => ({ k, v }))}
                  emptyMsg="—"
                  color="var(--k-video)"
                />
              </div>
            </div>
          ) : null}
          {W?.byDay?.length ? (
            <div className="panel">
              <h3>Views by day</h3>
              <div className="chart mt">
                <Cols
                  rows={W.byDay.map(([k, v, v2]) => ({ k, v, ...(v2 != null ? { v2 } : {}) }))}
                  emptyMsg="No daily views."
                  color="var(--k-video)"
                  color2="var(--sky)"
                />
              </div>
              {W.byDay.some((d) => d.length > 2) ? (
                <p className="note mt" data-report-devices>
                  {`Desktop, with mobile stacked on top · ${fmt(W.byDay.reduce((a, d) => a + d[1], 0))} desktop, ${fmt(W.byDay.reduce((a, d) => a + (d[2] ?? 0), 0))} mobile`}
                </p>
              ) : null}
            </div>
          ) : null}
          {W?.industry?.length || W?.outletType?.length ? (
            <div className="panel">
              {W.industry?.length ? (
                <>
                  <h3>Outlet industry</h3>
                  <div className="chart mt">
                    <Bars rows={mixRows(W.industry)} emptyMsg="—" color="var(--k-geo)" />
                  </div>
                </>
              ) : null}
              {W.outletType?.length ? (
                <>
                  <h3 style={{ marginTop: W.industry?.length ? 16 : 0 }}>Outlet type</h3>
                  <div className="chart mt">
                    <Bars rows={mixRows(W.outletType)} emptyMsg="—" color="var(--good)" />
                  </div>
                </>
              ) : null}
              <p className="note mt">{`% of placements · ${W.source || rep?.source || "wire service report"}`}</p>
            </div>
          ) : null}
          {W?.links?.length ? (
            <div className="panel">
              <h3>Clicks by link</h3>
              <div className="chart mt">
                <Bars rows={mixRows(W.links)} emptyMsg="—" color="var(--sky)" />
              </div>
            </div>
          ) : null}
          {!countries.length &&
          !W?.countries?.length &&
          !W?.byDay?.length &&
          !W?.industry?.length &&
          !W?.links?.length ? (
            <Empty className="panel" title="No distribution breakdown">
              The wire report's views by day, outlet mix and link clicks fill this (reports.wire).
            </Empty>
          ) : null}
        </div>
      </div>

      {P || rep?.live?.length || rep?.docs?.length ? (
        <div className="grid2 fill mt">
          <div className="rail">
            {P ? (
              <div className="panel" data-report-paid>
                <span className="eyebrow">{`Paid${P.service ? " · " + P.service : ""}`}</span>
                <h3 className="mt">{`${fmt(P.total ?? null)} impressions`}</h3>
                {P.channels?.length ? (
                  <p className="note">{P.channels.map(([k, v]) => `${k} ${fmt(v)}`).join(" · ")}</p>
                ) : null}
                {P.sites?.length || P.shots?.length ? (
                  // One grid for per-site ads and campaign-level screenshots, so every tile is one size;
                  // auto-fill keeps a lone tile at its column width instead of stretching it.
                  <div
                    className="tiles mt"
                    style={{ gridTemplateColumns: "repeat(auto-fill,minmax(150px,1fr))" }}
                  >
                    {(P.sites || []).map((s) => {
                      const shot = publicHref(s.shot);
                      return (
                        <div className="tile" key={s.site}>
                          {shot ? (
                            <a
                              href={shot}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`Ad on ${s.name}`}
                            >
                              <img
                                src={shot}
                                alt={`The ad as it ran on ${s.name}`}
                                loading="lazy"
                                decoding="async"
                                style={{
                                  width: "100%",
                                  aspectRatio: "4 / 3",
                                  objectFit: "cover",
                                  borderRadius: 8,
                                  border: "1px solid var(--line)",
                                  display: "block",
                                }}
                              />
                            </a>
                          ) : null}
                          <span className="v">{fmt(s.views ?? null)}</span>
                          <span className="d">{s.name}</span>
                          <span className="c">
                            <Favicon domain={s.site} />
                            {s.site}
                          </span>
                        </div>
                      );
                    })}
                    {(P.shots || []).map((x) => {
                      const shot = publicHref(x.shot);
                      return shot ? (
                        <div className="tile" key={x.label} data-report-campaign-shots>
                          <a
                            href={shot}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={x.label}
                          >
                            <img
                              src={shot}
                              alt={x.label}
                              loading="lazy"
                              decoding="async"
                              style={{
                                width: "100%",
                                aspectRatio: "4 / 3",
                                objectFit: "cover",
                                borderRadius: 8,
                                border: "1px solid var(--line)",
                                display: "block",
                              }}
                            />
                          </a>
                          <span className="d">{x.label}</span>
                          <span className="c">Campaign screenshot</span>
                        </div>
                      ) : null;
                    })}
                  </div>
                ) : null}
                {P.keywords?.length ? (
                  <div className="filters mt">
                    {P.keywords.map((k) => (
                      <span className="plat" key={k}>
                        {k}
                      </span>
                    ))}
                  </div>
                ) : null}
                {P.targeting ? <p className="note mt">{P.targeting}</p> : null}
                <p className="note mt">{P.source || rep?.source}</p>
              </div>
            ) : (
              <Empty className="panel" title="No paid amplification">
                This campaign ran no paid display or social, or its report is not in yet
                (reports.paid).
              </Empty>
            )}
            {rep?.live?.length ? (
              <div className="panel" data-report-live>
                <h3>Finance portals carrying it</h3>
                <div className="tablebox mt">
                  <table aria-label="Finance portals carrying the release">
                    <tbody>
                      {rep.live.map((l) => {
                        const u = publicHref(l.url);
                        return (
                          <tr key={l.domain}>
                            <td className="acct">
                              <Favicon domain={l.domain} />
                              {u ? <ExtLink href={u}>{l.domain}</ExtLink> : l.domain}
                            </td>
                            <td className="num">{fmt(l.reach ?? null)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : null}
          </div>
          <div className="rail">
            {P?.sites && P.sites.length > 1 ? (
              <div className="panel" data-report-paid-sites>
                <h3>Paid impressions by site</h3>
                <p className="note">
                  {P.channels?.length
                    ? P.channels
                        .map(([k, v]) => `${k} ${pct(P.total ? v / P.total : null)}`)
                        .join(" · ")
                    : "Premium sites in the paid campaign."}
                </p>
                <div className="chart mt">
                  <Bars
                    rows={P.sites.map((x) => ({ k: x.name, v: x.views ?? 0 }))}
                    emptyMsg="No site figures."
                    color="var(--k-media)"
                  />
                </div>
              </div>
            ) : null}
            {W?.early ? (
              <div className="panel" data-report-early>
                <h3>Release night against the final report</h3>
                <p className="note">{W.early.label || "An earlier cut of the same report"}</p>
                <div className="tablebox mt">
                  <table aria-label="Release night against the final report">
                    <thead>
                      <tr>
                        <th />
                        <th className="num">Early</th>
                        <th className="num">Final</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(
                        [
                          ["Full-text placements", W.early.full, W.placements?.full],
                          ["Views", W.early.total, W.views?.total],
                          ["Unique views", W.early.unique, W.views?.unique],
                          ["Link clicks", W.early.clicks, W.clicks],
                        ] as [string, number | null | undefined, number | null | undefined][]
                      )
                        .filter(([, e]) => e != null)
                        .map(([l, e, f]) => (
                          <tr key={l}>
                            <td className="note">{l}</td>
                            <td className="num">{fmt(e ?? null)}</td>
                            <td className="num">{fmt(f ?? null)}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : null}
            {rep?.docs?.length ? (
              <div className="panel" data-report-docs>
                <h3>Download the reports</h3>
                <ul className="notes mt">
                  {rep.docs.map((d) => {
                    const u = publicHref(d.file);
                    return (
                      <li key={d.title}>
                        {u ? (
                          <a href={u} download>
                            {d.title}
                          </a>
                        ) : (
                          d.title
                        )}
                        <div className="note">
                          {[d.kind, size(d.bytes), d.desc].filter(Boolean).join(" · ")}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : null}
            {!(P?.sites && P.sites.length > 1) && !W?.early && !rep?.docs?.length ? (
              <div className="panel">
                <h3>Source</h3>
                <p className="note">{rep?.source}</p>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
      {rep ? <p className="note mt">{`Source: ${rep.source}`}</p> : null}
    </section>
  );
}
