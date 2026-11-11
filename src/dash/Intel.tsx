import { useMemo, useRef, useState } from "react";

import { useDash } from "./context";
import { isIssuer, listing } from "./Dashboard";
import { ITYPES } from "./kinds";
import {
  avg,
  fmt,
  iso,
  gridValues,
  num,
  parse,
  safeUrl,
  short,
  sp,
  spread,
  sum,
  tone,
  usd,
} from "./lib";
import { Catalogue, CompanyIntel, Partners, Peers, Samples, SupplyBar } from "./Modules";
import type { ScoreKey, ScoreRow } from "./company";
import type { Bar, IntelEvent } from "./types";
import { SecFilings } from "./SecFilings";
import { Bars, BasisTag, Cols, Empty, ExtLink, Seg } from "./ui";

type Win = { r: number; a: number | null } | null;
type Study = { e: IntelEvent; i0: number; day0: string | null; rv?: number | null; w?: Win[] };
type Abn = {
  d: string;
  r: number;
  b: number | null;
  a: number | null;
  v: number;
  rv: number | null;
};

/* ---------- shared derived data ---------- */
export function useIntel() {
  const { data, cfg, mine } = useDash();
  return useMemo(() => {
    const main = data.market.find((m) => m.id === cfg.market.main);
    const R: Bar[] = main?.rows || [];
    const B: Bar[] = data.market.find((m) => m.id === cfg.market.benchmark.id)?.rows || [];
    const M = data.intel.find((m) => m.id === "meta") || { id: "meta" };
    const ST = data.social.find((m) => m.id === "stocktwits") || { id: "stocktwits" };
    const bclose: Record<string, number> = {};
    B.forEach((r) => (bclose[r[0]] = r[4]));

    const study: Study[] = !R.length
      ? []
      : mine(data.intel_events)
          .map((e): Study => {
            const bBefore = (d: string) => {
              let v: number | null = null;
              for (const r of B) {
                if (r[0] < d) v = r[4];
                else break;
              }
              return v;
            };
            // day0, when the data knows it, is the first session the event could move.
            const i0 = e.day0
              ? R.findIndex((r) => r[0] >= e.day0!)
              : R.findIndex((r) => (e.session === "post" ? r[0] > e.date : r[0] >= e.date));
            const out: Study = { e, i0, day0: i0 >= 0 ? R[i0]![0] : null };
            if (i0 < 0 || (e.date < R[0]![0] && !e.ref)) return { ...out, i0: -1 };
            const base = i0 > 0 ? R[i0 - 1]![4] : e.ref;
            const bBase = i0 > 0 ? bclose[R[i0 - 1]![0]] : bBefore(R[i0]![0]);
            if (base == null) return { ...out, i0: -1 };
            const win = (k: number): Win => {
              const j = i0 + k;
              if (j >= R.length) return null;
              const r = R[j]![4] / base - 1,
                bc = bclose[R[j]![0]];
              return { r, a: bc && bBase ? r - (bc / bBase - 1) : null };
            };
            const prior = R.slice(Math.max(0, i0 - 20), i0)
              .map((r) => r[5])
              .filter((v) => v != null);
            out.rv =
              prior.length >= 5
                ? R[i0]![5] / (prior.reduce((a, b) => a + b, 0) / prior.length)
                : null;
            out.w = [0, 1, 2, 5, 10].map(win);
            return out;
          })
          .sort((a, b) => String(b.e.date).localeCompare(String(a.e.date)));

    const daily: Abn[] = [];
    for (let i = 1; i < R.length; i++) {
      const d = R[i]![0],
        p = R[i - 1]![0],
        r = R[i]![4] / R[i - 1]![4] - 1;
      const b = bclose[d] && bclose[p] ? bclose[d] / bclose[p] - 1 : null;
      const prior = R.slice(Math.max(0, i - 20), i).map((x) => x[5]);
      daily.push({
        d,
        r,
        b,
        a: b == null ? null : r - b,
        v: R[i]![5],
        rv: prior.length >= 5 ? R[i]![5] / (prior.reduce((x, y) => x + y, 0) / prior.length) : null,
      });
    }
    return { R, B, M, ST, bclose, study, daily, quote: main?.quote };
  }, [cfg, data, mine]);
}

export function IntelView() {
  const { cfg, txt, data } = useDash();
  // A subject that is not a listed issuer has no security, so the nine modules below have no subject
  // at all — not "no data yet". They are left out rather than rendered as empty states that nothing
  // will ever fill (1.6.0). The catalogue is the other way round: present only where there is one.
  const issuer = isIssuer(cfg);
  const [hl, setHl] = useState<string | null>(null);
  const [etype, setEtype] = useState("all");
  const pickEvent = (id: string) => {
    setHl(id);
    setEtype("all");
    requestAnimationFrame(() =>
      document
        .querySelector(`[data-ev="${id}"]`)
        ?.scrollIntoView({ block: "center", behavior: "smooth" }),
    );
  };
  return (
    <div className="wrap" id="intelligence">
      <div className="ihead">
        <div>
          <span className="eyebrow">Intelligence · {listing(cfg)}</span>
          <h1 className="mt">
            {txt.intel.headline[0]} <em>{txt.intel.headline[1]}</em>
          </h1>
          <p>{txt.intros.intel}</p>
        </div>
        {/* The as-of pill reports the state of the price feed. A non-issuer has none, so it would
            report "No market data" about a market that does not exist. */}
        {issuer ? <AsOf /> : null}
      </div>
      {issuer ? (
        <>
          <Quote />
          <FloorWatch />
          <section id="i-market" aria-labelledby="im-h" style={{ marginTop: 28 }}>
            <PriceChart onPick={pickEvent} />
          </section>
          <EventTable hl={hl} etype={etype} setEtype={setEtype} />
          <SecFilings />
          <PREffect />
          <Peers />
          <SocialIntel />
          <Supply />
        </>
      ) : null}
      {data.catalogue.length ? <Catalogue /> : null}
      {data.samples.length ? <Samples /> : null}
      {data.partners.length ? <Partners /> : null}
      <CompanyIntel />
      <Strategy />
      <IntelFooter />
    </div>
  );
}

/* ---------- quote strip ---------- */
function AsOf() {
  const { data, cfg } = useDash();
  const { R, quote } = useIntel();
  if (!R.length)
    return (
      <div className="asof">
        <span className="pill">
          <i />
          No market data
        </span>
      </div>
    );
  const L = R[R.length - 1]!;
  const extra = cfg.market.extras
    .map((x) => {
      const rows = data.market.find((m) => m.id === x.id)?.rows;
      return rows?.length
        ? `${x.label} $${rows[rows.length - 1]![4].toFixed(2)}${x.unit || ""}`
        : null;
    })
    .filter(Boolean);
  const live = quote?.mode === "intraday";
  return (
    <div className="asof">
      <span className={"pill " + (live ? "progress" : "planned")}>
        <i />
        {live ? "Delayed live quote" : "Snapshot data · daily closes"}
      </span>
      <span>
        {(live && quote
          ? `Quote ${quote.lastTrade ?? new Date(quote.time).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}${quote.session ? " · " + quote.session : ""} · close of `
          : "Close of ") +
          short(L[0]) +
          (extra.length ? " · " + extra.join(" · ") : "")}
      </span>
    </div>
  );
}

