// @ts-nocheck — imported CIP code, kept close to the source project.
// Weighted-contribution view of the CIPX Index.
// For every trading day since CIP Inception, each constituent contributes
//   contribᵢ(t) = (1/6) · (priceᵢ,t / priceᵢ,inception − 1) · SIP_INDEX_BASE
// and Σ contribᵢ(t) = CIPX Index value(t) − SIP_INDEX_BASE.
// This chart stacks the per-leg contributions so the band sums to the
// cumulative index gain/loss in basis-point-equivalent dollars.
import { useEffect, useMemo, useState } from "react";
import {
  ComposedChart,
  Area,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
  Legend,
} from "recharts";
import { Activity, RefreshCw, Scale, TrendingDown, TrendingUp } from "lucide-react";
import { Badge } from "@/sip/components/ui/badge";
import { Button } from "@/sip/components/ui/button";
import { ANALYST_SYMBOLS } from "@/sip/lib/analystSymbols";
import {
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

interface ContribPoint {
  t: number;
  date: string;
  total: number; // CIPX index value − base (net cumulative $ contribution)
  [ticker: string]: number | string;
}

const COMPONENT_COLORS: Record<string, string> = {
  MSTR: "#39ff14",
  STRC: "#1e90ff",
  STRD: "#b026ff",
  STRK: "#ff2bd6",
  STRF: "#00ff9f",
  BTC: "#4dc4ff",
};

const RANGES: { label: string; days: number | null }[] = [
  { label: "7D", days: 7 },
  { label: "30D", days: 30 },
  { label: "90D", days: 90 },
  { label: "All", days: null },
];

const fmtUSD = (n: number) =>
  `${n >= 0 ? "+" : "−"}$${Math.abs(n).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const fmtPct = (n: number) =>
  `${n >= 0 ? "+" : ""}${n.toFixed(2)}%`;

const SipIndexWeightedContributionChart = () => {
  const [series, setSeries] = useState<ContribPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [range, setRange] = useState<string>("All");
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [enabled, setEnabled] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(SIP_INDEX_TICKERS.map((t) => [t, true])),
  );

  const load = async () => {
    setRefreshing(true);
    try {
      const constituents = ANALYST_SYMBOLS.filter(
        (s) => SIP_INDEX_WEIGHTS[s.ticker],
      );
      const [charts, quotes] = await Promise.all([
        Promise.all(constituents.map((s) => fetchChart(s.ySymbol, "6mo", "1d"))),
        fetchQuotes(SIP_INDEX_Y_SYMBOLS).catch(() => [] as YahooQuote[]),
      ]);

      // Align all tickers on a common set of trading days from inception.
      const perTicker = constituents.map((s, i) => {
        const candles = charts[i].candles ?? [];
        const fromInception = candles.filter(
          (c) => c.t >= SIP_INDEX_INCEPTION_TS && c.c != null,
        );
        const baseline =
          SIP_INDEX_INCEPTION_BASELINE[s.ticker] ?? fromInception[0]?.c ?? null;
        const byDay = new Map<string, number>();
        for (const c of fromInception) {
          if (c.c != null) {
            const k = new Date(c.t).toISOString().slice(0, 10);
            byDay.set(k, c.c);
          }
        }
        return { ticker: s.ticker, baseline, byDay };
      });

      const dayKeys = new Set<string>([SIP_INDEX_INCEPTION]);
      for (const p of perTicker) for (const k of p.byDay.keys()) dayKeys.add(k);
      const sortedDays = Array.from(dayKeys).sort();

      // Forward-fill aligned closes per ticker.
      const closesByTicker: Record<string, number[]> = {};
      for (const p of perTicker) {
        if (!p.baseline) continue;
        const out: number[] = [];
        let last = p.baseline;
        for (const day of sortedDays) {
          if (day === SIP_INDEX_INCEPTION) {
            out.push(p.baseline);
            continue;
          }
          const c = p.byDay.get(day);
          if (c != null) last = c;
          out.push(last);
        }
        closesByTicker[p.ticker] = out;
      }

      // Build per-day weighted contributions = SIP_INDEX_BASE * w * (px/base − 1).
      const w = 1 / SIP_INDEX_TICKERS.length;
      const points: ContribPoint[] = sortedDays.map((day, i) => {
        const ts = new Date(day + "T00:00:00Z").getTime();
        const point: ContribPoint = { t: ts, date: day, total: 0 };
        let total = 0;
        for (const t of SIP_INDEX_TICKERS) {
          const closes = closesByTicker[t];
          const base = SIP_INDEX_INCEPTION_BASELINE[t];
          const px = closes?.[i];
          const contrib =
            px != null && base ? SIP_INDEX_BASE * w * (px / base - 1) : 0;
          point[t] = contrib;
          total += contrib;
        }
        point.total = total;
        return point;
      });

      // Merge live quotes as the latest bar.
      const qMap = new Map(quotes.map((q) => [q.symbol, q]));
      const liveContribs: Record<string, number> = {};
      let liveTotal = 0;
      let any = false;
      for (const s of constituents) {
        const base = SIP_INDEX_INCEPTION_BASELINE[s.ticker];
        const px = qMap.get(s.ySymbol)?.regularMarketPrice;
        if (base && px != null) {
          const c = SIP_INDEX_BASE * w * (px / base - 1);
          liveContribs[s.ticker] = c;
          liveTotal += c;
          any = true;
        }
      }
      if (any) {
        const todayKey = new Date().toISOString().slice(0, 10);
        const liveTs = new Date(todayKey + "T00:00:00Z").getTime();
        const last = points[points.length - 1];
        const merged: ContribPoint = {
          t: liveTs,
          date: todayKey,
          total: liveTotal,
          ...liveContribs,
        };
        if (last && last.date === todayKey) points[points.length - 1] = merged;
        else points.push(merged);
      }

      setSeries(points);
      setUpdatedAt(new Date());
    } catch (e) {
      console.error("[SipIndexWeightedContributionChart] load failed", e);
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

  const latest = series.length ? series[series.length - 1] : null;
  const totalContrib = latest?.total ?? 0;
  const totalPct = (totalContrib / SIP_INDEX_BASE) * 100;
  const positive = totalContrib >= 0;

  // Per-ticker latest contributions for the chip row.
  const latestPerTicker = useMemo(() => {
    if (!latest) return [] as { ticker: string; contrib: number; share: number }[];
    const totalAbs =
      SIP_INDEX_TICKERS.reduce(
        (s, t) => s + Math.abs((latest[t] as number) ?? 0),
        0,
      ) || 1;
    return SIP_INDEX_TICKERS.map((t) => {
      const contrib = (latest[t] as number) ?? 0;
      return { ticker: t, contrib, share: (Math.abs(contrib) / totalAbs) * 100 };
    }).sort((a, b) => b.contrib - a.contrib);
  }, [latest]);

  return (
    <div className="relative overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-card via-card to-primary/5 p-5 sm:p-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground">
            <Scale className="h-3.5 w-3.5" />
            CIPX Index · weighted contribution since CIP Inception (
            {SIP_INDEX_INCEPTION_LABEL})
          </div>
          <div className="mt-1.5 flex flex-wrap items-baseline gap-3">
            <div className="text-3xl sm:text-4xl font-bold text-foreground tabular-nums">
              {fmtUSD(totalContrib)}
            </div>
            <Badge
              variant="secondary"
              className={`gap-1 ${positive ? "text-emerald-400" : "text-rose-400"}`}
            >
              {positive ? (
                <TrendingUp className="h-3 w-3" />
              ) : (
                <TrendingDown className="h-3 w-3" />
              )}
              {fmtPct(totalPct)} · net basket return
            </Badge>
          </div>
          <div className="mt-1 text-xs text-muted-foreground">
            Per-leg contribution = 1,000 × (1/6) × (priceᵢ,t / priceᵢ,
            {SIP_INDEX_INCEPTION_LABEL} − 1). Σ legs = CIPX Index − 1,000.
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
          <RefreshCw
            className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
          />
        </Button>
      </div>

      {/* Toolbar — leg toggles + range */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1">
          {latestPerTicker.map(({ ticker, contrib, share }) => {
            const on = enabled[ticker];
            const color = COMPONENT_COLORS[ticker] ?? "#f97316";
            const up = contrib >= 0;
            return (
              <button
                key={ticker}
                type="button"
                onClick={() =>
                  setEnabled((p) => ({ ...p, [ticker]: !p[ticker] }))
                }
                className={`flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[10px] font-medium transition-colors ${
                  on
                    ? "border-border bg-background/60 text-foreground"
                    : "border-border/50 bg-transparent text-muted-foreground/60"
                }`}
                aria-pressed={on}
                title={`${ticker} · ${fmtUSD(contrib)} · ${share.toFixed(1)}% of |Σ|`}
              >
                <span
                  className="inline-block h-2 w-2 rounded-full"
                  style={{
                    background: on ? color : "color-mix(in srgb, var(--muted-foreground) 40%, transparent)",
                  }}
                />
                {ticker}
                <span
                  className={`tabular-nums ${
                    up ? "text-emerald-400" : "text-rose-400"
                  }`}
                >
                  {fmtUSD(contrib)}
                </span>
              </button>
            );
          })}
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
            Loading weighted contribution series…
          </div>
        ) : (
          <ResponsiveContainer width="99%" height="100%" debounce={50}>
            <ComposedChart
              data={filtered}
              stackOffset="sign"
              margin={{ top: 8, right: 12, left: 0, bottom: 24 }}
            >
              <CartesianGrid
                stroke="var(--border)"
                strokeDasharray="3 3"
                vertical={false}
                opacity={0.4}
              />
              <XAxis
                dataKey="t"
                type="number"
                domain={["dataMin", "dataMax"]}
                tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                tickFormatter={(v: number) =>
                  new Date(v).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                  })
                }
                axisLine={false}
                tickLine={false}
                minTickGap={32}
              />
              <YAxis
                tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                tickFormatter={(v: number) =>
                  `${v >= 0 ? "+" : "−"}$${Math.abs(v).toFixed(0)}`
                }
                axisLine={false}
                tickLine={false}
                width={64}
              />
              <ReferenceLine
                y={0}
                stroke="var(--border)"
                strokeDasharray="2 2"
              />
              <Tooltip
                cursor={{ stroke: "var(--border)", strokeWidth: 1 }}
                wrapperStyle={{ outline: "none" }}
                content={({ active, payload }) => {
                  if (!active || !payload || !payload.length) return null;
                  const point = payload[0]?.payload as ContribPoint | undefined;
                  if (!point) return null;
                  const dateLabel = new Date(point.t).toLocaleDateString(
                    "en-US",
                    {
                      weekday: "short",
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    },
                  );
                  return (
                    <div className="rounded-xl border border-border bg-popover/95 backdrop-blur-md shadow-xl p-3 min-w-[260px]">
                      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                        {dateLabel}
                      </div>
                      <div className="mt-2 grid grid-cols-[auto_1fr_auto] gap-x-3 gap-y-1 text-[11px] tabular-nums">
                        {SIP_INDEX_TICKERS.map((t) => {
                          const v = (point[t] as number) ?? 0;
                          const color = COMPONENT_COLORS[t] ?? "#f97316";
                          const up = v >= 0;
                          return (
                            <div key={t} className="contents">
                              <span
                                className="inline-block h-2 w-2 rounded-full self-center"
                                style={{ background: color }}
                              />
                              <span className="text-foreground/90 font-medium">
                                {t}
                              </span>
                              <span
                                className={`text-right ${
                                  up ? "text-emerald-400" : "text-rose-400"
                                }`}
                              >
                                {fmtUSD(v)}
                              </span>
                            </div>
                          );
                        })}
                        <div className="col-span-3 mt-1 flex items-center justify-between border-t border-border/60 pt-1 text-foreground">
                          <span className="font-semibold">Σ Net</span>
                          <span
                            className={`tabular-nums font-semibold ${
                              point.total >= 0
                                ? "text-emerald-400"
                                : "text-rose-400"
                            }`}
                          >
                            {fmtUSD(point.total)} ·{" "}
                            {fmtPct((point.total / SIP_INDEX_BASE) * 100)}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                }}
              />
              <Legend
                layout="horizontal"
                verticalAlign="bottom"
                align="center"
                height={28}
                wrapperStyle={{ fontSize: 11 }}
              />
              {SIP_INDEX_TICKERS.filter((t) => enabled[t]).map((t) => (
                <Area
                  key={t}
                  type="monotone"
                  dataKey={t}
                  name={t}
                  stackId="contrib"
                  stroke={COMPONENT_COLORS[t]}
                  strokeWidth={1}
                  fill={COMPONENT_COLORS[t]}
                  fillOpacity={0.35}
                  isAnimationActive={false}
                />
              ))}
              <Line
                type="monotone"
                dataKey="total"
                name="Σ Net contribution"
                stroke="#f97316"
                strokeWidth={2}
                dot={false}
                isAnimationActive={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
};

export default SipIndexWeightedContributionChart;
