/* Modules the template adds to COPR, merged from QUCY (AI visibility, peers, capital stack, live quote),
   Verofax (fix list, outreach pipeline, company profile, timeline, risk register) and the old SNES design
   (product photos, capital at a glance). Built only from COPR's classes and tokens: panel, tablebox, tiles,
   kpi, seg, Bars, pchart, ckey, ev, tag, status, mixbars, bytype. */
import { useState } from "react";

import { useDash } from "./context";
import { useIntel } from "./Intel";
import { asset, cap, fmt, host, parse, safeUrl, short, sp, spread, usd } from "./lib";
import type { Action, Bar, Outlet, Peer } from "./types";
import { GeoSources, SiteAudit } from "./Audit";
import { Bars, BasisTag, Cols, Empty, ExtLink, Favicon, Seg, Status } from "./ui";

const C = (c: string) => ({ "--c": c }) as React.CSSProperties;

/* ---------- AI visibility + fix list (campaign view) ---------- */
export function Visibility() {
  const { data, txt, cfg } = useDash();
  const runs = [...data.geo].sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const [pick, setPick] = useState<string | null>(null);
  // Prompts filter on intent (type) and, separately, on whether the prompt names the company.
  const [ptype, setPtype] = useState("all");
  const [pbrand, setPbrand] = useState<"all" | "branded" | "unbranded">("all");
  const g = runs.find((r) => r.id === pick) || runs[runs.length - 1];
  const isBranded = (p: { type: string; branded?: boolean | undefined }) =>
    p.branded ?? p.type === "branded";
  const intents = g ? [...new Set(g.prompts.map((p) => p.type))] : [];
  const prompts = g
    ? g.prompts.filter(
        (p) =>
          (ptype === "all" || p.type === ptype) &&
          (pbrand === "all" || isBranded(p) === (pbrand === "branded")),
      )
    : [];
  const unb = g ? g.prompts.filter((p) => !isBranded(p)) : [];
  const unbHit = unb.filter((p) => p.hit.some(Boolean)).length;
  // A null hit is "no AI answer", not "answered without naming us": it is left out of every count.
  const answered = (p: { hit: (boolean | null)[] }) => p.hit.filter((h) => h != null);
  const base = g?.baseline ?? runs[0]?.score;
  return (
    <section id="visibility" data-module="visibility" aria-labelledby="vis-h">
      <div className="sec-head">
        <div>
          <span className="eyebrow">Answer engines</span>
          <h2 id="vis-h">AI visibility and the fix list</h2>
          <p>{txt.intros.visibility}</p>
        </div>
        <Seg
          label="Audit run"
          value={g?.id ?? ""}
          onChange={setPick}
          hidden={runs.length < 2}
          options={runs.map((r) => ({ v: r.id, l: r.label || short(r.date) }))}
        />
      </div>
      {!g ? (
        <Empty className="panel" title="No AI-visibility run yet">
          Run the answer-engine audit (the new-dashboard skill, step 1) and load it as a geo
          document.
        </Empty>
      ) : (
        <>
          <div className="kpis" style={{ marginTop: 0 }}>
            <div className="kpi">
              <span className="eyebrow">Visibility score</span>
              <span className="v">
                {g.score}
                <small> / 100</small>
              </span>
              <div className="prog">
                <b style={{ width: `${g.score}%` }} />
              </div>
              <span className="s">
                {base != null && base !== g.score
                  ? `${sp((g.score - base) / 100, 0).replace("%", " pts")} since the first run`
                  : `First run · ${short(g.date)}`}
              </span>
            </div>
            <div className="kpi">
              <span className="eyebrow">Mention rate</span>
              <span className="v">
                {g.answers ? Math.round((100 * g.mentions) / g.answers) + "%" : "—"}
              </span>
              <span className="s">{`${g.mentions} of ${g.answers} answers name ${g.subject?.name ?? cfg.company.name}`}</span>
            </div>
            <div className="kpi">
              <span className="eyebrow">Unbranded prompts</span>
              <span className="v">
                {unbHit}
                <small> / {unb.length}</small>
              </span>
              <span className="s">Category questions that name the company at all</span>
            </div>
            <div className="kpi">
              <span className="eyebrow">Engines</span>
              <span className="v">{g.engines.length}</span>
              <span className="s">{g.engines.map((e) => e.name).join(" · ")}</span>
            </div>
            <div className="kpi">
              <span className="eyebrow">Sentiment</span>
              <span className="v" style={{ fontSize: 22 }}>
                {g.sentimentScore != null ? g.sentimentScore : g.sentiment ? cap(g.sentiment) : "—"}
                {g.sentimentScore != null ? <small> / 100</small> : null}
              </span>
              <span className="s">
                {g.sentimentScore != null && g.sentiment
                  ? `${cap(g.sentiment)} · how answers describe it`
                  : "How answers describe it when they do"}
              </span>
            </div>
            <div className="kpi">
              <span className="eyebrow">Named instead</span>
              <span className="v">{g.competitors.length}</span>
              <span className="s">
                {g.competitors[0] ? `Most often ${g.competitors[0].name}` : "No rivals recorded"}
              </span>
            </div>
          </div>
          <div className="grid2 fill mt">
            <div className="panel">
              <div className="sec-head" style={{ marginBottom: 8 }}>
                <div>
                  <h3>{`The ${g.prompts.length} prompts`}</h3>
                </div>
                <div className="filters">
                  <Seg
                    label="Prompt intent"
                    value={ptype}
                    onChange={setPtype}
                    hidden={intents.length < 2}
                    options={["all", ...intents].map((t) => ({
                      v: t,
                      l: t === "all" ? "All intents" : cap(t),
                    }))}
                  />
                  <Seg
                    label="Names the company"
                    value={pbrand}
                    onChange={setPbrand}
                    options={[
                      { v: "all", l: "All" },
                      { v: "unbranded", l: "Unbranded" },
                      { v: "branded", l: "Branded" },
                    ]}
                  />
                </div>
              </div>
              <div className="tablebox">
                <table aria-label="Prompts">
                  <thead>
                    <tr>
                      <th>Prompt</th>
                      <th>Type</th>
                      <th>Named by</th>
                      <th>AI names instead</th>
                    </tr>
                  </thead>
                  <tbody>
                    {prompts.map((p) => (
                      <tr key={p.prompt}>
                        <td>
                          <div className="acct">{p.prompt}</div>
                          {p.topic ? <div className="note">{p.topic}</div> : null}
                        </td>
                        <td>
                          <span className={"tag" + (isBranded(p) ? "" : " good")}>{p.type}</span>
                          <div className="note">{isBranded(p) ? "branded" : "unbranded"}</div>
                        </td>
                        <td>
                          <span className="evt" style={{ gap: 3 }}>
                            {g.engines.map((e, i) => (
                              <span
                                key={e.name}
                                title={`${e.name}: ${p.hit[i] == null ? "no AI answer" : p.hit[i] ? "names it" : "does not"}`}
                                className={"typedot" + (p.hit[i] == null ? " none" : "")}
                                style={C(p.hit[i] ? "var(--good)" : "var(--line)")}
                              >
                                {e.name[0]}
                              </span>
                            ))}
                          </span>
                        </td>
                        <td className="note">{p.rivals.slice(0, 4).join(", ") || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="rail">
              <div className="panel">
                <h3>By engine</h3>
                <p className="note">{`Score out of 100 and prompts that name ${g.subject?.name ?? cfg.company.name}.`}</p>
                <div className="mixbars">
                  {g.engines.map((e) => (
                    <div
                      className="r"
                      key={e.name}
                      title={`${e.named} of ${e.total} prompts${e.rate != null ? ` · ${e.rate}% of answers` : ""}${e.citations != null ? ` · ${e.citations} citations` : ""}`}
                    >
                      <span>{e.name}</span>
                      <span className="tr">
                        <b style={{ width: `${e.score}%` }} />
                      </span>
                      <span className="c">{e.score}</span>
                    </div>
                  ))}
                </div>
                {g.engines.some((e) => e.note) ? (
                  <ul className="notes mt" data-engine-notes>
                    {g.engines
                      .filter((e) => e.note)
                      .map((e) => (
                        <li key={e.name}>{`${e.name}: ${e.note}`}</li>
                      ))}
                  </ul>
                ) : null}
                {g.prompts.some((p) => p.hit.some((h) => h == null)) ? (
                  <p className="note mt">
                    A hollow dot is an engine that gave no AI answer to that prompt. Those are left
                    out of every count, which is not the same as answering without naming the
                    company.
                  </p>
                ) : null}
                <h3 style={{ marginTop: 16 }}>Who the answers name</h3>
                <div className="chart mt">
                  <Bars
                    rows={[
                      { k: g.subject?.name ?? cfg.company.name, v: g.score },
                      ...g.competitors.map((c) => ({ k: c.name, v: c.score })),
                    ]
                      .sort((a, b) => b.v - a.v)
                      .slice(0, 10)}
                    emptyMsg="No competitor scores in this run."
                    color="var(--sky)"
                  />
                </div>
                <p className="note mt">{g.source ? "Source: " + g.source : ""}</p>
              </div>
              <div className="panel">
                <h3>Coverage by prompt type</h3>
                <p className="note">Share of answers that name the company.</p>
                <div className="mixbars">
                  {(["unbranded", "branded"] as const).map((t) => {
                    const ps = g.prompts.filter((p) => isBranded(p) === (t === "branded")),
                      hits = ps.reduce((a, p) => a + p.hit.filter(Boolean).length, 0),
                      tot = ps.reduce((a, p) => a + answered(p).length, 0),
                      v = tot ? Math.round((100 * hits) / tot) : 0;
                    return (
                      <div className="r" key={t} title={`${hits} of ${tot} answers`}>
                        <span>{cap(t)}</span>
                        <span className="tr">
                          <b style={{ width: `${v}%` }} />
                        </span>
                        <span className="c">{v}</span>
                      </div>
                    );
                  })}
                </div>
                <div
                  className="tiles mt"
                  style={{ gridTemplateColumns: "repeat(2,minmax(0,1fr))" }}
                >
                  <div className="tile">
                    <span className="v">
                      {g.prompts.filter((p) => answered(p).length && !p.hit.some(Boolean)).length}
                    </span>
                    <span className="d">Prompts no engine answers with it</span>
                  </div>
                  <div className="tile">
                    <span className="v">
                      {
                        g.prompts.filter((p) => answered(p).length && answered(p).every(Boolean))
                          .length
                      }
                    </span>
                    <span className="d">Prompts every engine answers with it</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
      <GeoSources />
      <SiteAudit />
      <FixList />
    </section>
  );
}

const IMPACT: Record<Action["impact"], [string, number]> = {
  critical: ["bad", 0],
  high: ["warn", 1],
  medium: ["", 2],
  low: ["", 3],
};
const ASTATUS: Record<Action["status"], [string, string]> = {
  open: ["planned", "Open"],
  "in-progress": ["drafted", "In progress"],
  done: ["approved", "Done"],
  parked: ["", "Parked"],
};

function FixList() {
  const { data, mine } = useDash();
  const all = mine(data.actions).sort(
    (a, b) =>
      IMPACT[a.impact][1] - IMPACT[b.impact][1] ||
      (a.week ?? 99) - (b.week ?? 99) ||
      String(a.rid ?? a.id).localeCompare(String(b.rid ?? b.id), undefined, { numeric: true }),
  );
  const [f, setF] = useState<"all" | "open" | "done">("all");
  const rows = all.filter((a) => f === "all" || (f === "done") === (a.status === "done"));
  const done = all.filter((a) => a.status === "done").length;
  const byImpact: Record<string, number> = {};
  all
    .filter((a) => a.status !== "done")
    .forEach((a) => (byImpact[cap(a.impact)] = (byImpact[cap(a.impact)] || 0) + 1));
  const byArea: Record<string, number> = {};
  all.forEach((a) => (byArea[a.area || "General"] = (byArea[a.area || "General"] || 0) + 1));
  if (!all.length)
    return (
      <div data-module="actions" id="actions">
        <div className="sec-head" style={{ marginTop: 20, marginBottom: 10 }}>
          <div>
            <h3>Fix list</h3>
          </div>
        </div>
        <Empty className="panel" title="No fixes recorded yet">
          The site, listing and answer-engine audit (new-dashboard skill, step 1) fills this list.
        </Empty>
      </div>
    );
  return (
    <div data-module="actions" id="actions">
      <div className="sec-head" style={{ marginTop: 20, marginBottom: 10 }}>
        <div>
          <h3>Fix list</h3>
          <p className="note">
            Site, listing and answer-engine fixes to make before amplifying, in impact order.
          </p>
        </div>
        <Seg
          label="Status"
          value={f}
          onChange={setF}
          options={[
            { v: "all", l: `All (${all.length})` },
            { v: "open", l: "Open" },
            { v: "done", l: "Done" },
          ]}
        />
      </div>
      <div className="grid2 fill">
        <div className="tablebox">
          <table aria-label="Fix list">
            <thead>
              <tr>
                <th>#</th>
                <th>Fix</th>
                <th>Impact</th>
                <th>Week</th>
                <th>Owner</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {!rows.length ? (
                <tr>
                  <td colSpan={6}>
                    <Empty title={all.length ? "Nothing in this group" : "No fixes recorded yet"}>
                      {all.length
                        ? "Pick another status."
                        : "The site and answer-engine audit fills this list."}
                    </Empty>
                  </td>
                </tr>
              ) : (
                rows.map((a) => (
                  <tr key={a.id}>
                    <td className="tnum note">{a.rid || "—"}</td>
                    <td>
                      <div className="acct">{a.action}</div>
                      {a.details ? <div className="note">{a.details}</div> : null}
                      {a.why ? <div className="note">{"Why: " + a.why}</div> : null}
                      {a.note ? <div className="note">{a.note}</div> : null}
                    </td>
                    <td>
                      <span className={"tag " + IMPACT[a.impact][0]}>{a.impact}</span>
                    </td>
                    <td className="tnum">{a.week ? "W" + a.week : "—"}</td>
                    <td className="note">
                      {a.owner || "—"}
                      {a.effort || a.timeline || a.when ? (
                        <div>
                          {[a.effort && `${a.effort} effort`, a.timeline, a.when]
                            .filter(Boolean)
                            .join(" · ")}
                        </div>
                      ) : null}
                    </td>
                    <td>
                      <Status s={ASTATUS[a.status][0]} label={ASTATUS[a.status][1]} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="panel">
          <h3>Progress</h3>
          <div className="kpi mt" style={{ background: "transparent" }}>
            <span className="v">
              {done}
              <small> / {all.length}</small>
            </span>
            <div className="prog">
              <b style={{ width: all.length ? `${(100 * done) / all.length}%` : 0 }} />
            </div>
            <span className="s">fixes done</span>
          </div>
          <h3 style={{ marginTop: 16 }}>Open by impact</h3>
          <div className="chart mt">
            <Bars
              rows={Object.entries(byImpact).map(([k, v]) => ({ k, v }))}
              emptyMsg="Every fix is done."
              color="var(--solid)"
            />
          </div>
          <h3 style={{ marginTop: 16 }}>By area</h3>
          <div className="chart mt">
            <Bars
              rows={Object.entries(byArea)
                .map(([k, v]) => ({ k, v }))
                .sort((a, b) => b.v - a.v)}
              emptyMsg="No fixes recorded yet."
              color="var(--sky)"
            />
          </div>
          <h3 style={{ marginTop: 16 }}>Due by week</h3>
          <div className="chart mt">
            <Cols
              rows={[...new Set(all.map((a) => a.week).filter((w): w is number => w != null))]
                .sort((a, b) => a - b)
                .map((w) => ({
                  k: "W" + w,
                  v: all.filter((a) => a.week === w && a.status === "done").length,
                  v2: all.filter((a) => a.week === w && a.status !== "done").length,
                }))}
              emptyMsg="Fixes are counted here by week."
              color="var(--good)"
            />
          </div>
          <p className="note">Done in green, still open stacked on top.</p>
        </div>
      </div>
    </div>
  );
}

/* ---------- outreach pipeline (inside PR pickups) ---------- */
const OSTATUS: Record<Outlet["status"], [string, string]> = {
  target: ["planned", "Target"],
  pitched: ["review", "Pitched"],
  placed: ["live", "Placed"],
  declined: ["", "Declined"],
};

export function Outreach() {
  const { data, mine } = useDash();
  const all = mine(data.outlets).sort(
    (a, b) => (a.order ?? 99) - (b.order ?? 99) || a.name.localeCompare(b.name),
  );
  const tiers = [...new Set(all.map((o) => o.tier))];
  const [tierRaw, setTier] = useState("All");
  const tier = tierRaw !== "All" && !tiers.includes(tierRaw) ? "All" : tierRaw;
  const rows = all.filter((o) => tier === "All" || o.tier === tier);
  const stages = (["target", "pitched", "placed", "declined"] as const).map((s) => ({
    s,
    n: all.filter((o) => o.status === s).length,
  }));
  const mx = Math.max(1, ...stages.map((x) => x.n));
  const byTier: Record<string, number> = {};
  all.forEach((o) => (byTier[o.tier] = (byTier[o.tier] || 0) + 1));
  if (!all.length)
    return (
      <div data-module="outreach" id="outreach">
        <div className="sec-head" style={{ marginTop: 20, marginBottom: 10 }}>
          <div>
            <h3>Outreach pipeline</h3>
          </div>
        </div>
        <Empty className="panel" title="No outlets on the list yet">
          The research step lists trade, finance and regional outlets to pitch.
        </Empty>
      </div>
    );
  return (
    <div data-module="outreach" id="outreach">
      <div className="sec-head" style={{ marginTop: 20, marginBottom: 10 }}>
        <div>
          <h3>Outreach pipeline</h3>
          <p className="note">
            Outlets the program pitches, by tier, from target to placement. Placements become
            pickups above.
          </p>
        </div>
        <Seg
          label="Tier"
          value={tier}
          onChange={setTier}
          hidden={tiers.length < 2}
          options={[{ v: "All", l: `All (${all.length})` }, ...tiers.map((t) => ({ v: t, l: t }))]}
        />
      </div>
      <div className="grid2 fill">
        <div className="tablebox">
          <table aria-label="Outreach pipeline">
            <thead>
              <tr>
                <th>Outlet</th>
                <th>Tier</th>
                <th>Region</th>
                <th>Angle</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {!rows.length ? (
                <tr>
                  <td colSpan={5}>
                    <Empty title="No outlets on the list yet">
                      The research step lists trade, finance and regional outlets to pitch.
                    </Empty>
                  </td>
                </tr>
              ) : (
                rows.map((o) => {
                  const u = safeUrl(o.url);
                  return (
                    <tr key={o.id}>
                      <td>
                        <div className="acct">
                          <Favicon domain={host({ url: o.url })} />
                          {u ? <ExtLink href={u}>{o.name}</ExtLink> : o.name}
                        </div>
                        {o.type ? <div className="note">{o.type}</div> : null}
                      </td>
                      <td>
                        <span className="plat">{o.tier}</span>
                      </td>
                      <td className="note">{o.region || "—"}</td>
                      <td>{o.angle || "—"}</td>
                      <td>
                        <Status s={OSTATUS[o.status][0]} label={OSTATUS[o.status][1]} />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <div className="rail">
          <div className="tiles" style={{ gridTemplateColumns: "repeat(2,minmax(0,1fr))" }}>
            <div className="tile">
              <span className="v">{all.length}</span>
              <span className="d">Outlets on the list</span>
              <span className="c">{`${tiers.length} tiers · ${new Set(all.map((o) => o.region).filter(Boolean)).size} regions`}</span>
            </div>
            <div className="tile">
              <span className="v">
                {(() => {
                  const tried = all.filter((o) => o.status !== "target").length;
                  return tried ? Math.round((100 * stages[2]!.n) / tried) + "%" : "—";
                })()}
              </span>
              <span className="d">Placement rate</span>
              <span className="c">Placed ÷ outlets pitched so far</span>
            </div>
          </div>
          <div className="panel">
            <h3>By stage</h3>
            <div className="mixbars">
              {stages.map(({ s, n }) => (
                <div className="r" key={s}>
                  <span>{OSTATUS[s][1]}</span>
                  <span className="tr">
                    <b style={{ width: `${(100 * n) / mx}%` }} />
                  </span>
                  <span className="c">{n}</span>
                </div>
              ))}
            </div>
            <h3 style={{ marginTop: 16 }}>By tier</h3>
            <div className="chart mt">
              <Bars
                rows={Object.entries(byTier)
                  .map(([k, v]) => ({ k, v }))
                  .sort((a, b) => b.v - a.v)}
                emptyMsg="Outlets are counted here by tier."
                color="var(--solid)"
              />
            </div>
          </div>
          <div className="panel">
            <h3>By region</h3>
            <div className="chart mt">
              <Bars
                rows={Object.entries(
                  all.reduce<Record<string, number>>((m, o) => {
                    const k = o.region || "Other";
                    m[k] = (m[k] || 0) + 1;
                    return m;
                  }, {}),
                )
                  .map(([k, v]) => ({ k, v }))
                  .sort((a, b) => b.v - a.v)}
                emptyMsg="Outlets are counted here by region."
                color="var(--sky)"
              />
            </div>
            <h3 style={{ marginTop: 16 }}>Placed by tier</h3>
            <div className="chart mt">
              <Cols
                rows={tiers.map((t) => ({
                  k: t,
                  v: all.filter((o) => o.tier === t && o.status === "placed").length,
                  v2: all.filter((o) => o.tier === t && o.status !== "placed").length,
                }))}
                emptyMsg="Placements are counted here by tier."
                color="var(--good)"
              />
            </div>
            <p className="note">Placed in green, the rest of the tier stacked on top.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------- peers (intel view) ---------- */
const ret = (rows: Bar[], n: number) => {
  const r = rows.slice(-(n + 1));
  return r.length > 1 ? r[r.length - 1]![4] / r[0]![4] - 1 : null;
};

export function Peers() {
  const { data, cfg, txt } = useDash();
  const { R, B } = useIntel();
  const [win, setWin] = useState<"1m" | "3m" | "all">("3m");
  const n = win === "1m" ? 21 : win === "3m" ? 63 : Math.max(1, R.length - 1);
  const rowsOf = (id?: string) => (id ? data.market.find((m) => m.id === id)?.rows || [] : []);
  const peers = [...data.peers].sort(
    (a, b) => (b.self ? 1 : 0) - (a.self ? 1 : 0) || (a.order ?? 99) - (b.order ?? 99),
  );
  const bRet = ret(B, n);
  const list = peers
    .map((p) => {
      const rows = p.self ? R : rowsOf(p.market);
      return { p, rows, r: ret(rows, n) };
    })
    .filter((x) => x.r != null);
  const all = [
    ...list.map((x) => ({ k: x.p.ticker || x.p.name, self: !!x.p.self, r: x.r! })),
    ...(bRet != null ? [{ k: cfg.market.benchmark.label, self: false, r: bRet }] : []),
  ].sort((a, b) => b.r - a.r);
  const mx = Math.max(0.05, ...all.map((x) => Math.abs(x.r)));
  return (
    <section id="i-peers" data-module="peers" aria-labelledby="ipe-h">
      <div className="sec-head">
        <div>
          <span className="eyebrow">Peers</span>
          <h2 id="ipe-h">{`${cfg.company.ticker} against its peers`}</h2>
          <p>{txt.intros.peers}</p>
        </div>
        <Seg
          label="Window"
          value={win}
          onChange={setWin}
          options={[
            { v: "1m", l: "1M" },
            { v: "3m", l: "3M" },
            { v: "all", l: cfg.market.since.label },
          ]}
        />
      </div>
      {!peers.length ? (
        <Empty className="panel" title="No peer set yet">
          The research step picks five to ten listed peers and loads their daily bars.
        </Empty>
      ) : (
        <>
          <div className="verdict2">
            <div className="panel">
              <h3>Return over the window</h3>
              <div className="bytype">
                <div className="r h">
                  <span>Ticker</span>
                  <span>Return</span>
                  <span style={{ textAlign: "right" }}>Return</span>
                  <span style={{ textAlign: "right" }}>{`vs ${cfg.market.benchmark.label}`}</span>
                </div>
                {all.map((x) => {
                  const w = (Math.min(1, Math.abs(x.r) / mx) * 50).toFixed(1);
                  return (
                    <div className="r" key={x.k}>
                      <span
                        className="acct"
                        style={x.self ? { color: "var(--accent)" } : undefined}
                      >
                        {x.k}
                      </span>
                      <span className="div">
                        <b
                          style={{
                            left: x.r < 0 ? `${50 - +w}%` : "50%",
                            width: `${w}%`,
                            background: x.r < 0 ? "var(--bad)" : "var(--good)",
                          }}
                        />
                      </span>
                      <span className={"v chg " + (x.r < 0 ? "down" : "up")}>{sp(x.r, 0)}</span>
                      <span className="v">{bRet != null ? sp(x.r - bRet, 0) : "—"}</span>
                    </div>
                  );
                })}
              </div>
              <p className="note mt">
                {`Close-to-close over the last ${n} sessions; the centre line is zero, the ends are ±${Math.round(mx * 100)}%.`}
              </p>
            </div>
            <div className="panel">
              <h3>Liquidity against peers</h3>
              <div className="tablebox mt">
                <table aria-label="Peer liquidity">
                  <thead>
                    <tr>
                      <th>Ticker</th>
                      <th className="num">Close</th>
                      <th className="num">Avg $ / day</th>
                      <th className="num">Est. spread</th>
                    </tr>
                  </thead>
                  <tbody>
                    {list.map(({ p, rows }) => {
                      const l20 = rows.slice(-20),
                        dv = l20.length
                          ? l20.reduce((a, r) => a + r[5] * r[4], 0) / l20.length
                          : null,
                        es = spread(rows.slice(-21));
                      return (
                        <tr key={p.id} className={p.self ? "hl" : ""}>
                          <td className="acct">{p.ticker || p.name}</td>
                          <td className="num">
                            {rows.length ? "$" + rows[rows.length - 1]![4].toFixed(2) : "—"}
                          </td>
                          <td className="num">{usd(dv)}</td>
                          <td className="num">{es == null ? "—" : (es * 100).toFixed(2) + "%"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
          <div className="tablebox mt">
            <table aria-label="Competitive set">
              <thead>
                <tr>
                  <th>Company</th>
                  <th className="num">Market cap</th>
                  <th>What they do</th>
                  <th>{`How ${cfg.company.name} differs`}</th>
                </tr>
              </thead>
              <tbody>
                {peers.map((p) => (
                  <tr key={p.id} className={p.self ? "hl" : ""}>
                    <td>
                      <div className="acct">{p.name}</div>
                      <div className="note">{p.ticker || "Private"}</div>
                    </td>
                    <td className="num">{usd(p.cap)}</td>
                    <td>{p.what || "—"}</td>
                    <td className="note">{p.self ? "—" : p.differ || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PeerFundamentals peers={peers} />
        </>
      )}
    </section>
  );
}

/** Sourced peer fundamentals, one column per key; shown when any peer has them (SNES). */
function PeerFundamentals({ peers }: { peers: Peer[] }) {
  const withF = peers.filter((p) => p.fundamentals?.length);
  if (!withF.length) return null;
  const keys: { key: string; label: string; unit: string }[] = [];
  withF.forEach((p) =>
    p.fundamentals!.forEach((f) => {
      if (!keys.some((k) => k.key === f.key))
        keys.push({ key: f.key, label: f.label, unit: f.unit });
    }),
  );
  const show = (v: number, unit: string) =>
    unit === "USD"
      ? usd(v)
      : unit === "%"
        ? v.toFixed(1) + "%"
        : unit === "x"
          ? v.toFixed(1) + "×"
          : unit === "shares"
            ? fmt(v)
            : `${fmt(v)} ${unit}`;
  return (
    <div className="tablebox mt" data-module="peer-fundamentals">
      <table aria-label="Peer fundamentals">
        <thead>
          <tr>
            <th>Company</th>
            {keys.map((k) => (
              <th key={k.key} className="num">
                {k.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {withF.map((p) => (
            <tr key={p.id} className={p.self ? "hl" : ""}>
              <td className="acct">{p.ticker || p.name}</td>
              {keys.map((k) => {
                const f = p.fundamentals!.find((x) => x.key === k.key);
                return (
                  <td
                    key={k.key}
                    className="num"
                    title={
                      f ? [f.period, f.asOf, f.source].filter(Boolean).join(" · ") : "Not reported"
                    }
                  >
                    {f ? show(f.value, f.unit) : "—"}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="note" style={{ padding: "8px 12px" }}>
        Hover a figure for its period and source.
      </p>
    </div>
  );
}

/* ---------- capital stack (inside Supply) ---------- */
export function SupplyBar() {
  const { M, R } = useIntel();
  const lastPx = R.length ? R[R.length - 1]![4] : null;
  // ATM capacity becomes shares at today's price, unless supply already lists it.
  const atmShares =
    M.atm?.capUsd && lastPx && !(M.supply || []).some((s) => /atm/i.test(s.label))
      ? Math.round(M.atm.capUsd / lastPx)
      : 0;
  const seg: { k: string; v: number; c: string }[] = [
    { k: "Basic shares", v: M.sharesBasic || 0, c: "var(--ink)" },
    { k: "Warrants", v: (M.warrants || []).reduce((a, w) => a + w[1], 0), c: "var(--sky)" },
    { k: "Options", v: (M.options || []).reduce((a, w) => a + w[1], 0), c: "var(--k-video)" },
    ...(M.supply || []).map((s, i) => ({
      k: s.label + (s.holder ? ` (${s.holder})` : ""),
      v: s.shares,
      c: ["var(--k-investor)", "var(--k-milestone)", "var(--k-post)", "var(--muted)"][i % 4]!,
    })),
    {
      k: `ATM capacity at $${lastPx?.toFixed(2) ?? "—"}${M.atm?.agent ? ` (${M.atm.agent})` : ""}`,
      v: atmShares,
      c: "var(--k-media)",
    },
  ].filter((s) => s.v > 0);
  const tot = seg.reduce((a, s) => a + s.v, 0);
  const last = R.length ? R[R.length - 1]![4] : null;
  // Hand-written capital rows first; otherwise built from the structured financials and ATM.
  const F = M.financials,
    src = F?.source || "Filings";
  const capRows: ([string, string, string] | [string, string, string, string])[] = M.capital?.length
    ? M.capital
    : (
        [
          F?.cash != null && ["Cash", usd(F.cash), F.cashAsOf ? `At ${F.cashAsOf} · ${src}` : src],
          F?.debt != null && ["Debt", usd(F.debt), src, ...(F.debtAsOf ? [F.debtAsOf] : [])],
          F?.netLoss != null && [
            "Net loss",
            usd(F.netLoss),
            `${F.period ?? "Latest period"} · ${src}`,
          ],
          F?.revenue != null && [
            "Revenue",
            usd(F.revenue),
            `${F.period ?? "Latest period"} · ${src}`,
          ],
          F?.accDeficit != null && ["Accumulated deficit", usd(F.accDeficit), src],
          F?.ntbvPs != null && [
            "Net tangible book / share",
            "$" + F.ntbvPs.toFixed(2),
            `${F.ntbvPsBasis ?? ""} · ${src}`.replace(/^ · /, ""),
          ],
          M.atm?.capUsd != null && [
            "ATM program",
            usd(M.atm.capUsd),
            [M.atm.agent, M.atm.fee != null ? `${(M.atm.fee * 100).toFixed(1)}% fee` : null]
              .filter(Boolean)
              .join(" · ") || "At-the-market program",
          ],
        ] as ([string, string, string] | false)[]
      ).filter((x): x is [string, string, string] => !!x);
  const strikes = [
    ...(M.warrants || []).map((w) => ["W", w[0], w[1]] as const),
    ...(M.options || []).map((w) => ["O", w[0], w[1]] as const),
  ].sort((a, b) => a[1] - b[1]);
  const ladder = strikes.map(([t, k, n]) => ({
    k: `$${k.toFixed(2)} ${t === "W" ? "warrants" : "options"}`,
    v: n,
  }));
  const itm = last ? strikes.filter((s) => s[1] <= last).reduce((a, s) => a + s[2], 0) : 0,
    itmCash = last ? strikes.filter((s) => s[1] <= last).reduce((a, s) => a + s[2] * s[1], 0) : 0;
  let x = 0;
  return (
    <div className="grid2 fill mt" data-module="capital">
      <div className="panel">
        <h3>Shares today and shares that can come</h3>
        {!tot ? (
          <Empty title="No share data yet">
            Basic shares, warrants and options come from the latest 10-Q.
          </Empty>
        ) : (
          <>
            <div className="pchart">
              <svg
                viewBox="0 0 1000 40"
                role="img"
                aria-label={seg.map((s) => `${s.k} ${fmt(s.v)}`).join(", ")}
              >
                {seg.map((s) => {
                  const w = (1000 * s.v) / tot,
                    el = (
                      <rect
                        key={s.k}
                        x={x}
                        y={6}
                        width={Math.max(1, w - 2)}
                        height={28}
                        rx={3}
                        fill={s.c}
                      />
                    );
                  x += w;
                  return el;
                })}
              </svg>
            </div>
            <div className="ckey">
              {seg.map((s) => (
                <span key={s.k}>
                  <i className="b" style={C(s.c)} />
                  {`${s.k} ${fmt(s.v)} · ${((100 * s.v) / tot).toFixed(0)}%`}
                </span>
              ))}
            </div>
            <div className="tiles mt" style={{ gridTemplateColumns: "repeat(3,minmax(0,1fr))" }}>
              <div className="tile">
                <span className="v">{fmt(tot)}</span>
                <span className="d">Fully diluted</span>
                <span className="c">
                  {M.sharesBasic ? `${(tot / M.sharesBasic).toFixed(2)}× basic` : "shares"}
                </span>
              </div>
              <div className="tile">
                <span className="v">{fmt(itm)}</span>
                <span className="d">In the money</span>
                <span className="c">{last ? `at $${last.toFixed(2)}` : "no price"}</span>
              </div>
              <div className="tile">
                <span className="v">{usd(itmCash)}</span>
                <span className="d">Cash if exercised</span>
                <span className="c">In-the-money strikes</span>
              </div>
            </div>
            <h3 style={{ marginTop: 16 }}>Overhang by strike</h3>
            <div className="chart mt">
              <Bars
                rows={ladder}
                emptyMsg="Strikes come from the 10-Q equity note."
                color="var(--sky)"
              />
            </div>
            <p className="note mt">
              {`Fully diluted ${fmt(tot)} shares${M.sharesBasic ? `, ${(tot / M.sharesBasic).toFixed(2)}× basic` : ""}${last ? `; at $${last.toFixed(2)} that is ${usd(tot * last)}` : ""}.`}
            </p>
          </>
        )}
      </div>
      <div className="panel">
        <h3>Capital at a glance</h3>
        {!capRows.length ? (
          <Empty title="No capital figures yet">
            Cash, burn, runway and the largest holders come from filings.
          </Empty>
        ) : (
          <div className="tiles mt" style={{ gridTemplateColumns: "repeat(2,minmax(0,1fr))" }}>
            {capRows.map(([l, v, s, asOf]) => (
              <div className="tile" key={l}>
                <span className="v">{v}</span>
                <span className="d">{l}</span>
                <span className="c">
                  {asOf ? (
                    <b
                      data-asof
                    >{`As of ${/^\d{4}-\d{2}-\d{2}$/.test(asOf) ? `${short(asOf)}, ${asOf.slice(0, 4)}` : asOf}`}</b>
                  ) : null}
                  {asOf ? " · " : ""}
                  {s}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------- company: profile, products, proof, timeline, risks (intel view) ---------- */
const TSTAT: Record<string, [string, string]> = {
  active: ["var(--good)", "Active"],
  pending: ["var(--warn)", "Pending"],
  target: ["var(--sky)", "Target"],
  done: ["var(--muted)", "Done"],
  lapsed: ["var(--bad)", "Lapsed"],
};
const RISK: Record<string, string> = { high: "bad", medium: "warn", low: "" };

export function CompanyIntel() {
  const { data, cfg, txt } = useDash();
  const P = data.company.find((c) => c.id === "profile") || data.company[0];
  const risks = [...data.risks].sort(
    (a, b) =>
      ["high", "medium", "low"].indexOf(a.level) - ["high", "medium", "low"].indexOf(b.level) ||
      (a.order ?? 99) - (b.order ?? 99),
  );
  const byLevel: Record<string, number> = {};
  risks.forEach((r) => (byLevel[cap(r.level)] = (byLevel[cap(r.level)] || 0) + 1));
  return (
    <section id="i-company" data-module="company" aria-labelledby="ic-h">
      <div className="sec-head">
        <div>
          <span className="eyebrow">Company</span>
          <h2 id="ic-h">{`What ${cfg.company.name} is and what could go wrong`}</h2>
          <p>{txt.intros.company}</p>
        </div>
      </div>
      {!P ? (
        <Empty className="panel" title="No company profile yet">
          The research step fills the profile and products from the website and filings.
        </Empty>
      ) : (
        <>
          <div className="grid2 fill">
            <div className="panel">
              <h3>Products and assets</h3>
              <div className="lib" style={{ marginTop: 10 }}>
                {P.products.map((p) => {
                  const u = safeUrl(p.url);
                  return (
                    <article className="card" key={p.name}>
                      {p.image ? (
                        <img src={asset(p.image)} alt={p.alt || p.name} loading="lazy" />
                      ) : null}
                      {p.kicker ? <span className="eyebrow">{p.kicker}</span> : null}
                      <h3>{p.name}</h3>
                      <p>{p.text}</p>
                      {u ? <ExtLink href={u}>Page ↗</ExtLink> : null}
                    </article>
                  );
                })}
              </div>
            </div>
            <div className="rail">
              <div className="panel">
                <h3>Profile</h3>
                <dl className="facts-dl">
                  {P.facts.map(([k, v]) => (
                    <Fact key={k} k={k} v={v} />
                  ))}
                </dl>
                {P.sources?.length ? (
                  <p className="note mt">{"Sources: " + P.sources.join("; ")}</p>
                ) : null}
              </div>
              {P.proof?.length ? (
                <div className="panel">
                  <h3>Customers and proof points</h3>
                  <div className="tablebox mt">
                    <table aria-label="Proof points">
                      <thead>
                        <tr>
                          <th>Client or partner</th>
                          <th>What</th>
                          <th>Evidence</th>
                        </tr>
                      </thead>
                      <tbody>
                        {P.proof.map((r) => (
                          <tr key={r.client + r.what}>
                            <td className="acct">{r.client}</td>
                            <td>{r.what}</td>
                            <td>
                              <span className={"tag " + r.tone}>{r.grade}</span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </>
      )}
      <Timeline deadline={P?.deadline} />
      {!risks.length ? (
        <Empty className="panel mt" title="No risks recorded yet">
          Risk factors from the latest annual report and the diligence go here.
        </Empty>
      ) : (
        <div className="grid2 fill mt" data-module="risks">
          <div className="tablebox">
            <table aria-label="Risk register">
              <thead>
                <tr>
                  <th>Risk</th>
                  <th>Level</th>
                  <th>What we found</th>
                  <th>Response</th>
                </tr>
              </thead>
              <tbody>
                {!risks.length ? (
                  <tr>
                    <td colSpan={4}>
                      <Empty title="No risks recorded yet">
                        Risk factors from the latest annual report and the diligence go here.
                      </Empty>
                    </td>
                  </tr>
                ) : (
                  risks.map((r) => (
                    <tr key={r.id}>
                      <td className="acct">{r.risk}</td>
                      <td>
                        <span className={"tag " + RISK[r.level]}>{r.level}</span>
                        {r.basis === "editorial" ? (
                          <div className="mt">
                            <BasisTag basis={r.basis} what="Graded" />
                          </div>
                        ) : null}
                      </td>
                      <td>
                        {r.found}
                        {r.source ? <div className="note">{"Source: " + r.source}</div> : null}
                      </td>
                      <td className="note">{r.response}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
            {risks.some((r) => r.basis === "editorial") ? (
              <p className="note" style={{ padding: "8px 12px" }} data-caveat="editorial-risks">
                Rows tagged editorial are levels graded by the dashboard team from the cited
                material, not figures stated in a filing or report.
              </p>
            ) : null}
          </div>
          <div className="rail">
            <div className="panel">
              <h3>Risk register</h3>
              <p className="note">What the program never hides, by level.</p>
              <div className="chart mt">
                <Bars
                  rows={Object.entries(byLevel).map(([k, v]) => ({ k, v }))}
                  emptyMsg="Risks are counted here by level."
                  color="var(--solid)"
                />
              </div>
            </div>
            <div className="panel">
              <h3>Watch first</h3>
              <div className="agenda mt">
                {risks
                  .filter((r) => r.level === "high")
                  .concat(risks.filter((r) => r.level !== "high"))
                  .slice(0, 2)
                  .map((r) => (
                    <div
                      className="ev"
                      key={r.id}
                      style={C(
                        r.level === "high"
                          ? "var(--bad)"
                          : r.level === "medium"
                            ? "var(--warn)"
                            : "var(--muted)",
                      )}
                    >
                      <div className="m">{`${r.level} risk`}</div>
                      <div className="t">{r.risk}</div>
                      <div className="d">{r.response}</div>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function Fact({ k, v }: { k: string; v: string }) {
  const u = safeUrl(v);
  return (
    <>
      <dt>{k}</dt>
      <dd>{u ? <ExtLink href={u}>{u.replace(/^https:\/\/(www\.)?/, "")}</ExtLink> : v}</dd>
    </>
  );
}

function Timeline({ deadline }: { deadline?: { date: string; label: string } | undefined }) {
  const { data, today } = useDash();
  const items = [...data.timeline].sort(
    (a, b) => (a.order ?? 99) - (b.order ?? 99) || a.start.localeCompare(b.start),
  );
  if (!items.length)
    return (
      <div className="panel mt" data-module="timeline">
        <h3>Milestones and assets</h3>
        <Empty title="No timeline yet">
          Permits, patents, studies, contracts and their dates come from filings and releases.
        </Empty>
      </div>
    );
  const t = (s: string) => +parse(s);
  const ends = items.map((i) => i.end || today);
  let lo = Math.min(...items.map((i) => t(i.start)), t(today)),
    hi = Math.max(...ends.map(t), t(today), deadline ? t(deadline.date) : 0);
  const y0 = new Date(lo).getFullYear(),
    y1 = new Date(hi).getFullYear() + 1;
  lo = +new Date(y0, 0, 1);
  hi = +new Date(y1, 0, 1);
  const W = 1000,
    LW = 280,
    RW = 16,
    rowH = 30,
    T = 22,
    B = T + items.length * rowH + 6,
    H = B + (deadline ? 18 : 0);
  const xs = (ms: number) => LW + ((ms - lo) / (hi - lo)) * (W - LW - RW);
  const years: number[] = [];
  for (let y = y0; y <= y1; y++) years.push(y);
  const step = Math.ceil(years.length / 10);
  return (
    <div className="panel mt" data-module="timeline">
      <h3>Milestones and assets</h3>
      <p className="note">
        Permits, studies, patents and contracts: when each started, when it ends or is due, and its
        status today.
      </p>
      <div className="pchart">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Milestones and assets timeline">
          {years.map((y, i) => (
            <g key={y}>
              <line
                x1={xs(+new Date(y, 0, 1))}
                x2={xs(+new Date(y, 0, 1))}
                y1={T - 6}
                y2={B}
                className="grid"
              />
              {i % step === 0 && y < y1 ? (
                <text x={xs(+new Date(y, 0, 1)) + 4} y={12} className="ax">
                  {y}
                </text>
              ) : null}
            </g>
          ))}
          {items.map((it, i) => {
            const y = T + i * rowH,
              [c, lab] = TSTAT[it.status]!,
              x1 = xs(t(it.start)),
              x2 = Math.max(x1 + 4, xs(t(it.end || today)));
            return (
              <g key={it.id}>
                <text
                  x={0}
                  y={y + 15}
                  className="ax"
                  style={{ fill: "var(--text)", fontFamily: "var(--f-body)", fontSize: 12.5 }}
                >
                  {(it.group ? it.group + " · " : "") +
                    (it.name.length > 38 ? it.name.slice(0, 37) + "…" : it.name)}
                </text>
                {it.status === "target" ? (
                  <rect
                    x={x1}
                    y={y + 5}
                    width={x2 - x1}
                    height={14}
                    rx={3}
                    fill="none"
                    stroke={c}
                    strokeDasharray="4 3"
                  />
                ) : (
                  <rect x={x1} y={y + 5} width={x2 - x1} height={14} rx={3} fill={c} />
                )}
                <text
                  x={x2 + 160 > W ? x1 - 6 : x2 + 6}
                  y={y + 16}
                  className="ax"
                  textAnchor={x2 + 160 > W ? "end" : "start"}
                >
                  {it.end ? `${lab} · ${short(it.end)} ${it.end.slice(0, 4)}` : lab}
                </text>
                <title>{`${it.name}: ${short(it.start)} ${it.start.slice(0, 4)} → ${it.end ? short(it.end) + " " + it.end.slice(0, 4) : "today"} · ${lab}${it.note ? " · " + it.note : ""}`}</title>
              </g>
            );
          })}
          <line x1={xs(t(today))} x2={xs(t(today))} y1={T - 6} y2={B} className="cross" />
          {deadline ? (
            <>
              <line
                x1={xs(t(deadline.date))}
                x2={xs(t(deadline.date))}
                y1={T - 6}
                y2={B}
                className="ref"
              />
              <text x={xs(t(deadline.date))} y={H - 3} textAnchor="middle" className="ax">
                {`${deadline.label} · ${short(deadline.date)}`}
              </text>
            </>
          ) : null}
        </svg>
      </div>
      <div className="ckey">
        {Object.values(TSTAT).map(([c, l]) => (
          <span key={l}>
            <i className="b" style={C(c)} />
            {l}
          </span>
        ))}
        <span>
          <i style={C("var(--muted)")} />
          Today
        </span>
        {deadline ? (
          <span>
            <i className="d" style={C("var(--warn)")} />
            {deadline.label}
          </span>
        ) : null}
      </div>
    </div>
  );
}

/* ---------- catalogue (intelligence view) ---------- */
/**
 * A body of work, ranked, with how concentrated it is and how far each title is split across versions.
 * Added in 1.6.0 for subjects whose principal asset is a catalogue rather than a security.
 *
 * Every total here is computed from the rows. None of them is stored: a figure that is both written
 * down and derivable is one number with two routes (data-contract.md), and the second route is where a
 * wrong label hides. The module is rendered only where `catalogue` has rows, so a mining company does
 * not carry a permanent empty state for an asset it will never have.
 */
export function Catalogue() {
  const { data, txt } = useDash();
  // A remainder row is not a work, so it never competes for a rank: it sorts last whatever its size.
  const works = [...data.catalogue].sort(
    (a, b) =>
      Number(!!a.rest) - Number(!!b.rest) ||
      (b.streams ?? b.views ?? 0) - (a.streams ?? a.views ?? 0) ||
      (a.order ?? 99) - (b.order ?? 99),
  );
  // A catalogue of recordings is counted in streams; one of videos, in views. Whichever the rows
  // actually carry is the one measure the module ranks and totals by, so the two are never added up.
  const byStreams = works.some((w) => w.streams != null);
  const size = (w: (typeof works)[number]) => (byStreams ? w.streams : w.views) ?? 0;
  const unit = byStreams ? "streams" : "views";
  // `rest` rows stand for everything not itemised. They count toward the catalogue's total, so the
  // concentration measure is honest, but they are never ranked as though they were a single work.
  const ranked = works.filter((w) => !w.rest);
  const total = works.reduce((a, w) => a + size(w), 0);
  const daily = works.reduce((a, w) => a + (w.daily ?? 0), 0);
  const versions = works.reduce((a, w) => a + (w.versions ?? 0), 0);
  // The catalogue's real size: itemised rows count once each, and a remainder row counts for all the
  // titles it stands for. "Titles itemised" and "titles in the catalogue" are different numbers and
  // are labelled as such.
  const titles = works.reduce((a, w) => a + (w.titles ?? 1), 0);
  const top5 = ranked.slice(0, 5).reduce((a, w) => a + size(w), 0);
  const rest = works.filter((w) => w.rest);
  // A catalogue counted in streams may also carry views of the same work on a video platform. They are
  // a different measure of a different platform, so they get their own column and are never summed
  // into the ranking — shown only when the data has them (as backlinks' DA column is).
  const anyViews = byStreams && works.some((w) => w.views != null);
  const charted = ranked.filter((w) => w.peak != null);
  const best = charted.reduce<(typeof works)[number] | null>(
    (a, w) => (!a || (w.peak ?? 99) < (a.peak ?? 99) ? w : a),
    null,
  );
  const pct = (n: number) => (total ? `${Math.round((100 * n) / total)}%` : "—");
  const kpis: [string, string, string][] = [
    [
      `Catalogue ${unit}`,
      total ? fmt(total) : "—",
      `${ranked.length} titles itemised${rest.length ? ` · ${rest.length} remainder row` : ""}`,
    ],
    ["A day", daily ? fmt(daily) : "—", daily ? "latest day the source reports" : "not reported"],
    [
      "Top five",
      ranked.length >= 5 ? pct(top5) : "—",
      ranked.length >= 5 ? `of all ${unit}` : `only ${ranked.length} titles itemised`,
    ],
    [
      "Titles",
      titles ? fmt(titles) : "—",
      ranked.length === titles ? "all itemised" : `${ranked.length} itemised here`,
    ],
    [
      "Versions",
      versions ? fmt(versions) : "—",
      versions ? `releases of ${fmt(titles)} titles` : "not counted",
    ],
    [
      "Best chart peak",
      best?.peak != null ? `No.\u00A0${best.peak}` : "—",
      best?.peak != null ? `${best.title}${best.chart ? ` · ${best.chart}` : ""}` : "none recorded",
    ],
  ];
  return (
    <section id="i-catalogue" data-module="catalogue" aria-labelledby="icat-h">
      <div className="sec-head">
        <div>
          <span className="eyebrow">Catalogue</span>
          <h2 id="icat-h">What the catalogue earns its attention from</h2>
          <p>
            {txt.intros.catalogue ??
              "The works, how much of the whole a few of them account for, and how far each is split across releases."}
          </p>
        </div>
      </div>

      <div className="tiles kpi mt" data-catalogue-kpis>
        {kpis.map(([l, v, s]) => (
          <div className="tile" key={l}>
            <span className="k">{l}</span>
            <span className="v">{v}</span>
            <span className="d">{s}</span>
          </div>
        ))}
      </div>

      <div className="grid2 fill mt">
        <div className="panel">
          <h3>Every title, ranked</h3>
          <p className="note">
            {`Figures as each source reports them. "Versions" is how many separate releases of the same title the source counted: a title spread over many of them is one work competing with itself.`}
          </p>
          <div className="tablebox mt">
            <table aria-label="Catalogue">
              <thead>
                <tr>
                  <th>Title</th>
                  <th className="num">Year</th>
                  <th className="num">Peak</th>
                  <th className="num">Versions</th>
                  <th className="num">{cap(unit)}</th>
                  <th className="num">Share</th>
                  <th className="num">A day</th>
                  {anyViews ? <th className="num">Video views</th> : null}
                </tr>
              </thead>
              <tbody>
                {!works.length ? (
                  <tr>
                    <td colSpan={anyViews ? 8 : 7}>
                      <Empty title="No works recorded yet">
                        Each title, with its figures and the source that reports them.
                      </Empty>
                    </td>
                  </tr>
                ) : (
                  works.map((w) => (
                    <tr key={w.id}>
                      <td className="acct">
                        {w.title}
                        {w.rest ? <span className="tag">remainder</span> : null}
                        {w.note ? <div className="note">{w.note}</div> : null}
                        <div className="note">{"Source: " + w.source}</div>
                      </td>
                      <td className="num">{w.year ?? "—"}</td>
                      <td className="num">{w.peak != null ? `No.\u00A0${w.peak}` : "—"}</td>
                      <td className="num">{w.versions != null ? fmt(w.versions) : "—"}</td>
                      <td className="num">{size(w) ? fmt(size(w)) : "—"}</td>
                      <td className="num">{size(w) ? pct(size(w)) : "—"}</td>
                      <td className="num">{w.daily != null ? fmt(w.daily) : "—"}</td>
                      {anyViews ? (
                        <td className="num">{w.views != null ? fmt(w.views) : "—"}</td>
                      ) : null}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
        <div className="rail">
          <div className="panel">
            <h3>{`Where the ${unit} are`}</h3>
            <p className="note">
              Itemised titles only; the remainder row is left out of the ranking.
            </p>
            <div className="mt">
              <Bars
                rows={ranked.slice(0, 10).map((w) => ({ k: w.title, v: size(w) }))}
                emptyMsg="No titles with figures yet."
                color="var(--sky)"
              />
            </div>
          </div>
          <div className="panel">
            <h3>How split the catalogue is</h3>
            <div className="tablebox mt">
              <table aria-label="Catalogue concentration">
                <tbody>
                  <tr>
                    <td>Titles itemised here</td>
                    <td className="num">{`${fmt(ranked.length)} of ${fmt(titles)}`}</td>
                  </tr>
                  <tr>
                    <td>{`Top title's share of ${unit}`}</td>
                    <td className="num">{ranked[0] ? pct(size(ranked[0])) : "—"}</td>
                  </tr>
                  <tr>
                    <td>Releases per title</td>
                    <td className="num">
                      {versions && titles ? (versions / titles).toFixed(1) : "—"}
                    </td>
                  </tr>
                  <tr>
                    <td>Charted, of those itemised</td>
                    <td className="num">{`${charted.length} of ${ranked.length}`}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------- samples: who used the catalogue (intelligence view) ---------- */
/**
 * Added in 1.7.0. For a catalogue brand, who sampled the work is an asset register: it is the
 * evidence behind any claim about influence, and the thing a producer programme would be sold on.
 *
 * The register total is deliberately text, and deliberately attributed to the register rather than
 * stated as this dashboard's own count. Rendered only where `samples` has rows.
 */
export function Samples() {
  const { data, txt } = useDash();
  const register = data.samples.find((s) => s.id === "register");
  const pairs = data.samples
    .filter((s) => s !== register && s.track)
    .sort((a, b) => (a.order ?? 99) - (b.order ?? 99) || (b.year ?? 0) - (a.year ?? 0));
  const works = new Set(pairs.map((p) => p.work).filter(Boolean));
  const span = pairs.map((p) => p.year).filter((y): y is number => y != null);
  const byWork: Record<string, number> = {};
  pairs.forEach((p) => p.work && (byWork[p.work] = (byWork[p.work] || 0) + 1));
  const kpis: [string, string, string][] = [
    [
      "Logged on the register",
      register?.logged ?? "—",
      register ? "as the register reports it" : "no register figure recorded",
    ],
    ["Itemised here", fmt(pairs.length), `across ${works.size} works`],
    [
      "Span",
      span.length ? `${Math.min(...span)}–${Math.max(...span)}` : "—",
      span.length ? "years of the itemised uses" : "no years recorded",
    ],
  ];
  return (
    <section id="i-samples" data-module="samples" aria-labelledby="ismp-h">
      <div className="sec-head">
        <div>
          <span className="eyebrow">Source code</span>
          <h2 id="ismp-h">Who built on the catalogue</h2>
          <p>
            {txt.intros.samples ??
              "Recorded uses of the catalogue by other artists, each with the source that records it."}
          </p>
        </div>
      </div>

      <div className="tiles kpi mt" data-samples-kpis>
        {kpis.map(([l, v, s]) => (
          <div className="tile" key={l}>
            <span className="k">{l}</span>
            <span className="v">{v}</span>
            <span className="d">{s}</span>
          </div>
        ))}
      </div>

      <div className="grid2 fill mt">
        <div className="panel">
          <h3>Recorded uses</h3>
          <p className="note">
            {register?.logged
              ? `A register logs ${register.logged}. The rows below are the ones itemised here, not the whole of it.`
              : "The uses itemised here, each with its source."}
          </p>
          <div className="tablebox mt">
            <table aria-label="Recorded uses of the catalogue">
              <thead>
                <tr>
                  <th>Work sampled</th>
                  <th>Used in</th>
                  <th>By</th>
                  <th className="num">Year</th>
                </tr>
              </thead>
              <tbody>
                {!pairs.length ? (
                  <tr>
                    <td colSpan={4}>
                      <Empty title="No recorded uses yet">
                        Each use, with the register or report that records it.
                      </Empty>
                    </td>
                  </tr>
                ) : (
                  pairs.map((p) => (
                    <tr key={p.id}>
                      <td className="acct">{p.work ?? "—"}</td>
                      <td>
                        {p.track}
                        {p.note ? <div className="note">{p.note}</div> : null}
                        <div className="note">{"Source: " + p.source}</div>
                      </td>
                      <td>{p.artist ?? "—"}</td>
                      <td className="num">{p.year ?? "—"}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {register?.source ? (
            <p className="note" style={{ padding: "8px 12px" }}>
              {"Register: " + register.source}
            </p>
          ) : null}
        </div>
        <div className="rail">
          <div className="panel">
            <h3>Most used works</h3>
            <p className="note">Counted from the rows itemised here only.</p>
            <div className="mt">
              <Bars
                rows={Object.entries(byWork)
                  .sort((a, b) => b[1] - a[1])
                  .slice(0, 8)
                  .map(([k, v]) => ({ k, v }))}
                emptyMsg="No recorded uses yet."
                color="var(--sky)"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------- partners: the relationships the brand has (intelligence view) ---------- */
/**
 * Added in 1.7.0. A licensing brand's register of who holds what, of what type, since when.
 *
 * `cultural` rows are associations the brand neither owns nor earns from; they are counted apart from
 * the commercial ones and say so, because a cultural anchor read as a deal is a wrong number under a
 * right-looking label. `proposed` rows carry the same editorial tag the risk register uses.
 */
export function Partners() {
  const { data, txt } = useDash();
  const partners = [...data.partners].sort(
    (a, b) =>
      ["active", "proposed", "past", "cultural"].indexOf(a.status) -
        ["active", "proposed", "past", "cultural"].indexOf(b.status) ||
      (a.order ?? 99) - (b.order ?? 99),
  );
  const n = (s: string) => partners.filter((p) => p.status === s).length;
  const byType: Record<string, number> = {};
  partners.forEach((p) => (byType[p.type] = (byType[p.type] || 0) + 1));
  const kpis: [string, string, string][] = [
    ["Active", fmt(n("active")), "commercial relationships running"],
    ["Past", fmt(n("past")), "ended, kept for the record"],
    ["Cultural", fmt(n("cultural")), n("cultural") ? "association, not a deal" : "none recorded"],
    ["Proposed", fmt(n("proposed")), n("proposed") ? "suggested, not agreed" : "none"],
  ];
  const TONE: Record<string, string> = {
    active: "good",
    past: "",
    cultural: "",
    proposed: "warn",
  };
  return (
    <section id="i-partners" data-module="partners" aria-labelledby="iprt-h">
      <div className="sec-head">
        <div>
          <span className="eyebrow">Partners</span>
          <h2 id="iprt-h">Who holds what</h2>
          <p>
            {txt.intros.partners ??
              "Every relationship the brand has, what it covers, and whether it is running."}
          </p>
        </div>
      </div>

      <div className="tiles kpi mt" data-partners-kpis>
        {kpis.map(([l, v, s]) => (
          <div className="tile" key={l}>
            <span className="k">{l}</span>
            <span className="v">{v}</span>
            <span className="d">{s}</span>
          </div>
        ))}
      </div>

      <div className="grid2 fill mt">
        <div className="panel">
          <h3>The register</h3>
          <p className="note">
            One row per relationship. A partner listed here is not also a product card: one entity,
            one place.
          </p>
          <div className="tablebox mt">
            <table aria-label="Partners">
              <thead>
                <tr>
                  <th>Partner</th>
                  <th>Type</th>
                  <th>Status</th>
                  <th>Since</th>
                  <th>Scope</th>
                </tr>
              </thead>
              <tbody>
                {!partners.length ? (
                  <tr>
                    <td colSpan={5}>
                      <Empty title="No partners recorded yet">
                        Rights holders, licensees, venues and foundations, with what each covers.
                      </Empty>
                    </td>
                  </tr>
                ) : (
                  partners.map((p) => (
                    <tr key={p.id}>
                      <td className="acct">
                        {p.url ? <ExtLink href={p.url}>{p.name}</ExtLink> : p.name}
                      </td>
                      <td>{p.type}</td>
                      <td>
                        <span className={"tag " + TONE[p.status]}>{p.status}</span>
                        {p.status === "proposed" ? (
                          <div className="mt">
                            <BasisTag basis="editorial" what="Proposed" />
                          </div>
                        ) : null}
                      </td>
                      <td>{p.since ?? "—"}</td>
                      <td className="note">
                        {p.scope}
                        <div className="note">{"Source: " + p.source}</div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {n("cultural") ? (
            <p className="note" style={{ padding: "8px 12px" }} data-caveat="cultural-partners">
              Rows marked cultural are associations the brand neither owns nor earns from. They are
              not deals and are never counted as one.
            </p>
          ) : null}
        </div>
        <div className="rail">
          <div className="panel">
            <h3>By type</h3>
            <div className="mt">
              <Bars
                rows={Object.entries(byType)
                  .sort((a, b) => b[1] - a[1])
                  .map(([k, v]) => ({ k, v }))}
                emptyMsg="No partners recorded yet."
                color="var(--sky)"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