function Quote() {
  const { cfg } = useDash();
  const { R, B, M, quote } = useIntel();
  const BL = cfg.market.benchmark.label,
    ref = cfg.market.reference;
  const Kpi = ({
    label,
    v,
    cls,
    children,
  }: {
    label: string;
    v: string;
    cls?: string;
    children: React.ReactNode;
  }) => (
    <div className="kpi">
      <span className="eyebrow">{label}</span>
      <span className={"v" + (cls ? " " + cls : "")}>{v}</span>
      <span className="s">{children}</span>
    </div>
  );
  if (!R.length)
    return (
      <div className="qstrip" aria-label="Market snapshot">
        <Kpi label="Last close" v="—">
          No market data yet
        </Kpi>
      </div>
    );
  const L = R[R.length - 1]!,
    P = R[R.length - 2]!,
    ch = P ? L[4] / P[4] - 1 : null;
  const live = quote?.mode === "intraday" ? quote : null,
    px = live ? live.price : L[4],
    lch = live ? (live.change ?? px / L[4] - 1) : ch;
  const since = px / R[0]![4] - 1;
  const bs = B.find((r) => r[0] === R[0]![0]),
    bl = B.find((r) => r[0] === L[0]);
  const mc = M.sharesBasic ? px * M.sharesBasic : null;
  const last20 = R.slice(-20),
    adv = last20.reduce((a, r) => a + (r[5] || 0), 0) / last20.length,
    dadv = last20.reduce((a, r) => a + (r[5] || 0) * r[4], 0) / last20.length;
  const si = (M.short || []).slice().sort((a, b) => String(a.date).localeCompare(String(b.date))),
    s1 = si[si.length - 1],
    s0 = si[si.length - 2];
  return (
    <div className="qstrip" aria-label="Market snapshot">
      <Kpi label={live ? "Last price" : "Last close"} v={"$" + px.toFixed(2)}>
        <span className={"chg " + (lch! > 0 ? "up" : lch! < 0 ? "down" : "")}>{sp(lch)}</span>
        {live
          ? live.bid != null && live.ask != null
            ? ` · bid ${live.bid.toFixed(2)} / ask ${live.ask.toFixed(2)}`
            : ` · ${live.session || "delayed"}`
          : ` on ${short(L[0])} · range ${L[3].toFixed(2)}–${L[2].toFixed(2)}`}
      </Kpi>
      <Kpi label={cfg.market.since.label} v={sp(since, 0)} cls={since < 0 ? "down" : "up"}>
        {BL} <b>{bs && bl ? sp(bl[4] / bs[4] - 1, 0) : "—"}</b>
        {ref && !ref.floor ? ` · ${sp(px / ref.value - 1, 0)} vs $${ref.value} ${ref.label}` : ""}
      </Kpi>
      <Kpi label="Market cap" v={usd(mc)}>
        {M.sharesBasic ? `${(M.sharesBasic / 1e6).toFixed(2)}M basic shares` : "Shares not loaded"}
      </Kpi>
      <Kpi label="20-day avg volume" v={fmt(Math.round(adv))}>
        <b>{usd(dadv)}</b>
        {" a day · last day " + fmt(L[5])}
      </Kpi>
      <Kpi label="Float turnover" v={M.float ? ((100 * adv) / M.float).toFixed(2) + "%" : "—"}>
        {M.float ? `of ~${(M.float / 1e6).toFixed(1)}M float a day` : "Float not loaded"}
      </Kpi>
      <Kpi label="Short interest" v={s1 ? fmt(s1.shares) : "—"}>
        {s1
          ? `${M.float ? ((100 * s1.shares) / M.float).toFixed(1) + "% of float · " : ""}${(s1.shares / adv).toFixed(1)} days · ${short(s1.date)}${s0 ? ` (${sp(s1.shares / s0.shares - 1, 0)})` : ""}`
          : "No reading"}
      </Kpi>
    </div>
  );
}

/** Exchange minimum-bid clock: shown when the reference line is a floor and the price is near it. */
function FloorWatch() {
  const { cfg } = useDash();
  const { R } = useIntel();
  const ref = cfg.market.reference;
  if (!ref?.floor || !R.length) return null;
  const last30 = R.slice(-30),
    under = last30.filter((r) => r[4] < ref.value).length;
  let streak = 0;
  for (let i = R.length - 1; i >= 0 && R[i]![4] < ref.value; i--) streak++;
  const L = R[R.length - 1]![4];
  if (!streak && L > ref.value * 1.15) return null;
  return (
    <div className="warnbox mt" role="status">
      {streak
        ? `${streak} consecutive close${streak > 1 ? "s" : ""} under $${ref.value.toFixed(2)} (${ref.label}); ${under} of the last ${last30.length}. Thirty in a row starts the exchange's deficiency process.`
        : `Last close $${L.toFixed(2)} is within 15% of the $${ref.value.toFixed(2)} ${ref.label}; ${under} of the last ${last30.length} closes were under it.`}
    </div>
  );
}

