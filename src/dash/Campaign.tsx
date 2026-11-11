import { Fragment, useEffect, useMemo, useRef, useState } from "react";

import { useDash } from "./context";
import { Mark } from "./Dashboard";
import { KINDS, PLAT_ORDER } from "./kinds";
import {
  asset,
  accountLabel,
  cap,
  eng,
  fmt,
  host,
  iso,
  long,
  metricFitsChannel,
  num,
  parse,
  pct,
  safeUrl,
  short,
  shownMetrics,
  span,
  sum,
} from "./lib";
import { Outreach } from "./Modules";
import { ReleaseDesk } from "./Release";
import type { CalEvent, LibraryItem } from "./types";
import {
  ARROW,
  Bars,
  BasisTag,
  CopyButton,
  Empty,
  ExtLink,
  Favicon,
  Seg,
  Status,
  useCopy,
} from "./ui";

export function CampaignView() {
  return (
    <div className="wrap" id="overview">
      <Tabs />
      <Hero />
      <Kpis />
      <ReleaseDesk />
      <Schedule />
      <Library />
      <Social />
      <Investors />
      <Backlinks />
      <Narrative />
      <Intake />
      <Footer />
    </div>
  );
}

/* ---------- tabs + hero ---------- */
export function Tabs() {
  const { data, campaign, setCampaign } = useDash();
  const list = [...data.campaigns].sort(
    (a, b) =>
      (b.current ? 1 : 0) - (a.current ? 1 : 0) ||
      String(b.date || "").localeCompare(String(a.date || "")),
  );
  if (!list.length)
    return (
      <nav className="tabs" aria-label="Campaign">
        <div className="tab" aria-selected="true">
          <small>Campaigns</small>None yet
        </div>
      </nav>
    );
  return (
    <nav className="tabs" aria-label="Campaign" role="tablist">
      {list.map((c) => (
        <button
          key={c.id}
          className="tab"
          role="tab"
          aria-selected={c.id === campaign}
          onClick={() => setCampaign(c.id)}
        >
          <small>
            {c.dateLabel || (c.date ? (c.end ? span(c.date, c.end) : short(c.date)) : "Date TBC")}
          </small>
          {c.short || c.name}
        </button>
      ))}
    </nav>
  );
}

function Hero() {
  const { data, cfg, txt, campaign, weeks, weekState, today } = useDash();
  const H = cfg.hero;
  const c = data.campaigns.find((x) => x.id === campaign);
  const cur = weeks.find((w) => weekState(w) === "now");
  const lifted = !!c?.embargo && Date.parse(c.embargo) <= Date.now();
  const label = !c
    ? "Loading"
    : c.liveLabel && lifted
      ? c.liveLabel
      : cur
        ? `Week ${cur.n} of ${weeks.length} · live`
        : weeks.length && today < weeks[0]!.start
          ? "Starts " + short(weeks[0]!.start)
          : weeks.length
            ? "Complete"
            : c.statusLabel || cap(c.status);
  const u = safeUrl(c?.url);
  return (
    <>
      <div className="hero">
        <div className="copy">
          <div className="k">
            <span className="eyebrow">{c?.kicker || txt.hero.kicker}</span>
            <span className={"pill " + (cur ? "progress" : "planned")}>
              <i />
              {label}
            </span>
          </div>
          <h1>
            {c?.headline || c?.name || txt.hero.headline}
            {c?.headlineTail ? (
              <>
                {" "}
                <em>{c.headlineTail}</em>
              </>
            ) : null}
          </h1>
          <p className="lede">{c?.summary || txt.hero.summary}</p>
          <div className="meta">
            {(
              [
                ["Dates", c?.date && c?.end ? span(c.date, c.end) : null],
                ["Wire", c?.wire],
                ["IR", c?.partner],
              ] as const
            )
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <span key={k}>
                  {k} <b>{v}</b>
                </span>
              ))}
            {u ? (
              <a className="cta" href={u} target="_blank" rel="noopener noreferrer">
                <i>{ARROW}</i>
                {c?.urlLabel || "Open"}
              </a>
            ) : null}
          </div>
        </div>
        <div className="art" aria-label="Headline figures">
          <span className="eyebrow">{H.eyebrow}</span>
          <div className="elements">
            {H.tiles.map((t) => (
              <div className="el" key={t.sym}>
                <span className="z">{t.z}</span>
                <span className="sym">{t.sym}</span>
                <span className="nm">{t.name}</span>
                <span className="q">{t.q}</span>
                <span className="u">{t.u}</span>
              </div>
            ))}
          </div>
          <div className="spec">
            {H.figures.map((f) => (
              <div key={f.l}>
                <b>{f.v}</b>
                <span>{f.l}</span>
              </div>
            ))}
          </div>
          <p className="note">{H.note}</p>
        </div>
      </div>
    </>
  );
}

/* ---------- KPIs ---------- */
function useMetric() {
  const { data, mine } = useDash();
  return (metric: string) =>
    mine(data.metrics)
      .filter((m) => m.metric === metric)
      .map((m) => num(m.value))
      .filter((x): x is number => x != null);
}

function Kpis() {
  const { data, mine, weeks, weekState } = useDash();
  const mFor = useMetric();
  const cur = weeks.find((w) => weekState(w) === "now"),
    done = weeks.filter((w) => weekState(w) === "done").length;
  const posts = mine(data.posts),
    live = posts.filter((p) => p.status === "live");
  const views = live.map((p) => num(p.views)).filter((x): x is number => x != null),
    V = sum(views);
  const pairs = live.filter((p) => num(p.views) && eng(p) != null);
  const erV = pairs.reduce((a, p) => a + (num(p.views) || 0), 0),
    erE = pairs.reduce((a, p) => a + (eng(p) || 0), 0);
  const ir = sum(mFor("site_sessions")),
    al = sum(mFor("alert_signups"));
  const bls = mine(data.backlinks),
    liveBl = bls.filter((b) => b.status === "live");
  return (
    <div className="kpis" aria-label="Campaign totals">
      <div className="kpi">
        <span className="eyebrow">Program week</span>
        <span className="v">
          {cur
            ? String(cur.n)
            : weeks.length
              ? done === weeks.length
                ? String(weeks.length)
                : "0"
              : "—"}
          {weeks.length ? <small> / {weeks.length}</small> : null}
        </span>
        <div className="prog">
          <b
            style={{
              width: weeks.length ? `${(100 * (done + (cur ? 1 : 0))) / weeks.length}%` : 0,
            }}
          />
        </div>
        <span className="s">
          {cur
            ? cur.theme
            : weeks.length
              ? done === weeks.length
                ? "Program complete"
                : "Starts " + short(weeks[0]!.start)
              : "No schedule yet"}
        </span>
      </div>
      <div className="kpi">
        <span className="eyebrow">Posts live</span>
        <span className="v">{posts.length ? live.length : "—"}</span>
        <span className="s">
          {posts.length ? `of ${posts.length} scheduled` : "No posts tracked yet"}
        </span>
      </div>
      <div className="kpi">
        <span className="eyebrow">Views</span>
        <span className="v">{fmt(V)}</span>
        <span className="s">
          {V == null
            ? live.length
              ? "Live; numbers not reported yet"
              : "Awaiting first report"
            : `${views.length} posts reporting`}
        </span>
      </div>
      <div className="kpi">
        <span className="eyebrow">Eng. rate</span>
        <span className="v">{erV ? pct(erE / erV) : "—"}</span>
        <span className="s">Engagements ÷ views, live posts</span>
      </div>
      <div className="kpi">
        <span className="eyebrow">Site visits</span>
        <span className="v">{fmt(ir)}</span>
        <span className="s">
          {ir == null ? "Awaiting site analytics" : `${fmt(al)} alert sign-ups`}
        </span>
      </div>
      <div className="kpi">
        <span className="eyebrow">PR pickups</span>
        <span className="v">{bls.length ? liveBl.length : "—"}</span>
        <span className="s">
          {bls.length
            ? `${new Set(liveBl.map(host).filter(Boolean)).size} domains · ${bls.length - liveBl.length} pending`
            : "None tracked yet"}
        </span>
      </div>
    </div>
  );
}

