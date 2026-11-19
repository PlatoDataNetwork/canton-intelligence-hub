// @ts-nocheck — imported CIP code, kept close to the source project.
// Modern dynamic chart of the CIPX Index level since CIP Inception (May 1, 2026).
// Visual style matches the Dashboard portfolio chart (gradient AreaChart,
// primary stroke, soft rounded card surface).
import { useEffect, useMemo, useState } from "react";
import {
  ComposedChart,
  Area,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
  Legend,
} from "recharts";
import { Activity, RefreshCw, Sparkles, TrendingUp, TrendingDown, GitCompareArrows } from "lucide-react";
import { Badge } from "@/sip/components/ui/badge";
import { Button } from "@/sip/components/ui/button";
import { ANALYST_SYMBOLS } from "@/sip/lib/analystSymbols";
import {
  computeDollarWeightedSeries,
  sipIndexValueFromReturns,
  sipIndexValueWithModeledAlpha,
  SIP_INDEX_BASE,
  SIP_INDEX_INCEPTION,
  SIP_INDEX_INCEPTION_LABEL,
  SIP_INDEX_INCEPTION_TS,
  SIP_INDEX_INCEPTION_BASELINE,
  SIP_INDEX_TICKERS,
  SIP_INDEX_WEIGHTS,
  SIP_INDEX_Y_SYMBOLS,
} from "@/sip/lib/sipIndex";
import { fetchChart, fetchQuotes, type YahooQuote } from "@/sip/lib/yahoo";
interface IndexPoint {
  t: number;
  date: string;
  value: number;          // true daily-rebalanced CIPX Index value
  modeled?: number;       // optional overlay: same series + asymmetric alpha boost
  indexed: number;        // CIPX indexed to 100 at inception
  [ticker: string]: number | string | undefined;
}
const fmtUSD = (n: number) =>
  n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const RANGES: { label: string; days: number | null }[] = [
  { label: "7D", days: 7 },
  { label: "30D", days: 30 },
  { label: "90D", days: 90 },
  { label: "All", days: null },
];
// High-contrast palette so component overlays stand out clearly against the
// primary CIPX Index area fill.
const COMPONENT_COLORS: Record<string, string> = {
  MSTR: "#39ff14", // neon green
  STRC: "#1e90ff", // blue
  STRD: "#b026ff", // purple
  STRK: "#ff2bd6", // pink
  STRF: "#00ff9f", // mint neon green
  BTC:  "#4dc4ff", // bright blue (distinct from CIP orange)
};
const SipIndexInceptionChart = () => {
  const [series, setSeries] = useState<IndexPoint[]>([]);
  const [liveValue, setLiveValue] = useState<number | null>(null);
  const [liveChangePct, setLiveChangePct] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [range, setRange] = useState<string>("All");
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [compareOn, setCompareOn] = useState(true);
  const [sipOn, setSipOn] = useState(true);
  const [modeledOn, setModeledOn] = useState(false);
  const [enabledTickers, setEnabledTickers] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(SIP_INDEX_TICKERS.map((t) => [t, true])),
  );
  const [livePrices, setLivePrices] = useState<Record<string, number>>({});
  const load = async () => {
    setRefreshing(true);
    try {
      const constituents = ANALYST_SYMBOLS.filter((s) => SIP_INDEX_WEIGHTS[s.ticker]);
      const [charts, quotes] = await Promise.all([
        Promise.all(constituents.map((s) => fetchChart(s.ySymbol, "6mo", "1d"))),
        fetchQuotes(SIP_INDEX_Y_SYMBOLS).catch(() => [] as YahooQuote[]),
      ]);
      const perTicker: { ticker: string; baseline: number | null; byDay: Map<string, number> }[] =
        constituents.map((s, i) => {
          const candles = charts[i].candles ?? [];
          const fromInception = candles.filter(
            (c) => c.t >= SIP_INDEX_INCEPTION_TS && c.c != null,
          );
          // Anchor each ticker to the canonical May 1, 2026 baseline so the
          // chart's per-day CIP value matches the protocol math exactly.
          const baseline =
            SIP_INDEX_INCEPTION_BASELINE[s.ticker] ?? fromInception[0]?.c ?? null;
          const byDay = new Map<string, number>();
          for (const c of fromInception) {
            if (c.c != null) {
              const d = new Date(c.t);
              const k = d.toISOString().slice(0, 10);
              byDay.set(k, c.c);
            }
          }
          return { ticker: s.ticker, baseline, byDay };
        });
      // Build the union of trading days across all tickers (>= inception).
      const dayKeys = new Set<string>([SIP_INDEX_INCEPTION]);
      for (const p of perTicker) for (const k of p.byDay.keys()) dayKeys.add(k);
      const sortedDays = Array.from(dayKeys).sort();

      // Per-ticker aligned daily closes, forward-filled from the baseline so
      // every ticker has a value for every day. Day 0 = baseline → all returns
      // start at 0 → index value starts at exactly 1000.00.
      const closesByTicker: Record<string, number[]> = {};
      const pxByDay: { ticker: string; closes: (number | null)[] }[] = [];
      for (const p of perTicker) {
        if (!p.baseline) continue;
        const series: number[] = [];
        const rawSeries: (number | null)[] = [];
        let last = p.baseline;
        for (const day of sortedDays) {
          if (day === SIP_INDEX_INCEPTION) {
            series.push(p.baseline);
            rawSeries.push(p.baseline);
            continue;
          }
          const close = p.byDay.get(day);
          if (close != null) last = close;
          series.push(last);
          rawSeries.push(close ?? null);
        }
        closesByTicker[p.ticker] = series;
        pxByDay.push({ ticker: p.ticker, closes: rawSeries });
      }

      // Dollar-weighted (equal-dollar at inception, buy-and-hold) series.
      const rebalanced = computeDollarWeightedSeries(closesByTicker);

      // Optional modeled-alpha overlay: apply the asymmetric boost to the
      // SAME daily-rebalanced cumulative return path.
      const modeledSeries = rebalanced.map((v) => {
        const ret = v / SIP_INDEX_BASE - 1;
        const boost = (ret >= 0 ? 9 : 9 * 0.35) / 100;
        return SIP_INDEX_BASE * (1 + ret + boost);
      });

      const points: IndexPoint[] = sortedDays.map((day, i) => {
        const ts = new Date(day + "T00:00:00Z").getTime();
        const value = rebalanced[i] ?? SIP_INDEX_BASE;
        const point: IndexPoint = {
          t: ts,
          date: day,
          value,
          modeled: modeledSeries[i],
          indexed: (value / SIP_INDEX_BASE) * 100,
        };
        for (const p of pxByDay) {
          const px = p.closes[i] ?? closesByTicker[p.ticker][i];
          if (px != null) {
            point[`${p.ticker}_px`] = px;
            const base = SIP_INDEX_INCEPTION_BASELINE[p.ticker];
            if (base) point[p.ticker] = (px / base) * 100;
          }
        }
        return point;
      });

      // Merge today's intraday quote as the latest bar so the headline ticks
      // live. Pure price return vs baseline — no dividend accrual layered in.
      const qMap = new Map(quotes.map((q) => [q.symbol, q]));
      const liveReturns: Record<string, number> = {};
      const livePxMap: Record<string, number> = {};
      const liveTickerVals: Record<string, number> = {};
      let any = false;
      for (const s of constituents) {
        const base = SIP_INDEX_INCEPTION_BASELINE[s.ticker];
        const px = qMap.get(s.ySymbol)?.regularMarketPrice;
        if (base && px != null) {
          liveReturns[s.ticker] = px / base - 1;
          livePxMap[s.ticker] = px;
          liveTickerVals[s.ticker] = (px / base) * 100;
          liveTickerVals[`${s.ticker}_px`] = px;
          any = true;
        }
      }
      if (any) {
        // Use the buy-and-hold equal-weight approximation for the live tip;
        // it equals the daily-rebalanced cumulative on day 0 and stays within
        // the rebalancing-dispersion band thereafter.
        const liveValRaw = sipIndexValueFromReturns(liveReturns);
        const liveModeled = sipIndexValueWithModeledAlpha(liveReturns);
        const nowTs = Date.now();
        const todayKey = new Date(nowTs).toISOString().slice(0, 10);
        const liveDayTs = new Date(todayKey + "T00:00:00Z").getTime();
        const lastPt = points[points.length - 1];
        const merged: IndexPoint = {
          ...(lastPt && lastPt.date === todayKey ? lastPt : ({} as IndexPoint)),
          t: liveDayTs,
          date: todayKey,
          value: liveValRaw,
          modeled: liveModeled,
          indexed: (liveValRaw / SIP_INDEX_BASE) * 100,
          ...liveTickerVals,
        };
        if (lastPt && lastPt.date === todayKey) {
          points[points.length - 1] = merged;
        } else {
          points.push(merged);
        }
        // 24h change = today's live value vs yesterday's daily-rebalanced close.
        const prev = lastPt && lastPt.date !== todayKey
          ? lastPt.value
          : points.length > 1 ? points[points.length - 2].value : liveValRaw;
        setLiveValue(liveValRaw);
        setLiveChangePct(prev > 0 ? ((liveValRaw - prev) / prev) * 100 : 0);
        setLivePrices(livePxMap);
      } else if (points.length) {
        setLiveValue(points[points.length - 1].value);
        setLiveChangePct(0);
      }
      setSeries(points);
      setUpdatedAt(new Date());
    } catch (e) {
      console.error("[SipIndexInceptionChart] load failed", e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };
  useEffect(() => {
    load();
    const t = setInterval(load, 60_000);
    return () => clearInterval(t);
  }, []);
  const filtered = useMemo(() => {
    if (range === "All" || !series.length) return series;
    const days = RANGES.find((r) => r.label === range)?.days ?? null;
    if (!days) return series;
    const cutoff = Date.now() - days * 24 * 3600 * 1000;
    return series.filter((p) => p.t >= cutoff);
  }, [series, range]);
  const last = liveValue ?? (series.length ? series[series.length - 1].value : SIP_INDEX_BASE);
  const first = filtered.length ? filtered[0].value : SIP_INDEX_BASE;
  const inceptionDelta = last - SIP_INDEX_BASE;
  const inceptionPct = (inceptionDelta / SIP_INDEX_BASE) * 100;
  const rangeDelta = last - first;
  const rangePct = first > 0 ? (rangeDelta / first) * 100 : 0;
  const dayPct = liveValue != null
    ? liveChangePct
    : (() => {
        const prev = series.length > 1 ? series[series.length - 2].value : last;
        return prev > 0 ? ((last - prev) / prev) * 100 : 0;
      })();
  const positive = inceptionPct >= 0;
  const toggleTicker = (t: string) =>
    setEnabledTickers((prev) => ({ ...prev, [t]: !prev[t] }));
  return (
    <div className="relative overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-card via-card to-primary/5 p-5 sm:p-6">
      {/* Header — title/value left, refresh right */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground">
            <Activity className="h-3.5 w-3.5" />
            CIPX Index · since CIP Inception ({SIP_INDEX_INCEPTION_LABEL})
          </div>
          <div className="mt-1.5 flex flex-wrap items-baseline gap-3">
            <div className="text-3xl sm:text-4xl font-bold text-foreground tabular-nums">
              {fmtUSD(last)}
            </div>
            <Badge
              variant="secondary"
              className={`gap-1 ${positive ? "text-emerald-400" : "text-rose-400"}`}
            >
              {positive ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
              {positive ? "+" : ""}
              {inceptionPct.toFixed(2)}% · since CIP Inception
            </Badge>
            <Badge
              variant="outline"
              className={`gap-1 text-[10px] ${dayPct >= 0 ? "text-emerald-400" : "text-rose-400"}`}
            >
              {dayPct >= 0 ? "+" : ""}
              {dayPct.toFixed(2)}% · 24h
            </Badge>
          </div>
          <div className="mt-1 text-xs text-muted-foreground">
            Dollar-weighted basket (equal $ allocation at CIP Inception, buy-and-hold)
            of MSTR, STRC, STRD, STRK, STRF & BTC ·
            value = 1,000 × (1/6) · Σ (priceᵢ,t / priceᵢ,{SIP_INDEX_INCEPTION_LABEL}) ·
            base = 1,000 on {SIP_INDEX_INCEPTION_LABEL}
            {updatedAt && (
              <span className="ml-2 opacity-70">
                · updated {updatedAt.toLocaleTimeString()}
              </span>
            )}
          </div>
        </div>
        <Button
          type="button"
          size="icon"
          variant="outline"
          onClick={load}
          disabled={refreshing}
          className="h-8 w-8"
          aria-label="Refresh"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
        </Button>
      </div>
      {/* Toolbar — compare on the left, time frame pushed to the right */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant={compareOn ? "default" : "outline"}
            onClick={() => setCompareOn((v) => !v)}
            className="h-7 gap-1.5 text-[11px]"
          >
            <GitCompareArrows className="h-3.5 w-3.5" />
            Compare components
          </Button>
          <Button
            type="button"
            size="sm"
            variant={modeledOn ? "default" : "outline"}
            onClick={() => setModeledOn((v) => !v)}
            className="h-7 gap-1.5 text-[11px]"
            title="Overlay an illustrative rebalance-harvest alpha (+9% / +3.15%) on the raw index — not the live print"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Modeled alpha
          </Button>
          {compareOn && (
            <div className="flex flex-wrap items-center gap-1">
              {/* CIP itself is now a toggleable option */}
              <button
                type="button"
                onClick={() => setSipOn((v) => !v)}
                className={`flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                  sipOn
                    ? "border-[#f97316]/60 bg-[#f97316]/10 text-foreground"
                    : "border-border/50 bg-transparent text-muted-foreground/60"
                }`}
                aria-pressed={sipOn}
              >
                <span
                  className="inline-block h-2 w-2 rounded-full"
                  style={{ background: sipOn ? "#f97316" : "color-mix(in srgb, var(--muted-foreground) 40%, transparent)" }}
                />
                CIP
              </button>
              {SIP_INDEX_TICKERS.map((t) => {
                const on = enabledTickers[t];
                const color = COMPONENT_COLORS[t] ?? "#f97316";
                const px = livePrices[t];
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => toggleTicker(t)}
                    className={`flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-medium transition-colors ${
                      on
                        ? "border-border bg-background/60 text-foreground"
                        : "border-border/50 bg-transparent text-muted-foreground/60"
                    }`}
                    aria-pressed={on}
                    title={px != null ? `${t} · $${fmtUSD(px)}` : t}
                  >
                    <span
                      className="inline-block h-2 w-2 rounded-full"
                      style={{ background: on ? color : "color-mix(in srgb, var(--muted-foreground) 40%, transparent)" }}
                    />
                    {t}
                    {px != null && (
                      <span className="text-muted-foreground/80 tabular-nums">
                        ${fmtUSD(px)}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
        <div className="ml-auto flex items-center gap-1 rounded-lg border border-border bg-background/50 p-0.5">
          {RANGES.map((r) => (
            <button
              key={r.label}
              type="button"
              onClick={() => setRange(r.label)}
              className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                range === r.label
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>
      {/* Chart */}
      <div className="mt-4 h-[260px] sm:h-[320px] w-full min-w-0">
        {loading && !series.length ? (
          <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
            <Sparkles className="mr-2 h-4 w-4 animate-pulse" />
            Loading CIP Inception series…
          </div>
        ) : (
          <ResponsiveContainer width="99%" height="100%" debounce={50}>
            <ComposedChart data={filtered} margin={{ top: 8, right: 12, left: 0, bottom: 24 }}>
              <defs>
                <linearGradient id="sipIndexGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#f97316" stopOpacity={0.55} />
                  <stop offset="100%" stopColor="#f97316" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} opacity={0.4} />
              <XAxis
                dataKey="t"
                type="number"
                domain={["dataMin", "dataMax"]}
                tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                tickFormatter={(v: number) =>
                  new Date(v).toLocaleDateString("en-US", { month: "short", day: "numeric" })
                }
                axisLine={false}
                tickLine={false}
                minTickGap={32}
              />
              <YAxis
                yAxisId="sip"
                domain={["auto", "auto"]}
                tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                tickFormatter={(v: number) =>
                  v.toLocaleString("en-US", { maximumFractionDigits: 0 })
                }
                axisLine={false}
                tickLine={false}
                width={56}
              />
              {compareOn && (
                <YAxis
                  yAxisId="cmp"
                  orientation="right"
                  domain={["auto", "auto"]}
                  tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                  tickFormatter={(v: number) => `${v.toFixed(0)}`}
                  axisLine={false}
                  tickLine={false}
                  width={40}
                  label={{
                    value: "Indexed = 100",
                    angle: -90,
                    position: "insideRight",
                    fontSize: 10,
                    fill: "var(--muted-foreground)",
                  }}
                />
              )}
              <Tooltip
                cursor={{ stroke: "var(--border)", strokeWidth: 1 }}
                wrapperStyle={{ outline: "none" }}
                content={({ active: tipActive, payload }) => {
                  if (!tipActive || !payload || !payload.length) return null;
                  const point = payload[0]?.payload as IndexPoint | undefined;
                  if (!point) return null;
                  const idx = series.findIndex((p) => p.t === point.t);
                  const prev = idx > 0 ? series[idx - 1] : null;
                  const sipVal = point.value;
                  const dPct = prev && prev.value > 0 ? ((sipVal - prev.value) / prev.value) * 100 : 0;
                  const incPct = ((sipVal - SIP_INDEX_BASE) / SIP_INDEX_BASE) * 100;
                  const fmtPct = (n: number) =>
                    `${n >= 0 ? "+" : ""}${n.toFixed(2)}%`;
                  const dateLabel = new Date(point.t).toLocaleDateString("en-US", {
                    weekday: "short",
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  });
                  return (
                    <div className="rounded-xl border border-border bg-popover/95 backdrop-blur-md shadow-xl p-3 min-w-[300px]">
                      {/* Header: date */}
                      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                        {dateLabel}
                      </div>
                      {/* Unified grid — CIP alongside components */}
                      <div className="mt-2 grid grid-cols-[auto_1fr_auto_auto_auto] gap-x-3 gap-y-1 text-[11px] tabular-nums">
                        <div className="col-span-5 grid grid-cols-[auto_1fr_auto_auto_auto] gap-x-3 text-[9px] uppercase tracking-wider text-muted-foreground/70 pb-1 border-b border-border/60">
                          <span></span>
                          <span>Asset</span>
                          <span className="text-right">Price</span>
                          <span className="text-right">24h</span>
                          <span className="text-right">Since 05/01/26</span>
                        </div>
                        {/* CIP row */}
                        <span
                          className="inline-block h-2 w-2 rounded-full self-center"
                          style={{ background: "#f97316" }}
                        />
                        <span className="text-foreground font-semibold">CIP</span>
                        <span className="text-right text-foreground font-semibold">
                          {fmtUSD(sipVal)}
                        </span>
                        <span className={`text-right ${dPct >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                          {fmtPct(dPct)}
                        </span>
                        <span className={`text-right ${incPct >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                          {fmtPct(incPct)}
                        </span>
                        {SIP_INDEX_TICKERS.map((t) => {
                          const px = (point as any)[`${t}_px`] as number | undefined;
                          const prevPx = prev ? ((prev as any)[`${t}_px`] as number | undefined) : undefined;
                          const tPct = px != null && prevPx != null && prevPx > 0
                            ? ((px - prevPx) / prevPx) * 100
                            : null;
                          const baseline = SIP_INDEX_INCEPTION_BASELINE[t];
                          const incTPct = px != null && baseline
                            ? ((px - baseline) / baseline) * 100
                            : null;
                          const color = COMPONENT_COLORS[t] ?? "#f97316";
                          return (
                            <div key={t} className="contents">
                              <span
                                className="inline-block h-2 w-2 rounded-full self-center"
                                style={{ background: color }}
                              />
                              <span className="text-foreground/90 font-medium">{t}</span>
                              <span className="text-right text-foreground">
                                {px != null ? `$${fmtUSD(px)}` : "—"}
                              </span>
                              <span
                                className={`text-right ${
                                  tPct == null
                                    ? "text-muted-foreground"
                                    : tPct >= 0
                                    ? "text-emerald-400"
                                    : "text-rose-400"
                                }`}
                              >
                                {tPct == null ? "—" : fmtPct(tPct)}
                              </span>
                              <span
                                className={`text-right ${
                                  incTPct == null
                                    ? "text-muted-foreground"
                                    : incTPct >= 0
                                    ? "text-emerald-400"
                                    : "text-rose-400"
                                }`}
                              >
                                {incTPct == null ? "—" : fmtPct(incTPct)}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                }}
              />
              {compareOn && (
                <Legend
                  layout="horizontal"
                  verticalAlign="bottom"
                  align="center"
                  height={28}
                  wrapperStyle={{ fontSize: 11 }}
                />
              )}
              {sipOn && (
                <Area
                  yAxisId="sip"
                  type="monotone"
                  dataKey="value"
                  name="CIPX Index"
                  stroke="#f97316"
                  strokeWidth={2}
                  fill="url(#sipIndexGrad)"
                />
              )}
              {modeledOn && (
                <Line
                  yAxisId="sip"
                  type="monotone"
                  dataKey="modeled"
                  name="Modeled alpha (illustrative)"
                  stroke="#f97316"
                  strokeWidth={1.5}
                  strokeDasharray="4 4"
                  dot={false}
                  isAnimationActive={false}
                />
              )}
              {compareOn &&
                SIP_INDEX_TICKERS.filter((t) => enabledTickers[t]).map((t) => (
                  <Line
                    key={t}
                    yAxisId="cmp"
                    type="monotone"
                    dataKey={t}
                    name={t}
                    stroke={COMPONENT_COLORS[t]}
                    strokeWidth={2}
                    dot={false}
                    activeDot={{ r: 4, strokeWidth: 0 }}
                    isAnimationActive={false}
                  />
                ))}
            </ComposedChart>
          </ResponsiveContainer>
        )}
      </div>
      {/* Footer stats — accurate index performance metrics */}
      {(() => {
        // Compute over the FULL inception series so metrics reflect index
        // performance, not the visible window. The visible-range metric is
        // surfaced separately as "Range Δ".
        const all = series;
        const ath = all.reduce((m, p) => (p.value > m.value ? p : m), all[0] ?? { value: SIP_INDEX_BASE, date: SIP_INDEX_INCEPTION });
        // Max drawdown: largest peak-to-trough % drop along the path.
        let peak = -Infinity;
        let maxDD = 0;
        for (const p of all) {
          if (p.value > peak) peak = p.value;
          if (peak > 0) {
            const dd = (p.value - peak) / peak;
            if (dd < maxDD) maxDD = dd;
          }
        }
        const sinceIncepPct = inceptionPct;
        const fmtDate = (s: string) =>
          new Date(s + "T00:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric" });
        const pctFor = (ticker: string) => {
          const px = livePrices[ticker];
          const base = SIP_INDEX_INCEPTION_BASELINE[ticker];
          if (px == null || !base) return null;
          return (px / base - 1) * 100;
        };
        const mstrPct = pctFor("MSTR");
        const btcPct = pctFor("BTC");
        return (
          <div className="mt-3 space-y-3">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Stat
                label="Index Value"
                value={fmtUSD(last)}
                tone={sinceIncepPct >= 0 ? "up" : "down"}
              />
              <Stat
                label="24H Δ"
                value={`${dayPct >= 0 ? "+" : ""}${dayPct.toFixed(2)}%`}
                tone={dayPct >= 0 ? "up" : "down"}
              />
              <Stat
                label={`ATH · ${fmtDate(ath.date)}`}
                value={fmtUSD(ath.value)}
                tone="up"
              />
              <Stat
                label="Max Drawdown"
                value={`${(maxDD * 100).toFixed(2)}%`}
                tone={maxDD < 0 ? "down" : undefined}
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <Stat
                label={"Since CIP Inception"}
                ticker="CIP"
                accent="#f97316"
                value={`${sinceIncepPct >= 0 ? "+" : ""}${sinceIncepPct.toFixed(2)}%`}
                tone={sinceIncepPct >= 0 ? "up" : "down"}
              />
              <Stat
                label={"Since CIP Inception"}
                ticker="MSTR"
                accent={COMPONENT_COLORS.MSTR}
                value={
                  mstrPct == null
                    ? "—"
                    : `${mstrPct >= 0 ? "+" : ""}${mstrPct.toFixed(2)}%`
                }
                tone={mstrPct == null ? undefined : mstrPct >= 0 ? "up" : "down"}
              />
              <Stat
                label={"Since CIP Inception"}
                ticker="BTC"
                accent={COMPONENT_COLORS.BTC}
                value={
                  btcPct == null
                    ? "—"
                    : `${btcPct >= 0 ? "+" : ""}${btcPct.toFixed(2)}%`
                }
                tone={btcPct == null ? undefined : btcPct >= 0 ? "up" : "down"}
              />
              {(() => {
                const strcPct = pctFor("STRC");
                return (
                  <Stat
                    label={"Since CIP Inception"}
                    ticker="STRC"
                    accent={COMPONENT_COLORS.STRC}
                    value={
                      strcPct == null
                        ? "—"
                        : `${strcPct >= 0 ? "+" : ""}${strcPct.toFixed(2)}%`
                    }
                    tone={strcPct == null ? undefined : strcPct >= 0 ? "up" : "down"}
                  />
                );
              })()}
            </div>
          </div>
        );
      })()}
    </div>
  );
};
const Stat = ({
  label,
  value,
  tone,
  ticker,
  accent,
}: {
  label: string;
  value: string;
  tone?: "up" | "down";
  ticker?: string;
  accent?: string;
}) => (
  <div
    className="relative overflow-hidden rounded-xl border border-border bg-background/40 px-5 py-5 min-h-[120px] flex flex-col justify-between"
    style={
      accent
        ? {
            background: `linear-gradient(135deg, ${accent}10 0%, color-mix(in srgb, var(--background) 40%, transparent) 60%)`,
            borderColor: `${accent}40`,
          }
        : undefined
    }
  >
    {accent && (
      <span
        aria-hidden
        className="absolute left-0 top-0 h-full w-1"
        style={{ background: accent }}
      />
    )}
    <div className="flex items-center gap-2">
      {ticker && (
        <span
          className="rounded-md px-1.5 py-0.5 text-[10px] font-bold tracking-wider"
          style={
            accent
              ? { background: `${accent}22`, color: accent, border: `1px solid ${accent}55` }
              : undefined
          }
        >
          {ticker}
        </span>
      )}
      <div className="text-[11px] uppercase tracking-wider text-muted-foreground">
        {label}
      </div>
    </div>
    <div
      className={`mt-2 text-2xl sm:text-3xl font-bold tabular-nums ${
        tone === "up" ? "text-emerald-400" : tone === "down" ? "text-rose-400" : "text-foreground"
      }`}
    >
      {value}
    </div>
  </div>
);
export default SipIndexInceptionChart;