/* ---------- price chart ---------- */
function PriceChart({ onPick }: { onPick: (id: string) => void }) {
  const { cfg } = useDash();
  const { R: all, bclose, study, daily, M } = useIntel();
  const BL = cfg.market.benchmark.label,
    TK = cfg.company.ticker;
  const [range, setRange] = useState<"all" | "3m" | "1m">("all");
  const [scale, setScale] = useState<"lin" | "log">("lin");
  const [overlay, setOverlay] = useState(true);
  const [hover, setHover] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  const head = (
    <div className="sec-head" style={{ marginBottom: 4 }}>
      <div>
        <h3 id="im-h">Price, volume and events</h3>
        <p className="note">
          Daily close with {BL} rebased to the same start. Lettered dots are capital-market events;
          accent bars are event days. Hover for the day.
        </p>
      </div>
      <div className="filters">
        <Seg
          label="Range"
          value={range}
          onChange={setRange}
          options={[
            { v: "all", l: cfg.market.since.label },
            { v: "3m", l: "3M" },
            { v: "1m", l: "1M" },
          ]}
        />
        <Seg
          label="Scale"
          value={scale}
          onChange={setScale}
          options={[
            { v: "lin", l: "Linear" },
            { v: "log", l: "Log" },
          ]}
        />
        <div className="seg" role="group" aria-label="Benchmark">
          <button type="button" aria-pressed={overlay} onClick={() => setOverlay(!overlay)}>
            {BL} overlay
          </button>
        </div>
      </div>
    </div>
  );
  if (!all.length)
    return (
      <div className="panel">
        {head}
        <div className="pchart">
          <Empty title="No price data yet" />
        </div>
      </div>
    );

  const n = range === "1m" ? 22 : range === "3m" ? 66 : all.length,
    R = all.slice(-n);
  const W = 1000,
    H = 340,
    L = 44,
    Rr = 14,
    T = 14,
    PH = 220,
    VT = 250,
    VH = 64;
  const xs = (i: number) => L + (R.length === 1 ? 0 : (i * (W - L - Rr)) / (R.length - 1));
  const b0 = bclose[R[0]![0]],
    bmv = R.map((r) => (bclose[r[0]] && b0 ? (R[0]![4] * bclose[r[0]]!) / b0 : null));
  const vals = R.map((r) => r[4]).concat(overlay ? bmv.filter((v): v is number => v != null) : []);
  const ref = cfg.market.reference?.value;
  if (range === "all" && ref) vals.push(ref);
  let lo = Math.min(...vals),
    hi = Math.max(...vals);
  const pad = (hi - lo) * 0.08 || 0.1;
  lo -= pad;
  hi += pad;
  if (scale === "log") lo = Math.max(lo, Math.min(...vals) * 0.92, 0.0001);
  const f = (v: number) => (scale === "log" ? Math.log(Math.max(v, 0.0001)) : v);
  const ys = (v: number) => T + PH - ((f(v) - f(lo)) / (f(hi) - f(lo))) * PH;
  const vmax = Math.max(...R.map((r) => r[5] || 0)) || 1;
  const grid = gridValues(lo, hi, scale === "log");
  const gridGaps = grid.slice(1).map((v, i) => v - grid[i]!);
  const gridDp = (gridGaps.length ? Math.min(...gridGaps) : (grid[0] ?? 1)) < 0.01 ? 3 : 2;
  const ticks = Math.min(6, R.length);
  const evs = study.filter((s) => s.i0 >= 0),
    evDays = new Set(evs.map((s) => s.day0));
  const bw = Math.max(1.5, ((W - L - Rr) / R.length) * 0.7);
  const path = R.map((r, i) => `${i ? "L" : "M"}${xs(i).toFixed(1)},${ys(r[4]).toFixed(1)}`).join(
    "",
  );
  const bp = bmv
    .map((v, i) =>
      v == null
        ? ""
        : `${i && bmv[i - 1] != null ? "L" : "M"}${xs(i).toFixed(1)},${ys(v).toFixed(1)}`,
    )
    .join("");
  const day: Record<string, number> = {};
  R.forEach((r, i) => (day[r[0]] = i));
  const stack: Record<number, number> = {};
  const markers = evs
    .slice()
    .reverse()
    .map((s) => {
      const i = day[s.day0 || ""];
      if (i == null) return null;
      const t = ITYPES[s.e.type] || ITYPES["pr"]!;
      const lvl = (stack[i] = (stack[i] || 0) + 1);
      return (
        <g
          key={s.e.id}
          className="mk"
          transform={`translate(${xs(i)},${ys(R[i]![4]) - 16 - (lvl - 1) * 20})`}
          onClick={() => onPick(s.e.id)}
        >
          <circle r={9} fill={t.c} />
          <text y={3.5} textAnchor="middle">
            {t.s}
          </text>
          <title>{`${short(s.day0)} · ${s.e.title}`}</title>
        </g>
      );
    });
  const AB: Record<string, Abn> = {};
  daily.forEach((a) => (AB[a.d] = a));

  const move = (ev: React.MouseEvent) => {
    const bb = svgRef.current!.getBoundingClientRect(),
      x = ((ev.clientX - bb.left) / bb.width) * W;
    setHover(
      Math.max(
        0,
        Math.min(R.length - 1, Math.round((x - L) / ((W - L - Rr) / Math.max(1, R.length - 1)))),
      ),
    );
  };
  let tip = null;
  if (hover != null && R[hover]!) {
    const i = hover,
      r = R[i]!,
      p = i ? R[i - 1]! : null,
      ab = AB[r[0]];
    const es = evs.filter((s) => s.day0 === r[0]);
    const bbw = boxRef.current?.getBoundingClientRect().width || W;
    const px = (xs(i) / W) * bbw,
      left = px > bbw - 270 ? px - 270 : px + 14;
    tip = (
      <div className="tip" style={{ left: Math.max(0, left), top: 8 }}>
        <b>
          {parse(r[0]).toLocaleDateString("en-US", {
            weekday: "short",
            month: "short",
            day: "numeric",
          })}
        </b>
        <div className="r">
          <span>Close</span>
          <span>{"$" + r[4].toFixed(2) + (p ? " " + sp(r[4] / p[4] - 1) : "")}</span>
        </div>
        <div className="r">
          <span>vs {BL}</span>
          <span>{ab ? sp(ab.a) : "—"}</span>
        </div>
        <div className="r">
          <span>Volume</span>
          <span>{fmt(r[5]) + (ab && ab.rv ? ` · ${ab.rv.toFixed(1)}×` : "")}</span>
        </div>
        {es.length ? (
          <div className="e">
            {es.map((s) => (
              <span key={s.e.id}>{s.e.title}</span>
            ))}
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="panel">
      {head}
      <div className="pchart" ref={boxRef}>
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={`${TK} daily close ${short(R[0]![0])} to ${short(R[R.length - 1]![0])}, from $${R[0]![4].toFixed(2)} to $${R[R.length - 1]![4].toFixed(2)}`}
        >
          {grid.map((v) => (
            <g key={v}>
              <line x1={L} x2={W - Rr} y1={ys(v)} y2={ys(v)} className="grid" />
              <text x={L - 8} y={ys(v) + 4} textAnchor="end" className="ax">
                {"$" + v.toFixed(gridDp)}
              </text>
            </g>
          ))}
          {[...Array(ticks)].map((_, k) => {
            const i = Math.round((k * (R.length - 1)) / Math.max(1, ticks - 1));
            return (
              <text
                key={k}
                x={xs(i)}
                y={H - 4}
                textAnchor={k === 0 ? "start" : k === ticks - 1 ? "end" : "middle"}
                className="ax"
              >
                {short(R[i]![0])}
              </text>
            );
          })}
          {R.map((r, i) => {
            const hgt = ((r[5] || 0) / vmax) * VH;
            return (
              <rect
                key={r[0]}
                x={xs(i) - bw / 2}
                y={VT + VH - hgt}
                width={bw}
                height={Math.max(0.5, hgt)}
                className={"vol" + (evDays.has(r[0]) ? " ev" : "")}
              />
            );
          })}
          <text x={L - 8} y={VT + 10} textAnchor="end" className="ax">
            {fmt(vmax)}
          </text>
          {range === "all" && ref ? (
            <>
              <line x1={L} x2={W - Rr} y1={ys(ref)} y2={ys(ref)} className="ref" />
              <text x={W - Rr} y={ys(ref) - 5} textAnchor="end" className="ax reflabel">
                {M.refLabel ?? `$${ref} ${cfg.market.reference?.label ?? ""}`}
              </text>
            </>
          ) : null}
          <path d={path + `L${xs(R.length - 1)},${T + PH}L${xs(0)},${T + PH}Z`} className="area" />
          {overlay ? <path d={bp} className="bm" /> : null}
          <path d={path} className="px" />
          {markers}
          {hover != null ? (
            <line x1={xs(hover)} x2={xs(hover)} y1={T} y2={VT + VH} className="cross" />
          ) : null}
          <rect
            x={L}
            y={T}
            width={W - L - Rr}
            height={VT + VH - T}
            fill="transparent"
            onMouseMove={move}
            onMouseLeave={() => setHover(null)}
          />
        </svg>
        {tip}
      </div>
      <div className="ckey">
        <span>
          <i style={{ "--c": "var(--ink)" } as React.CSSProperties} />
          {TK} close
        </span>
        {overlay ? (
          <span>
            <i className="d" style={{ "--c": "var(--sky)" } as React.CSSProperties} />
            {BL}, rebased
          </span>
        ) : null}
        <span>
          <i className="b" style={{ "--c": "var(--muted)" } as React.CSSProperties} />
          Volume
        </span>
        <span>
          <i className="b" style={{ "--c": "var(--accent)" } as React.CSSProperties} />
          Event day
        </span>
        {Object.values(ITYPES).map((t) => (
          <span key={t.s}>
            <span className="typedot" style={{ "--c": t.c } as React.CSSProperties}>
              {t.s}
            </span>
            {t.label}
          </span>
        ))}
      </div>
    </div>
  );
}

/* ---------- event study ---------- */
function EventTable({
  hl,
  etype,
  setEtype,
}: {
  hl: string | null;
  etype: string;
  setEtype: (t: string) => void;
}) {
  const { cfg } = useDash();
  const { study } = useIntel();
  const BL = cfg.market.benchmark.label;
  const types = [...new Set(study.map((s) => s.e.type))];
  // A renamed issuer keeps its history; the era filter separates before and after (QUCY).
  const eras = [...new Set(study.map((s) => s.e.era).filter((x): x is string => !!x))];
  const [era, setEra] = useState("all");
  const rows = study.filter(
    (s) => (etype === "all" || s.e.type === etype) && (era === "all" || s.e.era === era),
  );
  const cell = (v: number | null | undefined, k: number) => (
    <td key={k} className={"num " + tone(v)}>
      {sp(v)}
    </td>
  );
  return (
    <section id="i-events" aria-labelledby="ie-h">
      <div className="sec-head">
        <div>
          <span className="eyebrow">Analyst view</span>
          <h2 id="ie-h">Capital-market events</h2>
          <p>
            Each event's return from the prior close, raw and against {BL}, through ten sessions,
            and its volume against the prior 20-day average. Day 0 is the event day for releases
            before the open and the next session for releases after the close.
          </p>
        </div>
        <div className="filters">
          <Seg
            label="Era"
            value={era}
            onChange={setEra}
            hidden={eras.length < 2}
            options={["all", ...eras].map((t) => ({ v: t, l: t === "all" ? "All eras" : t }))}
          />
          <Seg
            label="Event type"
            value={etype}
            onChange={setEtype}
            options={["all", ...types].map((t) => ({
              v: t,
              l: t === "all" ? "All" : ITYPES[t]?.label || t,
            }))}
          />
        </div>
      </div>
      <div className="tablebox">
        <table aria-label="Event study">
          <thead>
            <tr>
              <th>Event</th>
              <th className="num">Day 0</th>
              <th className="num">vs {BL}</th>
              <th className="num">+1</th>
              <th className="num">+2</th>
              <th className="num">+5</th>
              <th className="num">+10</th>
              <th className="num">Volume</th>
            </tr>
          </thead>
          <tbody>
            {!rows.length ? (
              <tr>
                <td colSpan={8}>
                  <Empty title="No events yet" />
                </td>
              </tr>
            ) : (
              rows.map((s) => {
                const t = ITYPES[s.e.type] || ITYPES["pr"]!,
                  w = s.w || [],
                  u = safeUrl(s.e.url);
                return (
                  <tr key={s.e.id} data-ev={s.e.id} className={hl === s.e.id ? "hl" : ""}>
                    <td>
                      <div className="evt">
                        <span className="typedot" style={{ "--c": t.c } as React.CSSProperties}>
                          {t.s}
                        </span>
                        <div>
                          <div className="acct">
                            {u ? <ExtLink href={u}>{s.e.title}</ExtLink> : s.e.title}
                          </div>
                          <div className="note">
                            {`${short(s.e.date)}${s.day0 && s.day0 !== s.e.date ? " · day 0 " + short(s.day0) : ""} · ${[t.label, s.e.cat, s.e.era, s.e.note, s.e.source].filter(Boolean).join(" · ")}`}
                          </div>
                        </div>
                      </div>
                    </td>
                    {s.i0 < 0 ? (
                      <td className="num na" colSpan={7}>
                        {`Before ${cfg.company.exchange || "public"} trading`}
                      </td>
                    ) : (
                      <>
                        {cell(w[0]?.r, 0)}
                        {cell(w[0]?.a, 1)}
                        {cell(w[1]?.a, 2)}
                        {cell(w[2]?.a, 3)}
                        {cell(w[3]?.a, 4)}
                        {cell(w[4]?.a, 5)}
                        <td className={"num" + ((s.rv || 0) >= 2 ? " pos" : "")}>
                          {s.rv ? s.rv.toFixed(1) + "×" : "—"}
                        </td>
                      </>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      <p className="note mt">
        {`+1 to +10 are cumulative returns against ${BL} from the prior close. "—" means the window has not closed yet or the event predates ${cfg.company.exchange || "public"} trading.`}
      </p>
    </section>
  );
}

/* ---------- PR effect ---------- */
function PREffect() {
  const { cfg } = useDash();
  const { study, daily, M } = useIntel();
  const BL = cfg.market.benchmark.label;
  const S = study.filter((s) => s.i0 >= 0 && s.w && s.w[0]);
  const by: Record<string, Study[]> = {};
  S.forEach((s) => (by[s.e.type] = by[s.e.type] || []).push(s));
  const evDay: Record<string, IntelEvent[]> = {};
  study.forEach((s) => {
    if (s.day0) (evDay[s.day0] = evDay[s.day0] || []).push(s.e);
  });
  const nn = (a: (number | null | undefined)[]) => a.filter((v): v is number => v != null);
  const pr = S.filter((s) => s.e.type === "pr"),
    prD0 = avg(nn(pr.map((s) => s.w![0]!.a)));
  const newsRv = nn(S.map((s) => s.rv))
      .filter(Boolean)
      .sort((a, b) => a - b),
    other = nn(daily.filter((d) => !evDay[d.d] && d.rv).map((d) => d.rv)).sort((a, b) => a - b);
  const med = (a: number[]) => (a.length ? a[Math.floor(a.length / 2)] : null);
  const top = daily
    .filter((d) => d.a != null)
    .sort((a, b) => Math.abs(b.a!) - Math.abs(a.a!))
    .slice(0, 8);
  const topNews = top.filter((d) => evDay[d.d]).length;
  const verdict = S.length
    ? `Company news days averaged ${sp(prD0)} against ${cfg.market.benchmark.name} on day 0, and ${topNews} of the ${top.length} largest single-day moves had company news behind them. Event days traded a median ${med(newsRv) ? med(newsRv)!.toFixed(1) : "—"}× normal volume against ${med(other) ? med(other)!.toFixed(1) : "—"}× on other days: PR brings activity, but it has not carried the price.`
    : "Waiting for price and event data.";
  return (
    <section id="i-pr" aria-labelledby="ip-h">
      <div className="sec-head">
        <div>
          <span className="eyebrow">Effect of PR</span>
          <h2 id="ip-h">Did news move the price?</h2>
          <p>
            Average reaction by event type, and the biggest moves of the period with whatever news
            sat behind them.
          </p>
        </div>
      </div>
      <div className="verdict2">
        <div className="panel">
          <span className="eyebrow">Reading</span>
          <p className="bigq mt">{verdict}</p>
          <div className="bytype">
            <div className="r h">
              <span>Type</span>
              <span>5-session vs {BL}</span>
              <span style={{ textAlign: "right" }}>Day 0</span>
              <span style={{ textAlign: "right" }}>+5</span>
            </div>
            {Object.entries(by)
              .sort((a, b) => b[1].length - a[1].length)
              .map(([t, arr]) => {
                const d0 = avg(nn(arr.map((s) => s.w![0]!.a))),
                  d5 = avg(nn(arr.map((s) => s.w![3]?.a)));
                const pct5 = d5 == null ? 0 : Math.max(-1, Math.min(1, d5 / 0.25)) * 50;
                return (
                  <div className="r" key={t}>
                    <span>
                      <span className="acct">{ITYPES[t]?.label || t}</span>
                      <span className="note">{` · ${arr.length}`}</span>
                    </span>
                    <span className="div">
                      {d5 == null ? null : (
                        <b
                          style={{
                            left: `${pct5 < 0 ? 50 + pct5 : 50}%`,
                            width: `${Math.abs(pct5)}%`,
                            background: d5 < 0 ? "var(--bad)" : "var(--good)",
                          }}
                        />
                      )}
                    </span>
                    <span className="v">{sp(d0)}</span>
                    <span className="v">{sp(d5)}</span>
                  </div>
                );
              })}
          </div>
          <p className="note mt">
            Bars show the average 5-session return against {BL}; the centre line is zero, ends are
            ±25 pts. With a handful of events per type, one day can swing an average; read
            direction, not precision.
          </p>
        </div>
        <div className="panel">
          <h3>Largest moves against {BL}</h3>
          <p className="note">
            Single sessions ranked by size. A move with no company news is driven by something else:
            flows, sector moves or market structure.
          </p>
          <div className="tablebox mt">
            <table aria-label="Largest moves">
              <thead>
                <tr>
                  <th>Day</th>
                  <th className="num">vs {BL}</th>
                  <th className="num">Volume</th>
                  <th>Company news</th>
                </tr>
              </thead>
              <tbody>
                {top.map((d) => (
                  <tr key={d.d}>
                    <td style={{ whiteSpace: "nowrap" }}>{short(d.d)}</td>
                    <td className={"num " + tone(d.a)}>{sp(d.a)}</td>
                    <td className="num">{d.rv ? d.rv.toFixed(1) + "×" : "—"}</td>
                    <td>
                      {evDay[d.d] ? (
                        evDay[d.d]!.map((e) => e.title).join("; ")
                      ) : (
                        <span className="note">{`No company news found${d.b != null && Math.abs(d.b) > 0.03 ? ` · ${BL} ${sp(d.b)}` : ""}`}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      <Periods />
      <div className="panel mt">
        <h3>Analyst notes</h3>
        <ol className="notes mt">
          {(M.notes || []).map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/** StockTwits venue matches the listing ("NYSE American" ~ "NYSE", "AMEX"). */
const venueOk = (listed: string, exchange: string) =>
  new RegExp(exchange.split(/\s+/)[0]!, "i").test(listed) ||
  (/american/i.test(exchange) && /AMEX|ASE/i.test(listed));

/** "By period": the event study summarised over named date ranges from content (issuer eras, a pivot). */
function Periods() {
  const { cfg, txt } = useDash();
  const { study, daily } = useIntel();
  const P = txt.intel.periods || [];
  if (!P.length)
    return (
      <div className="panel mt" data-module="periods">
        <h3>By period</h3>
        <Empty title="No periods defined">
          Named date ranges (issuer eras, an offering, a pivot) in content.intel.periods split the
          event study by period.
        </Empty>
      </div>
    );
  const BL = cfg.market.benchmark.label;
  const med = (a: number[]) => {
    const s = [...a].sort((x, y) => x - y);
    return s.length ? s[Math.floor(s.length / 2)]! : null;
  };
  const latest = daily.length ? daily[daily.length - 1]!.d : null;
  const rows = P.map((p0) => {
    // A rolling window resolves against the latest bar, not the viewer's clock.
    const p =
      p0.days != null && latest
        ? {
            ...p0,
            from: iso(new Date(parse(latest).getTime() - (p0.days - 1) * 864e5)),
            to: latest,
          }
        : { ...p0, from: p0.from ?? "9999-12-31", to: p0.to };
    const inP = (d: string | null | undefined) => !!d && d >= p.from && (!p.to || d <= p.to);
    const ds = daily.filter((d) => inP(d.d));
    const ev = study.filter((s) => s.i0 >= 0 && s.w && inP(s.day0));
    const d0 = ev.map((s) => s.w![0]?.a).filter((x): x is number => x != null);
    const d5 = ev.map((s) => s.w![3]?.a).filter((x): x is number => x != null);
    const rv = ev.map((s) => s.rv).filter((x): x is number => x != null);
    return {
      p,
      days: ds.length,
      n: ev.length,
      d0: med(d0),
      up: d0.length ? d0.filter((x) => x > 0).length / d0.length : null,
      d5: avg(d5),
      rv: med(rv),
    };
  });
  return (
    <div className="panel mt" data-module="periods">
      <h3>By period</h3>
      <p className="note">{`Company events in each period: median day-0 move against ${BL}, share of up days, average five-session move, median volume against normal.`}</p>
      <div className="tablebox mt">
        <table aria-label="By period">
          <thead>
            <tr>
              <th>Period</th>
              <th className="num">Sessions</th>
              <th className="num">Events</th>
              <th className="num">Day 0, median</th>
              <th className="num">Up days</th>
              <th className="num">+5, avg</th>
              <th className="num">Volume</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.p.label}>
                <td>
                  <div className="acct">{r.p.label}</div>
                  <div className="note">{`${short(r.p.from)} ${r.p.from.slice(0, 4)} – ${r.p.to ? short(r.p.to) + " " + r.p.to.slice(0, 4) : "now"}`}</div>
                  {r.p.note ? <div className="note">{r.p.note}</div> : null}
                </td>
                <td className="num">{r.days}</td>
                <td className="num">{r.n}</td>
                <td className={"num " + tone(r.d0)}>{sp(r.d0)}</td>
                <td className="num">{r.up == null ? "—" : Math.round(r.up * 100) + "%"}</td>
                <td className={"num " + tone(r.d5)}>{sp(r.d5)}</td>
                <td className="num">{r.rv ? r.rv.toFixed(1) + "×" : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ---------- attention ---------- */
const KINDS_ST: [string, string][] = [
  ["all", "All"],
  ["retail", "Retail"],
  ["news", "News and bots"],
  ["sponsored", "Sponsored"],
  ["other-issuer", "Other issuer"],
];

function SocialIntel() {
  const { data, cfg, txt, mine } = useDash();
  const { R, ST } = useIntel();
  const [skind, setSkind] = useState("all");
  const msgs = ST.messages || [];

  let chart = <Empty title="No data yet" />;
  if (R.length) {
    const wk = (d: string) => {
      const x = parse(d);
      x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
      return iso(x);
    };
    type Wk = {
      k: string;
      vol: number;
      open: number;
      close: number;
      retail: number;
      other: number;
      views: number;
    };
    const Wm: Record<string, Wk> = {},
      order: string[] = [];
    R.forEach((r, i) => {
      const k = wk(r[0]);
      if (!Wm[k]) {
        Wm[k] = {
          k,
          vol: 0,
          open: i ? R[i - 1]![4] : r[1],
          close: r[4],
          retail: 0,
          other: 0,
          views: 0,
        };
        order.push(k);
      }
      Wm[k]!.vol += r[5] || 0;
      Wm[k]!.close = r[4];
    });
    msgs.forEach((m) => {
      const k = wk(m.date);
      if (Wm[k]) Wm[k][m.kind === "retail" ? "retail" : "other"]++;
    });
    // Daily counts (no message stream): every message counts, none is classed as retail.
    if (!msgs.length)
      (ST.daily || []).forEach((d) => {
        const k = wk(d.date);
        if (Wm[k]) Wm[k].other += d.msgs;
      });
    mine(data.posts)
      .filter((p) => p.status === "live" && num(p.views))
      .forEach((p) => {
        const k = wk(p.date || "");
        if (Wm[k]) Wm[k].views += num(p.views) || 0;
      });
    const ws = order.map((k) => Wm[k]!),
      w = 1000,
      hgt = 260,
      L = 44,
      Rr = 40,
      T = 12,
      PH = 200;
    const vmax = Math.max(...ws.map((x) => x.vol)) || 1,
      mmax = Math.max(3, ...ws.map((x) => x.retail + x.other)),
      pvmax = Math.max(1, ...ws.map((x) => x.views));
    const bw = (w - L - Rr) / ws.length;
    chart = (
      <svg
        viewBox={`0 0 ${w} ${hgt}`}
        role="img"
        aria-label="Weekly volume, return and StockTwits messages"
      >
        {[0, 0.5, 1].map((f) => {
          const y = T + PH - f * PH;
          return (
            <g key={f}>
              <line x1={L} x2={w - Rr} y1={y} y2={y} className="grid" />
              <text x={L - 8} y={y + 4} textAnchor="end" className="ax">
                {fmt(Math.round(vmax * f))}
              </text>
              <text x={w - Rr + 8} y={y + 4} className="ax">
                {Math.round(mmax * f)}
              </text>
            </g>
          );
        })}
        {ws.map((x, i) => {
          const cx = L + bw * i + bw / 2,
            vh = (x.vol / vmax) * PH,
            ret = x.close / x.open - 1;
          const tot = x.retail + x.other;
          return (
            <g key={x.k}>
              <rect
                x={cx - bw * 0.32}
                y={T + PH - vh}
                width={bw * 0.64}
                height={Math.max(0.5, vh)}
                rx={2}
                className={ret >= 0 ? "weekly-up" : "weekly-down"}
              >
                <title>{`Week of ${short(x.k)}: ${fmt(x.vol)} shares, ${sp(ret)}, ${x.retail} retail / ${x.other} other messages`}</title>
              </rect>
              {x.views ? (
                <rect
                  x={cx - bw * 0.32}
                  y={T + PH - (x.views / pvmax) * PH}
                  width={bw * 0.64}
                  height={3}
                  fill="var(--k-video)"
                />
              ) : null}
              {tot ? (
                <circle cx={cx} cy={T + PH - (tot / mmax) * PH} r={5} fill="var(--sky)" />
              ) : null}
              {tot && x.retail ? (
                <circle cx={cx} cy={T + PH - (x.retail / mmax) * PH} r={3} fill="var(--ink)" />
              ) : null}
              {i % Math.ceil(ws.length / 6) === 0 ? (
                <text x={cx} y={hgt - 4} textAnchor="middle" className="ax">
                  {short(x.k)}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
    );
  }

  const since = R.length ? R[0]![0] : cfg.market.since.date,
    retail = msgs.filter((m) => m.kind === "retail" && m.date >= since),
    wat = (ST.watchers || []).slice(-1)[0];
  const sponsored = msgs.filter((m) => m.kind === "sponsored"),
    otherIss = msgs.filter((m) => m.kind === "other-issuer");
  const fm = msgs.filter((m) => skind === "all" || m.kind === skind);
  const C = (c: string) => ({ "--c": c }) as React.CSSProperties;
  return (
    <section id="i-social" aria-labelledby="is-h">
      <div className="sec-head">
        <div>
          <span className="eyebrow">Attention</span>
          <h2 id="is-h">Social engagement and price</h2>
          <p>
            Weekly retail messages on StockTwits and program post views set against weekly trading
            volume and return. Sponsored, news-bot and other-issuer posts are counted separately
            from retail.
          </p>
        </div>
      </div>
      <div className="grid2">
        <div className="panel">
          <h3>Weekly attention vs trading</h3>
          <div className="pchart">{chart}</div>
          {R.length ? (
            <div className="ckey">
              <span>
                <i className="b" style={C("var(--good)")} />
                Weekly volume, up week
              </span>
              <span>
                <i className="b" style={C("var(--bad)")} />
                Down week
              </span>
              <span>
                <i className="o" style={C("var(--sky)")} />
                All StockTwits messages (right axis)
              </span>
              <span>
                <i className="o" style={C("var(--ink)")} />
                Retail only
              </span>
              <span>
                <i style={C("var(--k-video)")} />
                Program post views (when reported)
              </span>
            </div>
          ) : null}
        </div>
        <div className="panel">
          <h3>Where attention stands</h3>
          <div className="tiles" style={{ gridTemplateColumns: "repeat(2,minmax(0,1fr))" }}>
            <div className="tile">
              <span className="v">{wat ? fmt(wat.value) : "—"}</span>
              <span className="d">StockTwits watchers</span>
              <span className="c">{wat ? short(wat.date) : ""}</span>
            </div>
            <div className="tile">
              <span className="v">{String(retail.length)}</span>
              <span className="d">{`Retail messages ${cfg.market.since.label.toLowerCase()}`}</span>
              <span className="c">{`max ${Math.max(0, ...retail.map((m) => m.likes))} likes on any one`}</span>
            </div>
            <div className="tile">
              <span className="v">{String(sponsored.length)}</span>
              <span className="d">Sponsored-publisher posts</span>
              <span className="c">
                {sponsored.length
                  ? short(sponsored[sponsored.length - 1]!.date) + " – " + short(sponsored[0]!.date)
                  : ""}
              </span>
            </div>
            <div className="tile">
              <span className="v">{String(otherIss.length)}</span>
              <span className="d">{txt.intel.social.otherIssuer}</span>
              <span className="c">{txt.intel.social.otherIssuerNote}</span>
            </div>
          </div>
          {ST.listedAs && cfg.company.exchange && !venueOk(ST.listedAs, cfg.company.exchange) ? (
            <div className="warnbox mt">
              {`StockTwits lists ${cfg.company.ticker} on "${ST.listedAs}". ${txt.intel.social.venueWarning}`}
            </div>
          ) : null}
        </div>
      </div>
      <div className="panel mt">
        <div className="sec-head" style={{ marginBottom: 8 }}>
          <div>
            <h3>{`StockTwits $${cfg.company.ticker} stream`}</h3>
          </div>
          <Seg
            label="Message type"
            value={skind}
            onChange={setSkind}
            options={KINDS_ST.map(([v, l]) => ({ v, l }))}
          />
        </div>
        <div className="feed">
          {!fm.length ? <Empty>No messages in this group.</Empty> : null}
          {fm.map((m, i) => {
            const u = safeUrl(m.url);
            return (
              <div className="m" key={m.url || i}>
                <div className="h2">
                  <span>
                    {short(m.date) + " " + m.date.slice(0, 4) + (m.ts ? " · " + m.ts : "")}
                  </span>
                  {m.promo ? <span className="tag warn">promo</span> : null}
                  {u ? <ExtLink href={u}>{"@" + m.user}</ExtLink> : "@" + m.user}
                  {m.followers != null ? <span>{fmt(m.followers) + " followers"}</span> : null}
                  <span
                    className={
                      "tag " + (m.kind === "sponsored" || m.kind === "other-issuer" ? "warn" : "")
                    }
                  >
                    {m.kind.replace("-", " ")}
                  </span>
                  {m.likes ? <span>{m.likes} ♥</span> : null}
                </div>
                <div>{m.text}</div>
              </div>
            );
          })}
        </div>
      </div>
      <Chatter />
    </section>
  );
}

/** Pearson correlation of two equal-length series; null with fewer than 10 pairs. */
function corr(a: number[], b: number[]) {
  const n = Math.min(a.length, b.length);
  if (n < 10) return null;
  const ma = a.reduce((x, y) => x + y, 0) / n,
    mb = b.reduce((x, y) => x + y, 0) / n;
  let s = 0,
    sa = 0,
    sb = 0;
  for (let i = 0; i < n; i++) {
    s += (a[i]! - ma) * (b[i]! - mb);
    sa += (a[i]! - ma) ** 2;
    sb += (b[i]! - mb) ** 2;
  }
  return sa && sb ? s / Math.sqrt(sa * sb) : null;
}

/** Does chatter move the stock? Correlations of daily StockTwits messages with trading (QUCY). */
function Chatter() {
  const { cfg } = useDash();
  const { R, ST } = useIntel();
  const daily = ST.daily || [];
  const byDay: Record<string, number> = {};
  daily.forEach((d) => (byDay[d.date] = d.msgs));
  const pairs: { m: number; v: number; r: number; next: number | null }[] = [];
  for (let i = 1; i < R.length; i++) {
    const m = byDay[R[i]![0]];
    if (m == null) continue;
    pairs.push({
      m,
      v: R[i]![5],
      r: R[i]![4] / R[i - 1]![4] - 1,
      next: i + 1 < R.length ? R[i + 1]![4] / R[i]![4] - 1 : null,
    });
  }
  const nx = pairs.filter((p) => p.next != null);
  const bull = daily.reduce((a, d) => a + (d.bull || 0), 0),
    bear = daily.reduce((a, d) => a + (d.bear || 0), 0);
  const tiles: [string, number | null, string][] = [
    [
      "Messages vs volume",
      corr(
        pairs.map((p) => p.m),
        pairs.map((p) => p.v),
      ),
      "Same day",
    ],
    [
      "Messages vs size of move",
      corr(
        pairs.map((p) => p.m),
        pairs.map((p) => Math.abs(p.r)),
      ),
      "Same day, absolute return",
    ],
    [
      "Messages today vs return tomorrow",
      corr(
        nx.map((p) => p.m),
        nx.map((p) => p.next!),
      ),
      "Does chatter lead the price?",
    ],
  ];
  return (
    <div className="panel mt" data-module="chatter">
      <h3>{`Does chatter move ${cfg.company.ticker}?`}</h3>
      {pairs.length < 10 ? (
        <Empty title="No daily message counts">
          Daily StockTwits counts (social daily) over at least ten trading days fill this in.
        </Empty>
      ) : (
        <>
          <p className="note">{`Pearson correlation over ${pairs.length} trading days with StockTwits counts; 1 moves together, 0 unrelated, −1 opposite.`}</p>
          <div className="tiles mt" style={{ gridTemplateColumns: "repeat(4,minmax(0,1fr))" }}>
            {tiles.map(([l, r, c]) => (
              <div className="tile" key={l}>
                <span
                  className={"v chg " + (r == null ? "" : r > 0.3 ? "up" : r < -0.3 ? "down" : "")}
                >
                  {r == null ? "—" : r.toFixed(2)}
                </span>
                <span className="d">{l}</span>
                <span className="c">{c}</span>
              </div>
            ))}
            <div className="tile">
              <span className="v">
                {bull + bear ? Math.round((100 * bull) / (bull + bear)) + "%" : "—"}
              </span>
              <span className="d">Tagged bullish</span>
              <span className="c">{`${fmt(bull + bear)} tagged messages`}</span>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

/* ---------- supply ---------- */
function Supply() {
  const { today } = useDash();
  const { R, M } = useIntel();
  const last = R.length ? R[R.length - 1]![4] : null;
  type Row = [string, number, number, string | undefined];
  const rows: Row[] = [
    ...(M.warrants || []).map(([k, n, l]): Row => ["Warrants", k, n, l]),
    ...(M.options || []).map(([k, n, l]): Row => ["Options", k, n, l]),
  ];
  let itm = 0,
    itmCash = 0,
    tot = 0;
  rows.forEach(([, k, n]) => {
    tot += n;
    const m = last ? last / k - 1 : null;
    if (m != null && m >= 0) {
      itm += n;
      itmCash += n * k;
    }
  });
  const C = (M.calendar || []).slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const KC: Record<string, string> = {
    supply: "var(--k-filing)",
    data: "var(--k-report)",
    filing: "var(--k-investor)",
    index: "var(--k-milestone)",
  };
  return (
    <section id="i-supply" aria-labelledby="iu-h">
      <div className="sec-head">
        <div>
          <span className="eyebrow">Supply</span>
          <h2 id="iu-h">Overhang and calendar</h2>
          <p>
            Warrants and options that can become shares, measured against the last close, and the
            capital-market dates ahead.
          </p>
        </div>
      </div>
      <div className="grid2 fill">
        <div className="panel">
          <h3>Warrants and options</h3>
          <div className="tablebox mt">
            <table aria-label="Warrants and options">
              <thead>
                <tr>
                  <th>Instrument</th>
                  <th className="num">Strike</th>
                  <th className="num">Shares</th>
                  <th className="num">% of basic</th>
                  <th>vs last close</th>
                </tr>
              </thead>
              <tbody>
                {!rows.length ? (
                  <tr>
                    <td colSpan={5}>
                      <Empty>No overhang data</Empty>
                    </td>
                  </tr>
                ) : (
                  rows.map(([kind, k, n, label], i) => {
                    const m = last ? last / k - 1 : null;
                    return (
                      <tr key={i}>
                        <td className="acct">{kind + (label ? " · " + label : "")}</td>
                        <td className="num">
                          {"$" +
                            (+k).toFixed(
                              k % 1 && (String(k).split(".")[1]?.length ?? 0) > 2 ? 4 : 2,
                            )}
                        </td>
                        <td className="num">{fmt(n)}</td>
                        <td className="num">
                          {M.sharesBasic ? ((100 * n) / M.sharesBasic).toFixed(1) + "%" : "—"}
                        </td>
                        <td>
                          {m == null ? (
                            "—"
                          ) : m >= 0 ? (
                            <span className="tag warn">{`In the money · ${sp(m, 0)}`}</span>
                          ) : (
                            <span className="note">{`${sp(k / last! - 1, 0)} to strike`}</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          <p className="note mt">
            {last && M.sharesBasic
              ? `${fmt(tot)} shares sit in warrants and options, ${((100 * tot) / M.sharesBasic).toFixed(0)}% of basic shares. At $${last.toFixed(2)}, ${fmt(itm)} are in the money (about ${usd(itmCash)} if exercised for cash). Warrant terms allow cashless exercise when registration lapses, which adds shares without cash. Source: ${M.warrantSrc || "10-Q"}.`
              : ""}
          </p>
          <h3 style={{ marginTop: 16 }}>In and out of the money</h3>
          <div className="chart mt">
            <Bars
              rows={
                last && tot
                  ? [
                      { k: "In the money", v: itm },
                      { k: "Out of the money", v: tot - itm },
                    ]
                  : []
              }
              emptyMsg="Needs warrants, options and a last close."
              color="var(--k-investor)"
            />
          </div>
        </div>
        <div className="panel">
          <h3>Capital-markets calendar</h3>
          <div className="agenda mt">
            {C.map((c) => {
              const passed = c.done || c.date < today;
              return (
                <div
                  key={c.date + c.title}
                  className={"ev" + (c.tbc ? " tbc" : "")}
                  style={
                    {
                      "--c": KC[c.kind] || "var(--muted)",
                      opacity: passed ? 0.6 : undefined,
                    } as React.CSSProperties
                  }
                >
                  <div className="m">{`${short(c.date)} ${c.date.slice(0, 4)} · ${c.kind}${c.tbc ? " · to confirm" : ""}${passed ? " · passed" : ""}`}</div>
                  <div className="t">{c.title}</div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <SupplyBar />
    </section>
  );
}

/* ---------- strategy ---------- */
/** The scorecard when content sets none: computed measures only, no stated values. */
export const DEFAULT_SCORECARD: ScoreRow[] = [
  { measure: "20-day average volume", compute: "adv20" },
  { measure: "20-day average $ volume", compute: "dadv20" },
  { measure: "Daily float turnover", compute: "turnover" },
  { measure: "Institutional ownership", compute: "inst" },
  { measure: "Short interest", compute: "short" },
  { measure: "StockTwits watchers", compute: "watchers" },
  { measure: "IR alert sign-ups (program)", compute: "alerts" },
  { measure: "Short share of volume (20d)", compute: "shortVolShare" },
  { measure: "Est. spread (high/low)", compute: "spread" },
];

function Strategy() {
  const { data, cfg, txt, mine } = useDash();
  const issuer = isIssuer(cfg);
  const { R, M, ST } = useIntel();
  const l20 = R.slice(-20);
  const adv = l20.length ? l20.reduce((a, r) => a + (r[5] || 0), 0) / l20.length : null,
    dadv = l20.length ? l20.reduce((a, r) => a + (r[5] || 0) * r[4], 0) / l20.length : null;
  const si = (M.short || []).slice(-1)[0],
    wat = (ST.watchers || []).slice(-1)[0];
  const alerts = sum(
    mine(data.metrics)
      .filter((m) => m.metric === "alert_signups")
      .map((m) => num(m.value))
      .filter((x): x is number => x != null),
  );
  const est = spread(R.slice(-21));
  const mon: Record<string, number[]> = {};
  R.forEach((r) => (mon[r[0].slice(0, 7)] ||= []).push(r[4] * r[5]));
  const monthly = Object.keys(mon)
    .sort()
    .slice(-8)
    .map((m) => ({
      k: new Date(m + "-01T00:00:00").toLocaleString("en-US", { month: "short" }),
      v: Math.round(mon[m]!.reduce((a, b) => a + b, 0) / mon[m]!.length),
    }));
  const T = txt.intel.targets;
  // Every computed measure the scorecard can show: [value now, default source].
  const v60 = R.slice(-60);
  const med = (a: number[]) => {
    const x = [...a].sort((p, q) => p - q);
    return x.length ? x[Math.floor(x.length / 2)]! : null;
  };
  const medVol60 = med(v60.map((r) => r[5])),
    medDv60 = med(v60.map((r) => r[5] * r[4]));
  const ref = cfg.market.reference?.value;
  let streak = 0;
  for (let i = R.length - 1; ref != null && i >= 0 && R[i]![4] < ref; i--) streak++;
  const under30 = ref != null ? R.slice(-30).filter((r) => r[4] < ref).length : 0;
  const COMPUTE: Record<ScoreKey, [string, string]> = {
    adv20: [adv == null ? "—" : fmt(Math.round(adv)) + " sh", "Daily prices"],
    dadv20: [usd(dadv), "Daily prices"],
    turnover: [adv && M.float ? ((100 * adv) / M.float).toFixed(2) + "%" : "—", "Volume ÷ float"],
    inst: [M.instPct != null ? M.instPct + "%" : "—", M.ownSrc || "13F data"],
    short: [si ? fmt(si.shares) + " sh" : "—", "FINRA, bi-monthly"],
    watchers: [wat ? fmt(wat.value) : "—", "StockTwits"],
    alerts: [alerts == null ? "—" : fmt(alerts), "IR platform"],
    shortVolShare: [
      (() => {
        const sv = (M.shortVolume || []).slice(-20),
          t = sv.reduce((x, r) => x + r.total, 0);
        return t ? ((100 * sv.reduce((x, r) => x + r.short, 0)) / t).toFixed(0) + "%" : "—";
      })(),
      M.shortVolumeSrc || "FINRA Reg SHO",
    ],
    spread: [est == null ? "—" : (est * 100).toFixed(2) + "%", "Corwin–Schultz, 20 sessions"],
    medDv60: [usd(medDv60), "Daily prices, median of 60 sessions"],
    sessionsTo100k: [
      medVol60 ? (1e5 / medVol60).toFixed(1) + " sessions" : "—",
      "100,000 shares ÷ median daily volume, 60 sessions",
    ],
    refStreak: [
      ref == null ? "—" : streak ? `${streak} closes under $${ref}` : `Above $${ref}`,
      ref == null ? "Needs a reference line" : `${under30} of the last 30 closes under $${ref}`,
    ],
    warrantsOut: [
      fmt((M.warrants || []).reduce((a, w) => a + w[1], 0) || null),
      M.warrantSrc || "10-Q",
    ],
    optionsOut: [fmt((M.options || []).reduce((a, w) => a + w[1], 0) || null), "10-Q"],
  };
  const rows: ScoreRow[] = txt.intel.scorecard ?? DEFAULT_SCORECARD;
  const S: [string, string, string, string][] = rows.map((r) => {
    let [v, src] = r.compute ? COMPUTE[r.compute] : [r.value ?? "—", ""];
    const p = r.participation;
    if (r.compute === "sessionsTo100k" && p != null && p > 0 && p <= 1) {
      v = medVol60 ? (1e5 / (medVol60 * p)).toFixed(1) + " sessions" : "—";
      src = `100,000 shares ÷ ${+(p * 100).toFixed(1)}% of median daily volume, 60 sessions`;
    }
    return [
      r.measure,
      v,
      r.target ?? T[r.measure] ?? "Set after baseline",
      r.source ?? txt.intel.sources?.[r.measure] ?? src,
    ];
  });
  return (
    <section id="i-strategy" aria-labelledby="ist-h">
      <div className="sec-head">
        <div>
          <span className="eyebrow">Strategy</span>
          <h2 id="ist-h">{issuer ? "Price and liquidity plan" : "Plan and scorecard"}</h2>
          <p>
            {txt.intros.strategy ??
              (issuer
                ? "The plan, phase by phase, and the liquidity measures it is judged by."
                : "The plan, phase by phase, and the measures it is judged by.")}
          </p>
        </div>
      </div>
      <div className="plan">
        {txt.intel.strategy.map((p, pi) => (
          <div className="phase" key={pi}>
            <div className="ph">
              <b>
                {p.t} <BasisTag basis={p.basis} what="Proposed" />
              </b>
              <span className="eyebrow">{p.owner ? `${p.w} · ${p.owner}` : p.w}</span>
              <span>{p.why}</span>
            </div>
            <ul>
              {p.items.map(([t, d, k], ii) => (
                // Keyed by position: two items may share a title. Empty parts render nothing.
                <li key={ii}>
                  {t ? <b>{t + ". "}</b> : null}
                  {d}
                  {k ? <span className="k">Measure: {k}</span> : null}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      {txt.intel.strategy.some((p) => p.basis === "editorial") ? (
        <p className="note mt" data-caveat="editorial-strategy">
          Phases tagged editorial are plans the dashboard team proposes from the cited material, not
          a programme the company has stated.
        </p>
      ) : null}
      <div className="grid2 fill mt">
        <div className="panel">
          <h3>{issuer ? "Liquidity scorecard" : "Scorecard"}</h3>
          <p className="note">
            Baselines computed from the data on this page. Targets are starting points for the board
            to set.
          </p>
          <div className="tablebox mt">
            <table className="score" aria-label="Liquidity scorecard">
              <thead>
                <tr>
                  <th>Measure</th>
                  <th className="num">Now</th>
                  <th>{`Target by ${txt.intel.targetBy}`}</th>
                  <th>Source</th>
                </tr>
              </thead>
              <tbody>
                {S.map(([a, b, c, d], i) => (
                  <tr key={i}>
                    <td className="acct">{a}</td>
                    <td className="num base">{b}</td>
                    <td>{c}</td>
                    <td className="note">{d}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="rail">
          <div className="panel">
            <h3>Lines the plan does not cross</h3>
            <div className="rules mt" style={{ gridTemplateColumns: "minmax(0,1fr)" }}>
              <div className="dont">
                <b>Never</b>
                <ul>
                  {txt.intel.never.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
          {/* Dollars traded is a measure of a security. A non-issuer has none, so the panel is left
              out with the rest of the market modules rather than asking for prices that cannot exist. */}
          {issuer ? (
            <div className="panel">
              <h3>Dollar volume by month</h3>
              <p className="note">
                Average dollars traded a day; the liquidity the plan works to raise.
              </p>
              <div className="chart mt">
                <Cols rows={monthly} emptyMsg="Needs daily prices." color="var(--sky)" />
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

function IntelFooter() {
  const { cfg } = useDash();
  const { M } = useIntel();
  return (
    <footer>
      <span>
        {M.sources
          ? "Sources: " +
            M.sources.join("; ") +
            ". Snapshot " +
            (M.asof
              ? new Date(M.asof).toLocaleString("en-US", {
                  month: "short",
                  day: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                })
              : "") +
            "."
          : "Sources load with the data."}
      </span>
      {cfg.footer.disclaimers.map((d) => (
        <span key={d}>{d}</span>
      ))}
      <span>
        Market data are delayed daily closes, not live quotes. Event attribution is analytical
        judgement; returns against {cfg.market.benchmark.label} are a simple market adjustment, not
        a full event-study model. Nothing here is investment advice or a forecast of the share
        price.
      </span>
    </footer>
  );
}