/* ---------- 12-week schedule ---------- */
const libStatus = (s?: string) => (s === "review" ? "Needs approval" : cap(s));

function Schedule() {
  const { txt, weeks, weekState } = useDash();
  const [picked, setPicked] = useState<number | null>(null);
  const week =
    picked != null && weeks.some((w) => w.n === picked)
      ? picked
      : (
          weeks.find((w) => weekState(w) === "now") ||
          weeks.find((w) => weekState(w) === "next") ||
          weeks[weeks.length - 1]
        )?.n;
  return (
    <section id="schedule" aria-labelledby="sch-h">
      <div className="sec-head">
        <div>
          <span className="eyebrow">Schedule</span>
          <h2 id="sch-h">{weeks.length ? `${weeks.length}-week campaign` : "Campaign schedule"}</h2>
          <p>
            {weeks.length
              ? `${long(weeks[0]!.start)} to ${long(weeks[weeks.length - 1]!.end)}. `
              : ""}
            {txt.intros.schedule}
          </p>
        </div>
      </div>
      <div className="sched">
        <div className="weeks" role="group" aria-label="Weeks">
          {!weeks.length ? (
            <Empty className="panel" style={{ gridColumn: "1/-1" }} title="No schedule yet">
              The weeks appear here once the data loads.
            </Empty>
          ) : (
            weeks.map((w) => {
              const s = weekState(w),
                total = Object.values(w.mix || {}).reduce((a, b) => a + (num(b) || 0), 0);
              return (
                <button
                  key={w.n}
                  className={"wk " + s}
                  type="button"
                  aria-pressed={w.n === week}
                  onClick={() => setPicked(w.n)}
                >
                  <span className="n">
                    <span>{`W${w.n} · ${span(w.start, w.end)}`}</span>
                    {s === "now" ? <b>NOW</b> : s === "done" ? "✓" : ""}
                  </span>
                  <span className="t">{w.theme || ""}</span>
                  {w.tracks?.length ? (
                    <span className="trk">
                      {w.tracks.map((t) => (
                        <span key={t.label}>{t.theme}</span>
                      ))}
                    </span>
                  ) : null}
                  <span className="mix" aria-label={`${total} posts planned`}>
                    {[...Array(Math.min(total, 14))].map((_, i) => (
                      <i key={i} />
                    ))}
                  </span>
                </button>
              );
            })
          )}
        </div>
        {week != null ? <WeekDetail n={week} /> : null}
      </div>
      <div className="grid2 fill" style={{ marginTop: 12 }}>
        <Calendar />
      </div>
    </section>
  );
}

function WeekDetail({ n }: { n: number }) {
  const { data, mine, weeks, weekState, setLibWeek } = useDash();
  const w = weeks.find((x) => x.n === n);
  if (!w) return null;
  const lib = mine(data.library)
    .filter((l) => l.week === w.n)
    .sort(
      (a, b) =>
        String(a.when || "").localeCompare(String(b.when || "")) || (a.order || 0) - (b.order || 0),
    );
  const posts = mine(data.posts).filter((p) => p.week === w.n);
  const mix = Object.entries(w.mix || {}).sort((a, b) => b[1] - a[1]),
    mx = Math.max(1, ...mix.map((m) => m[1]));
  const st = weekState(w);
  return (
    <div className="wdetail" aria-live="polite">
      <div className="panel head">
        <span className="eyebrow">
          {`Week ${w.n} · ${span(w.start, w.end)} · ${st === "now" ? "in progress" : st === "done" ? "done" : "upcoming"}`}
        </span>
        <p className="line">{w.line || w.theme}</p>
        <dl className="facts-dl">
          {(w.tracks || []).map((t) => (
            <Fragment key={t.label}>
              <dt>{t.label}</dt>
              <dd>{t.theme}</dd>
            </Fragment>
          ))}
          <dt>Goal</dt>
          <dd>{w.goal || "—"}</dd>
          <dt>Hero asset</dt>
          <dd>{w.hero || "—"}</dd>
          <dt>Investor action</dt>
          <dd>{w.investor || "—"}</dd>
          <dt>Dates</dt>
          <dd>{(w.anchors || []).length ? w.anchors!.join(" · ") : "None"}</dd>
          <dt>Measure</dt>
          <dd>{w.kpi || "—"}</dd>
        </dl>
      </div>
      <div className="panel">
        <h3>Channel mix</h3>
        <p className="note">{`${posts.length} scheduled posts · ${posts.filter((p) => p.status === "live").length} live`}</p>
        <div className="mixbars">
          {mix.map(([p, c]) => (
            <div className="r" key={p}>
              <span>{p}</span>
              <span className="tr">
                <b style={{ width: `${(100 * c) / mx}%` }} />
              </span>
              <span className="c">{c}</span>
            </div>
          ))}
        </div>
        <h3 style={{ marginTop: 16 }}>Drafted content</h3>
        {lib.length ? (
          <div className="wlist">
            {lib.map((l) => (
              <a key={l.id} href={"#" + l.id} onClick={() => setLibWeek(w.n)}>
                <span className="d">{short(l.when)}</span>
                <span className="tt">{l.title}</span>
                <Status s={l.status} label={libStatus(l.status)} />
              </a>
            ))}
          </div>
        ) : (
          <p className="note mt">No drafts for this week yet.</p>
        )}
      </div>
    </div>
  );
}

/* ---------- calendar ---------- */
const kindOf = (e: CalEvent) => KINDS[e.kind] || KINDS["post"]!;

export function EvCard({ e }: { e: CalEvent }) {
  const k = kindOf(e),
    when = e.end ? `${short(e.date)} – ${short(e.end)}` : short(e.date);
  const u = safeUrl(e.url);
  return (
    <div className={"ev" + (e.tbc ? " tbc" : "")} style={{ "--c": k.c } as React.CSSProperties}>
      <div className="m">{`${k.label} · ${when}${e.tbc ? " · not confirmed" : ""}`}</div>
      <div className="t">{e.title || ""}</div>
      {e.detail ? <div className="d">{e.detail}</div> : null}
      {u ? <ExtLink href={u}>Open link ↗</ExtLink> : null}
    </div>
  );
}

type Seg = { e: CalEvent; s: number; en: number; cl: boolean; cr: boolean; lane: number };

export function Calendar() {
  const { data, mine, today, weekOf } = useDash();
  const evs = mine(data.events);
  const [month, setMonth] = useState(() => {
    const t = parse(today);
    return new Date(t.getFullYear(), t.getMonth(), 1);
  });
  const [sel, setSel] = useState<string | null>(null);
  const y = month.getFullYear(),
    mo = month.getMonth();
  const first = new Date(y, mo, 1),
    last = new Date(y, mo + 1, 0);
  const start = new Date(first);
  start.setDate(1 - ((first.getDay() + 6) % 7));
  const MAXL = 4;

  const rows = [];
  for (let w = 0; w < 6; w++) {
    const ws = new Date(start);
    ws.setDate(start.getDate() + w * 7);
    if (w > 3 && ws > last) break;
    const days = [...Array(7)].map((_, i) => {
      const d = new Date(ws);
      d.setDate(ws.getDate() + i);
      return d;
    });
    const k0 = iso(days[0]!),
      k6 = iso(days[6]!);
    const segs: Seg[] = evs
      .filter(
        (e) => e.date && e.date <= k6 && (e.end || e.date) >= k0 && !(e.kind === "watch" && e.end),
      )
      .map((e) => {
        const s = e.date < k0 ? 0 : Math.round((+parse(e.date) - +days[0]!) / 864e5);
        const en =
          (e.end || e.date) > k6 ? 6 : Math.round((+parse(e.end || e.date) - +days[0]!) / 864e5);
        return { e, s, en, cl: e.date < k0, cr: (e.end || e.date) > k6, lane: 0 };
      })
      .sort((a, b) => a.s - b.s || b.en - b.s - (a.en - a.s));
    const lanes: boolean[][] = [],
      hidden = Array(7).fill(0) as number[];
    for (const g of segs) {
      let l = 0;
      while (lanes[l] && lanes[l]!.slice(g.s, g.en + 1).some(Boolean)) l++;
      if (l >= MAXL) {
        for (let i = g.s; i <= g.en; i++) hidden[i]!++;
        g.lane = -1;
        continue;
      }
      const lane = (lanes[l] = lanes[l] || Array(7).fill(false));
      for (let i = g.s; i <= g.en; i++) lane[i] = true;
      g.lane = l;
    }
    const nL = lanes.length,
      hasMore = hidden.some(Boolean);
    const pw = weekOf(k0);
    rows.push(
      <div
        key={k0}
        className="week"
        style={{
          gridTemplateRows: `32px repeat(${nL}, 22px)${hasMore ? " 18px" : ""} minmax(0, 1fr)`,
        }}
      >
        {days.map((d, i) => {
          const key = iso(d),
            n = segs.filter((g) => g.s <= i && g.en >= i).length;
          return (
            <button
              key={key}
              className={
                "cell" +
                (d.getMonth() !== mo ? " out" : "") +
                (key === today ? " today" : "") +
                (key === sel ? " sel" : "")
              }
              style={{ gridColumn: i + 1 }}
              aria-label={d.toDateString() + (n ? `, ${n} item${n > 1 ? "s" : ""}` : "")}
              onClick={() => setSel(key)}
            >
              <span className="n">{d.getDate()}</span>
            </button>
          );
        })}
        {pw ? (
          <span className="wtag" style={{ gridColumn: 7, gridRow: 1 }}>
            W{pw.n}
          </span>
        ) : null}
        {segs
          .filter((g) => g.lane >= 0)
          .map((g) => {
            const e = g.e,
              k = kindOf(e),
              one = g.s === g.en && !e.end;
            return (
              <button
                key={e.id}
                className={
                  "evbar" +
                  (one ? " one" : "") +
                  (e.tbc ? " tbc" : "") +
                  (g.cl ? " cl" : "") +
                  (g.cr ? " cr" : "")
                }
                style={
                  {
                    "--c": k.c,
                    gridRow: g.lane + 2,
                    gridColumn: `${g.s + 1} / ${g.en + 2}`,
                  } as React.CSSProperties
                }
                title={`${e.title}${e.tbc ? " (not confirmed)" : ""}`}
                onClick={() => setSel(iso(days[g.s]!))}
              >
                <span>{e.title || ""}</span>
              </button>
            );
          })}
        {hidden.map((c, i) =>
          c ? (
            <button
              key={"m" + i}
              className="more"
              style={{ gridRow: nL + 2, gridColumn: i + 1 }}
              onClick={() => setSel(iso(days[i]!))}
            >
              +{c} more
            </button>
          ) : null,
        )}
      </div>,
    );
  }
  const inMonth = evs
    .filter((e) => e.date && parse(e.end || e.date) >= first && parse(e.date) <= last)
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));

  return (
    <>
      <div className="panel">
        <div className="cal-bar">
          <h3>{month.toLocaleString("en-US", { month: "long", year: "numeric" })}</h3>
          <button
            className="btn"
            type="button"
            aria-label="Previous month"
            onClick={() => setMonth(new Date(y, mo - 1, 1))}
          >
            ‹
          </button>
          <button
            className="btn"
            type="button"
            onClick={() => {
              const t = parse(today);
              setMonth(new Date(t.getFullYear(), t.getMonth(), 1));
              setSel(today);
            }}
          >
            Today
          </button>
          <button
            className="btn"
            type="button"
            aria-label="Next month"
            onClick={() => setMonth(new Date(y, mo + 1, 1))}
          >
            ›
          </button>
        </div>
        <div className="dow">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
            <span key={d}>{d}</span>
          ))}
        </div>
        <div className="cal-grid">{rows}</div>
        <div className="cal-list">
          {inMonth.length ? (
            inMonth.map((e) => <EvCard key={e.id} e={e} />)
          ) : (
            <Empty>Nothing scheduled this month.</Empty>
          )}
        </div>
        <div className="legend">
          {Object.values(KINDS).map((k) => (
            <span key={k.label}>
              <i style={{ "--c": k.c } as React.CSSProperties} />
              {k.label}
            </span>
          ))}
          <span>
            <i className="dash" />
            Not confirmed
          </span>
        </div>
      </div>
      <Agenda sel={sel} clear={() => setSel(null)} />
    </>
  );
}

function Agenda({ sel, clear }: { sel: string | null; clear: () => void }) {
  const { data, mine, today } = useDash();
  if (sel) {
    const evs = mine(data.events)
      .filter((e) => e.date && sel >= e.date && sel <= (e.end || e.date))
      .sort(
        (a, b) => (b.end ? 1 : 0) - (a.end ? 1 : 0) || String(a.date).localeCompare(String(b.date)),
      );
    return (
      <div className="panel agenda" aria-live="polite">
        <h4>
          {parse(sel).toLocaleDateString("en-US", {
            weekday: "long",
            month: "long",
            day: "numeric",
          })}
        </h4>
        {!evs.length ? <Empty>Nothing scheduled this day.</Empty> : null}
        {evs.map((e) => (
          <EvCard key={e.id} e={e} />
        ))}
        <button className="btn" type="button" onClick={clear}>
          Show the next two weeks
        </button>
      </div>
    );
  }
  const t = parse(today),
    end = new Date(t);
  end.setDate(t.getDate() + 14);
  const up = mine(data.events)
    .filter(
      (e) => e.date && parse(e.end || e.date) >= t && parse(e.date) <= end && e.kind !== "report",
    )
    .sort((x, y) => String(x.date).localeCompare(String(y.date)));
  return (
    <div className="panel agenda" aria-live="polite">
      <h4>Next two weeks</h4>
      {!up.length ? <Empty>Nothing scheduled in the next two weeks.</Empty> : null}
      {up.map((e) => (
        <EvCard key={e.id} e={e} />
      ))}
    </div>
  );
}

/* ---------- content library ---------- */
function Library() {
  const { data, txt, mine, weeks, weekState, libWeek, setLibWeek } = useDash();
  const all = mine(data.library);
  const cur = weeks.find((w) => weekState(w) === "now");
  const lw = libWeek ?? (weeks.length ? (cur ? cur.n : "All") : "All");
  // A link to a draft can switch the week filter; scroll once the card exists.
  useEffect(() => {
    const id = location.hash.slice(1);
    if (id && all.some((l) => l.id === id))
      document.getElementById(id)?.scrollIntoView({ block: "start" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lw]);
  const rows = all
    .filter((l) => lw === "All" || l.week === lw)
    .sort(
      (a, b) =>
        (a.week || 0) - (b.week || 0) ||
        String(a.when || "").localeCompare(String(b.when || "")) ||
        (a.order || 0) - (b.order || 0),
    );
  return (
    <section id="content" aria-labelledby="ct-h">
      <div className="sec-head">
        <div>
          <span className="eyebrow">Ready to post</span>
          <h2 id="ct-h">Content library</h2>
          <p>{txt.intros.library}</p>
        </div>
      </div>
      <div className="filters">
        <Seg<number | "All">
          label="Week"
          value={lw}
          onChange={setLibWeek}
          options={[
            { v: "All" as const, l: `All (${all.length})` },
            ...weeks.map((w) => ({ v: w.n, l: `W${w.n}`, title: w.theme })),
          ]}
        />
      </div>
      <div className="lib">
        {!rows.length ? (
          <Empty className="panel" style={{ gridColumn: "1/-1" }} title="No drafts for this week">
            Drafts appear here once they are written.
          </Empty>
        ) : (
          rows.map((l) => <LibCard key={l.id} l={l} />)
        )}
      </div>
    </section>
  );
}

/** One block of post copy with its own copy button. */
function CopyBlock({ text, label }: { text: string; label: string }) {
  const pre = useRef<HTMLPreElement>(null);
  const copy = useCopy();
  return (
    <>
      <pre ref={pre}>{text}</pre>
      <div>
        <button className="btn primary" type="button" onClick={() => copy(text, pre.current)}>
          {label}
        </button>
      </div>
    </>
  );
}

function LibCard({ l }: { l: LibraryItem }) {
  const plats = Array.isArray(l.platforms) ? l.platforms : [l.platforms].filter(Boolean);
  return (
    <article className="card" id={l.id}>
      <div className="row">
        <span className="tag">W{l.week || "?"}</span>
        {plats.map((p) => (
          <span className="plat" key={p}>
            {p}
          </span>
        ))}
        {l.pillar ? <span className="note">{l.pillar}</span> : null}
        <Status s={l.status} label={libStatus(l.status)} />
      </div>
      <h3>{l.title || ""}</h3>
      {l.image ? <img src={asset(l.image)} alt="" loading="lazy" /> : null}
      {l.versions?.length ? (
        l.versions.map((v) => (
          <CopyBlock key={v.label} text={v.copy} label={`Copy ${v.label} post`} />
        ))
      ) : (
        <CopyBlock text={l.copy || ""} label="Copy post" />
      )}
      {l.flags && l.flags.length ? (
        <ul className="flags">
          {l.flags.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
      ) : null}
      <div className="src">
        <b>Source: </b>
        {l.source || "—"}
        {l.when ? <span> · Post {short(l.when)}</span> : null}
      </div>
    </article>
  );
}

/* ---------- channels + posts ---------- */
function Social() {
  const { data, txt, mine, weeks, weekState, setLibWeek } = useDash();
  const all = mine(data.posts);
  const plats = PLAT_ORDER.filter((p) => all.some((x) => x.platform === p));
  const [platRaw, setPlat] = useState("All");
  const plat = platRaw !== "All" && !plats.includes(platRaw) ? "All" : platRaw;
  // Wide screens start on all weeks (the table fills the height of the charts beside it and scrolls);
  // phones, where the table stacks in full, start on the current week as COPR does.
  const [postWeek, setPostWeek] = useState<number | "All">(() =>
    matchMedia("(min-width: 1021px)").matches
      ? "All"
      : (weeks.find((w) => weekState(w) === "now")?.n ?? "All"),
  );
  const rows = all
    .filter(
      (p) => (plat === "All" || p.platform === plat) && (postWeek === "All" || p.week === postWeek),
    )
    .sort(
      (a, b) =>
        String(a.date || "").localeCompare(String(b.date || "")) ||
        PLAT_ORDER.indexOf(a.platform || "") - PLAT_ORDER.indexOf(b.platform || ""),
    );
  const engBy: Record<string, number> = {};
  all
    .filter((p) => p.status === "live" && eng(p) != null)
    .forEach(
      (p) => (engBy[p.platform || "Other"] = (engBy[p.platform || "Other"] || 0) + (eng(p) || 0)),
    );
  const stCount: Record<string, number> = {};
  all.forEach((p) => (stCount[p.status || "planned"] = (stCount[p.status || "planned"] || 0) + 1));
  const stat = Object.entries(stCount).sort((a, b) => b[1] - a[1]);
  const byAcct: Record<string, number> = {};
  all
    .filter((p) => p.status === "live" && num(p.views) != null)
    .forEach((p) => {
      const k = `${p.account} · ${p.platform}`;
      byAcct[k] = (byAcct[k] || 0) + (num(p.views) || 0);
    });
  return (
    <section id="social" aria-labelledby="soc-h">
      <div className="sec-head">
        <div>
          <span className="eyebrow">Distribution</span>
          <h2 id="soc-h">Social connectivity</h2>
          <p>{txt.intros.social}</p>
        </div>
      </div>
      <Channels />
      <div className="sec-head" style={{ marginTop: 20, marginBottom: 10 }}>
        <div>
          <h3>Posts</h3>
        </div>
        <div className="filters">
          <Seg<number | "All">
            label="Week"
            value={postWeek}
            onChange={setPostWeek}
            hidden={!weeks.length}
            options={[
              { v: "All" as const, l: "All weeks" },
              ...weeks.map((w) => ({ v: w.n, l: "W" + w.n })),
            ]}
          />
          <Seg
            label="Platform"
            value={plat}
            onChange={setPlat}
            hidden={plats.length < 2}
            options={["All", ...plats].map((p) => ({ v: p, l: p }))}
          />
        </div>
      </div>
      <div className="grid2 fill">
        <div className="tablebox">
          <table aria-label="Social posts">
            <thead>
              <tr>
                <th>Date</th>
                <th>Platform</th>
                <th>Account and post</th>
                <th className="num">Views</th>
                <th className="num">Eng.</th>
                <th className="num">Rate</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {!rows.length ? (
                <tr>
                  <td colSpan={7}>
                    <Empty title="No posts for this filter">
                      Send post links and numbers once posts are live, and they appear here.
                    </Empty>
                  </td>
                </tr>
              ) : (
                rows.map((p) => {
                  const u = safeUrl(p.url),
                    v = num(p.views),
                    e = eng(p);
                  return (
                    <tr key={p.id}>
                      <td className="tnum" style={{ whiteSpace: "nowrap" }}>
                        {short(p.date)}
                      </td>
                      <td>
                        <span className="plat">{p.platform || "—"}</span>
                      </td>
                      <td>
                        <div className="acct">
                          {u ? <ExtLink href={u}>{p.account || "Post"}</ExtLink> : p.account || "—"}
                        </div>
                        {p.item ? (
                          <div className="note">
                            {p.library ? (
                              <a
                                href={"#" + p.library}
                                onClick={() => p.week && setLibWeek(p.week)}
                              >
                                {p.item}
                              </a>
                            ) : (
                              p.item
                            )}
                          </div>
                        ) : null}
                        {p.paid ? <span className="tag warn">Paid · disclosed</span> : null}
                      </td>
                      <td className="num">{fmt(v)}</td>
                      <td className="num">{fmt(e)}</td>
                      <td className="num">{v && e != null ? pct(e / v) : "—"}</td>
                      <td>
                        <Status s={p.status} />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <div className="rail">
          <div className="panel">
            <h3>Views by account</h3>
            <p className="note">Live posts with reported views.</p>
            <div className="chart mt">
              <Bars
                rows={Object.entries(byAcct)
                  .map(([k, v]) => ({ k, v }))
                  .sort((a, b) => b.v - a.v)
                  .slice(0, 10)}
                emptyMsg={
                  all.length
                    ? "View counts arrive with the first weekly report."
                    : "Posts appear here once they are tracked."
                }
                color="var(--sky)"
              />
            </div>
          </div>
          <div className="panel">
            <h3>Engagements by platform</h3>
            <p className="note">Likes, reposts, replies and clicks on live posts.</p>
            <div className="chart mt">
              <Bars
                rows={Object.entries(engBy)
                  .map(([k, v]) => ({ k, v }))
                  .sort((a, b) => b.v - a.v)}
                emptyMsg="Engagements arrive with the first weekly report."
                color="var(--k-video)"
              />
            </div>
          </div>
          <div className="panel">
            <h3>Posts by status</h3>
            <p className="note">{`All ${all.length} posts in this campaign.`}</p>
            <div className="mixbars">
              {stat.map(([k, n]) => (
                <div className="r" key={k}>
                  <span>{cap(k)}</span>
                  <span className="tr">
                    <b style={{ width: `${(100 * n) / Math.max(1, ...stat.map((x) => x[1]))}%` }} />
                  </span>
                  <span className="c">{n}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Channels() {
  const { data } = useDash();
  const rows = [...data.channels].sort((a, b) => (a.order || 0) - (b.order || 0));
  if (!rows.length)
    return (
      <div className="chans">
        <Empty className="panel" style={{ gridColumn: "1/-1" }} title="No channels yet" />
      </div>
    );
  const readings = data.metrics.filter((m) => m.metric === "followers" && num(m.value) != null);
  // The newest reading that belongs to this channel: platform and account, never account alone.
  const latestFor = (c: (typeof rows)[number]) =>
    readings
      .filter((m) => metricFitsChannel(m, c, data.channels))
      .reduce<(typeof readings)[number] | undefined>(
        (a, m) => (!a || m.date > a.date ? m : a),
        undefined,
      );
  return (
    <div className="chans">
      {rows.map((c) => {
        const u = safeUrl(c.url),
          f = latestFor(c),
          fv = f ? num(f.value) : num(c.followers);
        const sch = c.scheduler || "not-connected";
        return (
          <div className="chan" key={c.id}>
            <div className="top2">
              <span className="plat">{c.platform || "—"}</span>
              {c.verified === "verify" ? (
                <span className="tag warn">Confirm</span>
              ) : (
                <span className="tag good">Official</span>
              )}
            </div>
            <div className="acct">
              <Favicon domain={host({ url: c.url })} />
              {u ? <ExtLink href={u}>{c.account}</ExtLink> : c.account}
            </div>
            <div className="role">{c.role || ""}</div>
            {c.note ? <div className="note">{c.note}</div> : null}
            <div className="note">{c.cadence || ""}</div>
            <div className="row">
              <Status
                s={sch}
                label={
                  sch === "connected"
                    ? "Scheduler connected"
                    : sch === "n/a"
                      ? "Posts by hand"
                      : "Scheduler not connected"
                }
              />
              <span>
                <b>{fv == null ? "—" : fmt(fv)}</b> followers
                {f ? ` · ${short(f.date)}` : c.followersDate ? ` · ${short(c.followersDate)}` : ""}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ---------- investors ---------- */
function Investors() {
  const { txt } = useDash();
  return (
    <section id="investors" aria-labelledby="inv-h">
      <div className="sec-head">
        <div>
          <span className="eyebrow">Investor engagement</span>
          <h2 id="inv-h">From a post to an IR subscriber</h2>
          <p>{txt.intros.investors}</p>
        </div>
      </div>
      <div className="panel">
        <h3>Touchpoints</h3>
        <div className="tablebox mt">
          <table aria-label="Investor touchpoints">
            <thead>
              <tr>
                <th>Week</th>
                <th>Touchpoint</th>
                <th>What it does</th>
                <th>Owner</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {txt.touch.map(([w, t, d, o, s]) => (
                <tr key={t}>
                  <td className="tnum" style={{ whiteSpace: "nowrap" }}>
                    W{w}
                  </td>
                  <td className="acct">{t}</td>
                  <td>{d}</td>
                  <td className="note">{o}</td>
                  <td>
                    <Status s={s} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div className="grid2 fill mt">
        <div className="panel">
          <h3>Investor funnel</h3>
          <p className="note">
            This campaign, all platforms. Stages without a reported number stay empty.
          </p>
          <Funnel />
        </div>
        <div className="rail">
          <div className="panel">
            <h3>Link builder</h3>
            <p className="note">
              Every link in a post gets tags so its visits show up in the funnel. Paste the result
              into the post.
            </p>
            <LinkBuilder />
          </div>
          <ClicksBy />
        </div>
      </div>
      <div className="grid2 even fill mt">
        <div className="panel">
          <h3>Investor FAQ</h3>
          <p className="note">
            Approved answers for replies, the AMA and the FAQ page. Sourced; update when the
            technical report is filed.
          </p>
          <div className="faq mt">
            {txt.faq.map(([q, a, s]) => (
              <details key={q}>
                <summary>{q}</summary>
                <p>{a}</p>
                <div className="src">Source: {s}</div>
              </details>
            ))}
          </div>
        </div>
        <div className="panel">
          <h3>Audience</h3>
          <p className="note">
            Followers per account, first reading to latest. Send a weekly reading per account
            (metric: followers).
          </p>
          <Audience />
        </div>
      </div>
    </section>
  );
}

/** Link clicks per platform from live posts: where the tagged links get used. */
function ClicksBy() {
  const { data, mine } = useDash();
  const by: Record<string, number> = {};
  mine(data.posts)
    .filter((p) => p.status === "live" && num(p.clicks) != null)
    .forEach(
      (p) => (by[p.platform || "Other"] = (by[p.platform || "Other"] || 0) + (num(p.clicks) || 0)),
    );
  return (
    <div className="panel">
      <h3>Link clicks by platform</h3>
      <p className="note">Clicks on live posts, as each platform reports them.</p>
      <div className="chart mt">
        <Bars
          rows={Object.entries(by)
            .map(([k, v]) => ({ k, v }))
            .sort((a, b) => b.v - a.v)}
          emptyMsg="Clicks arrive with the first weekly report."
          color="var(--k-investor)"
        />
      </div>
    </div>
  );
}

function Funnel() {
  const { data, cfg, mine } = useDash();
  const mFor = useMetric();
  const live = mine(data.posts).filter((p) => p.status === "live");
  const nums = (a: (number | null)[]) => a.filter((x): x is number => x != null);
  const views = sum(nums(live.map((p) => num(p.views))));
  const engs = sum(nums(live.map(eng)));
  const clicks = sum([...nums(live.map((p) => num(p.clicks))), ...mFor("link_clicks")]);
  const steps: [string, string, number | null][] = [
    ["Views", "Live posts", views],
    ["Engagements", "Likes, reposts, replies, clicks", engs],
    ["Link clicks", "Tagged links", clicks],
    ...cfg.funnel.map(([l, s, m]): [string, string, number | null] => [l, s, sum(mFor(m))]),
  ];
  const max = Math.max(1, ...steps.map((s) => s[2] || 0)),
    anyData = steps.some((s) => s[2] != null);
  return (
    <div className="funnel mt">
      {steps.map(([lab, sub, v], i) => {
        const w = v ? Math.max(1.5, (100 * Math.log10(v + 1)) / Math.log10(max + 1)) : 0; // log scale keeps small stages visible
        const prev = i > 0 && i < steps.length - 1 ? steps[i - 1]![2] : null;
        return (
          <div className="fstep" key={lab}>
            <div className="lab">
              {lab}
              <small>{sub}</small>
            </div>
            <div className="tr">
              <b style={{ width: `${w}%` }} />
            </div>
            <div className="val">{fmt(v)}</div>
            {prev && v != null ? (
              <div className="conv">{`${pct(v / prev)} of ${steps[i - 1]![0].toLowerCase()}`}</div>
            ) : null}
          </div>
        );
      })}
      <div className="tiles" style={{ gridTemplateColumns: "repeat(3,minmax(0,1fr))" }}>
        {(
          [
            ["Click-through", 2, 0, "Link clicks ÷ views"],
            ["Click to visit", 3, 2, "Site visits ÷ link clicks"],
            ["Visit to sign-up", 4, 3, "Sign-ups ÷ site visits"],
          ] as const
        ).map(([l, a, b, c]) => {
          const x = steps[a]?.[2],
            y = steps[b]?.[2];
          return (
            <div className="tile" key={l}>
              <span className="v">{x != null && y ? pct(x / y) : "—"}</span>
              <span className="d">{l}</span>
              <span className="c">{c}</span>
            </div>
          );
        })}
      </div>
      <p className="note">
        {anyData
          ? "Bar lengths use a log scale so small stages stay visible."
          : "No numbers reported yet. The first weekly report fills this in."}
      </p>
    </div>
  );
}

function LinkBuilder() {
  const { data, cfg, campaign } = useDash();
  const L = cfg.links,
    pre = cfg.key + "-";
  const outRef = useRef<HTMLElement>(null);
  const list = [...data.campaigns].sort((a, b) => (b.current ? 1 : 0) - (a.current ? 1 : 0));
  const [base, setBase] = useState(L.destinations[0]?.url ?? "");
  const [src, setSrc] = useState(L.sources[0] ?? "");
  const [med, setMed] = useState(L.mediums[0] ?? "");
  const [campPick, setCamp] = useState<string | null>(null);
  const [post, setPost] = useState("c01");
  const camp = campPick && list.some((c) => pre + c.id === campPick) ? campPick : pre + campaign;
  const out = useMemo(() => {
    const p = post
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, "-")
      .replace(/^-|-$/g, "");
    const q = new URLSearchParams({
      utm_source: src,
      utm_medium: med,
      utm_campaign: camp || cfg.key,
    });
    if (p) q.set("utm_content", p);
    return base + (base.includes("?") ? "&" : "?") + q.toString();
  }, [base, src, med, camp, post, cfg.key]);
  return (
    <>
      <form className="form mt" onSubmit={(e) => e.preventDefault()}>
        <label className="full" htmlFor="u-base">
          Destination
          <select id="u-base" value={base} onChange={(e) => setBase(e.target.value)}>
            {L.destinations.map((d) => (
              <option key={d.url} value={d.url}>
                {d.label}
              </option>
            ))}
          </select>
        </label>
        <label htmlFor="u-src">
          Platform
          <select id="u-src" value={src} onChange={(e) => setSrc(e.target.value)}>
            {L.sources.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        </label>
        <label htmlFor="u-med">
          Type
          <select id="u-med" value={med} onChange={(e) => setMed(e.target.value)}>
            {L.mediums.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        </label>
        <label htmlFor="u-camp">
          Campaign
          <select id="u-camp" value={camp} onChange={(e) => setCamp(e.target.value)}>
            {list.map((c) => (
              <option key={c.id} value={pre + c.id}>
                {c.short || c.name}
              </option>
            ))}
          </select>
        </label>
        <label htmlFor="u-post">
          Post ID
          <input
            id="u-post"
            value={post}
            onChange={(e) => setPost(e.target.value)}
            autoComplete="off"
            spellCheck={false}
          />
        </label>
      </form>
      <div className="out">
        <code ref={outRef}>{out}</code>
        <CopyButton primary label="Copy" text={() => out} target={() => outRef.current} />
      </div>
    </>
  );
}

function OtherMetrics() {
  const { data, cfg } = useDash();
  const shown = shownMetrics(cfg.funnel);
  const latest = new Map<string, (typeof data.metrics)[number]>();
  for (const m of data.metrics) {
    if (shown.has(m.metric)) continue;
    const k = `${m.metric}|${accountLabel(m)}`,
      was = latest.get(k);
    if (!was || m.date > was.date) latest.set(k, m);
  }
  const rows = [...latest.values()].sort(
    (a, b) => a.metric.localeCompare(b.metric) || accountLabel(a).localeCompare(accountLabel(b)),
  );
  if (!rows.length) return null;
  return (
    <div className="tablebox mt" data-module="other-metrics">
      <table aria-label="Other recorded metrics">
        <thead>
          <tr>
            <th>Other recorded metrics</th>
            <th>Account</th>
            <th className="num">Latest</th>
            <th>Date</th>
            <th>Source</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((m) => (
            <tr key={m.id}>
              <td className="acct">{cap(m.metric.replace(/_/g, " "))}</td>
              <td className="note">{accountLabel(m) || "—"}</td>
              <td className="num">
                {num(m.value) != null ? fmt(num(m.value)) : String(m.value ?? "—")}
              </td>
              <td className="note tnum">{short(m.date)}</td>
              <td className="note">{m.source || "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Audience() {
  const { data } = useDash();
  const by: Record<string, { date: string; value: number }[]> = {};
  // One series per account and platform: a handle shared by two platforms is two audiences.
  data.metrics
    .filter((m) => m.metric === "followers" && num(m.value) != null && m.account)
    .forEach((m) => {
      const k = accountLabel(m);
      (by[k] = by[k] || []).push({ date: m.date, value: num(m.value)! });
    });
  const accts = Object.keys(by).sort();
  if (!accts.length)
    return (
      <>
        <div className="aud mt">
          <Empty title="No follower readings yet">
            The first weekly reading sets the baseline for each channel.
          </Empty>
        </div>
        <OtherMetrics />
      </>
    );
  return (
    <>
      <div className="aud mt">
        {accts.map((a) => {
          const rows = by[a]!.sort((x, y) => String(x.date).localeCompare(String(y.date))),
            vals = rows.map((r) => r.value);
          const f = vals[0]!,
            l = vals[vals.length - 1]!,
            d = l - f;
          const mn = Math.min(...vals),
            mx = Math.max(...vals),
            sp2 = mx - mn || 1;
          return (
            <div className="a" key={a}>
              <span className="eyebrow">{a}</span>
              <span className="v">{fmt(l)}</span>
              {vals.length > 1 ? (
                <span className={"d" + (d < 0 ? " neg" : "")}>
                  {`${d < 0 ? "−" : "+"}${fmt(Math.abs(d))} (${f ? pct(Math.abs(d) / f) : "—"}) since ${short(rows[0]!.date)}`}
                </span>
              ) : (
                <span className="note">First reading {short(rows[0]!.date)}</span>
              )}
              <svg viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true">
                {vals.length > 1 ? (
                  <polyline
                    points={vals
                      .map(
                        (v, i) => `${(i / (vals.length - 1)) * 100},${27 - ((v - mn) / sp2) * 24}`,
                      )
                      .join(" ")}
                    fill="none"
                    stroke="var(--sky)"
                    strokeWidth="2"
                    vectorEffect="non-scaling-stroke"
                  />
                ) : null}
              </svg>
            </div>
          );
        })}
      </div>
      <OtherMetrics />
    </>
  );
}

/* ---------- backlinks ---------- */
const BL_TYPES: Record<string, string> = {
  wire: "Wire",
  syndication: "Syndication",
  "finance-portal": "Finance portal",
  news: "News",
  trade: "Trade press",
  research: "Research",
  filing: "SEC filing",
  owned: "Owned",
  editorial: "Editorial",
  sponsored: "Sponsored",
};

function Backlinks() {
  const { data, txt, mine } = useDash();
  const all = mine(data.backlinks).sort(
    (a, b) =>
      String(b.date || "").localeCompare(String(a.date || "")) ||
      String(a.type).localeCompare(String(b.type)),
  );
  const live = all.filter((b) => b.status === "live");
  // Domain authority shows as a column only when the data has it (old SNES backlinks).
  const hasDa = all.some((b) => b.da != null);
  const byType: Record<string, number> = {};
  all
    .filter((b) => b.status === "live")
    .forEach((b) => {
      const k = BL_TYPES[b.type || ""] || b.type || "Other";
      byType[k] = (byType[k] || 0) + 1;
    });
  return (
    <section id="backlinks" aria-labelledby="bl-h">
      <div className="sec-head">
        <div>
          <span className="eyebrow">Earned and owned media</span>
          <h2 id="bl-h">PR pickups</h2>
          <p>{txt.intros.backlinks}</p>
        </div>
      </div>
      <div className="grid2 fill">
        <div className="tablebox">
          <table aria-label="PR pickups">
            <thead>
              <tr>
                <th>Date</th>
                <th>Outlet</th>
                <th>Type</th>
                {hasDa ? <th className="num">DA</th> : null}
                <th>Link</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {!all.length ? (
                <tr>
                  <td colSpan={5}>
                    <Empty title="No pickups tracked yet">
                      Pickups appear after each release and the T+3 sweep.
                    </Empty>
                  </td>
                </tr>
              ) : (
                all.map((b) => {
                  const u = safeUrl(b.url),
                    hs = host(b);
                  return (
                    <tr key={b.id}>
                      <td style={{ whiteSpace: "nowrap" }}>{short(b.date)}</td>
                      <td>
                        <div className="acct">{b.outlet || hs || "—"}</div>
                        {b.note ? <div className="note">{b.note}</div> : null}
                        {b.sponsored ? <span className="tag warn">Sponsored</span> : null}
                      </td>
                      <td>
                        <span className="plat">{BL_TYPES[b.type || ""] || b.type || "—"}</span>
                      </td>
                      {hasDa ? <td className="num">{b.da ?? "—"}</td> : null}
                      <td>
                        {u ? (
                          <>
                            <Favicon domain={hs} />
                            <ExtLink href={u}>{hs || "Link"}</ExtLink>
                          </>
                        ) : (
                          <span className="note">Link pending</span>
                        )}
                      </td>
                      <td>
                        <Status s={b.status} />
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
            {(
              [
                [String(live.length), "Live pickups", `${all.length - live.length} pending`],
                [
                  String(new Set(live.map(host).filter(Boolean)).size),
                  "Domains",
                  "Distinct sites carrying it",
                ],
                [
                  String(all.filter((b) => b.type === "syndication" || b.type === "wire").length),
                  "Wire and syndication",
                  "Republication, not coverage",
                ],
                [
                  String(all.filter((b) => b.sponsored).length),
                  "Sponsored",
                  "Labelled on the page",
                ],
              ] as const
            ).map(([v, d, c]) => (
              <div className="tile" key={d}>
                <span className="v">{v}</span>
                <span className="d">{d}</span>
                <span className="c">{c}</span>
              </div>
            ))}
          </div>
          <div className="panel">
            <h3>Live pickups by type</h3>
            <div className="chart mt">
              <Bars
                rows={Object.entries(byType)
                  .map(([k, v]) => ({ k, v }))
                  .sort((a, b) => b.v - a.v)}
                emptyMsg="Live pickups are counted here by type."
                color="var(--solid)"
              />
            </div>
          </div>
        </div>
      </div>
      <Outreach />
    </section>
  );
}

/* ---------- narrative (copy from src/dashboard.content.ts) ---------- */
function Narrative() {
  const { cfg, txt } = useDash();
  const disc = useRef<HTMLDivElement>(null);
  const V = txt.verdict;
  return (
    <section id="narrative" aria-labelledby="nar-h">
      <div className="sec-head">
        <div>
          <span className="eyebrow">Story and guardrails</span>
          <h2 id="nar-h">The narrative</h2>
          <p>{txt.intros.narrative}</p>
        </div>
      </div>
      <div className="pb">
        <div className="panel">
          <h3>The story</h3>
          {txt.story.paragraphs.map((p) => (
            <p key={p}>{p}</p>
          ))}
          <p>
            The program tells that story in {txt.story.quoteBy} own words:{" "}
            <b>"{txt.story.quote}"</b> Every investor post sits on the first rung of the path below
            and says so.
          </p>
          <div className="phases mt">
            {txt.story.phases.map((ph) => (
              <div key={ph.t}>
                <span className="eyebrow">{ph.when}</span>
                <b>{ph.t}</b>
                <span>{ph.d}</span>
              </div>
            ))}
          </div>
          <p className="note mt">{txt.story.sources}</p>
        </div>
        <div className="panel">
          <h3>Message pillars</h3>
          <div className="pillars">
            {txt.pillars.map((p, i) => (
              <div className="pillar" key={p.t}>
                <span className="no">{`PILLAR ${i + 1} · ${p.who.toUpperCase()}`}</span>
                <h4>
                  {p.t} <BasisTag basis={p.basis} what="Proposed" />
                </h4>
                <p className="say">{p.say}</p>
                <ul>
                  {p.proof.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          {txt.pillars.some((p) => p.basis === "editorial") ? (
            <p className="note mt" data-caveat="editorial-pillars">
              Pillars tagged editorial are framings the dashboard team proposes from the cited
              material. The proof under each one is sourced; the pillar itself is not a finding.
            </p>
          ) : null}
        </div>
        <div className="panel">
          <h3>Approved facts</h3>
          <p className="note">
            {`The figures posts may use, with the source. Quote them exactly, with the date. A number that is not here does not go in a post until ${cfg.company.name} has published it.`}
          </p>
          <div className="tablebox mt">
            <table className="facts" aria-label="Approved facts">
              <thead>
                <tr>
                  <th>Figure</th>
                  <th>What it means</th>
                  <th>Source</th>
                </tr>
              </thead>
              <tbody>
                {txt.facts.map(([f, w, s]) => (
                  <tr key={f}>
                    <td>{f}</td>
                    <td>{w}</td>
                    <td className="note">{s}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="panel">
          <h3>Claim check</h3>
          <p className="note">How each claim may appear in posts.</p>
          <div className="tablebox mt">
            <table aria-label="Claim check">
              <thead>
                <tr>
                  <th>Claim</th>
                  <th>Grade</th>
                  <th>How posts may use it</th>
                </tr>
              </thead>
              <tbody>
                {txt.claims.map(([c, [g, tn], u]) => (
                  <tr key={c}>
                    <td className="acct">{c}</td>
                    <td>
                      <span className={"tag " + tn}>{g}</span>
                    </td>
                    <td>{u}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="panel">
          <h3>Guardrails</h3>
          <p className="note">{txt.guardrails.note}</p>
          <div className="rules mt">
            <div className="do">
              <b>Always</b>
              <ul>
                {txt.rules.do.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            </div>
            <div className="dont">
              <b>Never</b>
              <ul>
                {txt.rules.dont.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            </div>
          </div>
          <p className="mt">
            <b>Paid placements.</b> {txt.guardrails.paid}
          </p>
          <div className="disc-box mt" ref={disc}>
            {txt.guardrails.disclosure}
          </div>
          <div className="mt">
            <CopyButton
              label="Copy disclosure"
              text={() => txt.guardrails.disclosure}
              target={() => disc.current}
            />
          </div>
        </div>
        <div className="verdict">
          <div className="panel">
            <span className="eyebrow">{V.eyebrow}</span>
            <p className="q mt">{V.q}</p>
            <p className="note mt">{V.note}</p>
          </div>
          <div className="panel plus">
            <h3>Supports the story</h3>
            <ul>
              {V.plus.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </div>
          <div className="panel minus">
            <h3>Limits it</h3>
            <ul>
              {V.minus.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </div>
        </div>
        <div className="panel">
          <h3>Measurement</h3>
          <p className="note">
            What each number on this dashboard means. Targets are starting points; reset them after
            two weeks of data.
          </p>
          <div className="tablebox mt">
            <table aria-label="Metrics">
              <thead>
                <tr>
                  <th>Metric</th>
                  <th>How it is counted</th>
                  <th>Source</th>
                  <th>Starting target</th>
                </tr>
              </thead>
              <tbody>
                {txt.kpidefs.map((r) => (
                  <tr key={r[0]}>
                    <td className="acct">{r[0]}</td>
                    <td>{r[1]}</td>
                    <td className="note">{r[2]}</td>
                    <td>{r[3]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="panel">
          <h3>Roles and approvals</h3>
          <div className="tablebox">
            <table aria-label="Roles">
              <thead>
                <tr>
                  <th>Who</th>
                  <th>Does</th>
                  <th>Contact</th>
                </tr>
              </thead>
              <tbody>
                {txt.roles.map((r) => (
                  <tr key={r[0]}>
                    <td className="acct">{r[0]}</td>
                    <td>{r[1]}</td>
                    <td className="note">{r[2]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------- intake ---------- */
const TEMPLATES = [
  [
    "Social posts",
    "One row per post",
    "week,date,platform,account,post_url,paid(yes/no),views,likes,reposts,replies,clicks",
  ],
  ["PR pickups", "One row per pickup", "date,outlet,url,type,sponsored(yes/no)"],
  [
    "Site and audience",
    "One row per number",
    "date,metric,account,value,source\n# metric: site_sessions, alert_signups, webinar_regs, link_clicks, followers",
  ],
] as const;

function Intake() {
  return (
    <section id="intake" aria-labelledby="in-h">
      <div className="sec-head">
        <div>
          <span className="eyebrow">After posting</span>
          <h2 id="in-h">Sending results</h2>
          <p>
            Compile links and numbers and send them to the campaign team: a spreadsheet, a CSV, a
            pasted list or screenshots. These columns load cleanly.
          </p>
        </div>
      </div>
      <div className="grid3">
        {TEMPLATES.map(([eb, h, cols]) => (
          <TemplatePanel key={eb} eyebrow={eb} title={h} cols={cols} />
        ))}
      </div>
    </section>
  );
}

function TemplatePanel({ eyebrow, title, cols }: { eyebrow: string; title: string; cols: string }) {
  const ref = useRef<HTMLPreElement>(null);
  return (
    <div className="panel">
      <span className="eyebrow">{eyebrow}</span>
      <h3 className="mt">{title}</h3>
      <pre className="tpl" ref={ref}>
        {cols}
      </pre>
      <div className="mt">
        <CopyButton label="Copy columns" text={() => cols} target={() => ref.current} />
      </div>
    </div>
  );
}

export function Footer() {
  const { data, cfg } = useDash();
  const latest = [...data.posts, ...data.backlinks, ...data.metrics]
    .map((x) => x.updated)
    .filter(Boolean)
    .sort()
    .pop();
  return (
    <footer>
      <div className="fbrand">
        <p>{cfg.company.tagline}</p>
        <Mark tiles={cfg.mark} />
      </div>
      {cfg.footer.disclaimers.map((d) => (
        <span key={d}>{d}</span>
      ))}
      <span data-footer-sources>
        {(latest
          ? "Data last updated " +
            new Date(latest).toLocaleString("en-US", {
              month: "short",
              day: "numeric",
              hour: "numeric",
              minute: "2-digit",
            }) +
            ". "
          : "") + cfg.footer.sources}
      </span>
    </footer>
  );
}
