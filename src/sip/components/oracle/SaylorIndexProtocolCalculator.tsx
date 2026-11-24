// @ts-nocheck — imported CIP code, kept close to the source project.
import { useEffect, useMemo, useState } from "react";
import { Card, CardContent } from "@/sip/components/ui/card";
import { Slider } from "@/sip/components/ui/slider";
import { Input } from "@/sip/components/ui/input";
import { Switch } from "@/sip/components/ui/switch";
import { Button } from "@/sip/components/ui/button";
import { RotateCcw, Radio } from "lucide-react";
import { chartTooltipText } from "@/cip-protocol/chartTheme";
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  SIP_INDEX_BASE,
  SIP_INDEX_INCEPTION_BASELINE,
  SIP_INDEX_INCEPTION_LABEL,
  SIP_PEG_RATIO,
  SIP_REBALANCE_ALPHA,
  sipIndexValueFromReturns,
} from "@/sip/lib/sipIndex";

// Canonical baselines (May 1, 2026) — single source of truth.
const baseBTC = SIP_INDEX_INCEPTION_BASELINE.BTC;
const baseMSTR = SIP_INDEX_INCEPTION_BASELINE.MSTR;
const baseSTRC = SIP_INDEX_INCEPTION_BASELINE.STRC;
const baseSTRD = SIP_INDEX_INCEPTION_BASELINE.STRD;
const baseSTRK = SIP_INDEX_INCEPTION_BASELINE.STRK;
const baseSTRF = SIP_INDEX_INCEPTION_BASELINE.STRF;

const BASELINES: Record<LegKey, number> = {
  BTC: baseBTC,
  MSTR: baseMSTR,
  STRC: baseSTRC,
  STRD: baseSTRD,
  STRK: baseSTRK,
  STRF: baseSTRF,
};

const PEG_RATIO = SIP_PEG_RATIO; // 10,000 $CIP = 1 Index Unit (canonical).
const WEIGHT = 1 / 6;     // equal-dollar at inception, buy-and-hold.

const LEG_COLORS: Record<LegKey, string> = {
  BTC: "#f7931a",   // bitcoin orange
  MSTR: "#3b82f6",  // blue
  STRC: "#e6ff6a",  // emerald
  STRD: "#a855f7",  // violet
  STRK: "#ec4899",  // pink
  STRF: "#f59e0b",  // amber
};

type LegKey = "BTC" | "MSTR" | "STRC" | "STRD" | "STRK" | "STRF";
const LEGS: LegKey[] = ["BTC", "MSTR", "STRC", "STRD", "STRK", "STRF"];

export interface LivePrices {
  BTC?: number | null;
  MSTR?: number | null;
  STRC?: number | null;
  STRD?: number | null;
  STRK?: number | null;
  STRF?: number | null;
}

export default function SaylorIndexProtocolCalculator({
  liveIndexValue,
  liveBtcPrice,
  liveMstrPrice,
  livePrices,
}: {
  liveIndexValue?: number;
  liveBtcPrice?: number | null;
  liveMstrPrice?: number | null;
  livePrices?: LivePrices;
} = {}) {
  // Per-leg scenario prices (start at baselines, snap to live when available).
  const [prices, setPrices] = useState<Record<LegKey, number>>({ ...BASELINES });
  const [applyAlpha, setApplyAlpha] = useState(false);
  const [alphaPct, setAlphaPct] = useState(SIP_REBALANCE_ALPHA);

  // Snap to live prices when they arrive.
  const liveBag: LivePrices = useMemo(() => ({
    BTC: liveBtcPrice ?? livePrices?.BTC ?? null,
    MSTR: liveMstrPrice ?? livePrices?.MSTR ?? null,
    STRC: livePrices?.STRC ?? null,
    STRD: livePrices?.STRD ?? null,
    STRK: livePrices?.STRK ?? null,
    STRF: livePrices?.STRF ?? null,
  }), [liveBtcPrice, liveMstrPrice, livePrices]);

  useEffect(() => {
    setPrices((prev) => {
      const next = { ...prev };
      for (const leg of LEGS) {
        const v = liveBag[leg];
        if (typeof v === "number" && Number.isFinite(v) && v > 0) {
          next[leg] = v;
        }
      }
      return next;
    });
  }, [liveBag]);

  // Canonical math. Returns the index value, per-leg returns and per-leg
  // dollar-equivalent contribution (in INDEX POINTS) to the move from base.
  const compute = useMemo(() => {
    const returns: Record<LegKey, number> = {} as Record<LegKey, number>;
    const contribPts: Record<LegKey, number> = {} as Record<LegKey, number>;
    for (const leg of LEGS) {
      const r = prices[leg] / BASELINES[leg] - 1;
      returns[leg] = r;
      // Each leg contributes WEIGHT × r of the basket; in points: 1000 × WEIGHT × r.
      contribPts[leg] = SIP_INDEX_BASE * WEIGHT * r;
    }
    const rawValue = sipIndexValueFromReturns(
      Object.fromEntries(LEGS.map((l) => [l, returns[l]])) as any,
    );
    const rawReturnPct = (rawValue / SIP_INDEX_BASE - 1) * 100;
    const boostPct = applyAlpha
      ? (rawReturnPct >= 0 ? alphaPct : alphaPct * 0.35)
      : 0;
    const indexValue = SIP_INDEX_BASE * (1 + (rawReturnPct + boostPct) / 100);
    const tokenPrice = indexValue / PEG_RATIO;
    return { returns, contribPts, rawValue, rawReturnPct, boostPct, indexValue, tokenPrice };
  }, [prices, applyAlpha, alphaPct]);

  // Pure-BTC sensitivity sweep — holds the other 5 legs at their CURRENT
  // scenario prices, so the curve shows true marginal BTC sensitivity.
  const curveData = useMemo(() => {
    const out: Array<{
      btcValue: number;
      btcLabel: string;
      sip: number;
      tokenPrice: number;
      btcReturnPct: number;
      sipReturnPct: number;
    }> = [];
    for (let btc = 50_000; btc <= 250_000; btc += 10_000) {
      const rs: Record<LegKey, number> = { ...compute.returns };
      rs.BTC = btc / baseBTC - 1;
      const raw = sipIndexValueFromReturns(rs as any);
      const rawPct = (raw / SIP_INDEX_BASE - 1) * 100;
      const boost = applyAlpha ? (rawPct >= 0 ? alphaPct : alphaPct * 0.35) : 0;
      const sip = SIP_INDEX_BASE * (1 + (rawPct + boost) / 100);
      out.push({
        btcValue: btc,
        btcLabel: `$${(btc / 1000).toFixed(0)}K`,
        sip: Number(sip.toFixed(2)),
        tokenPrice: Number((sip / PEG_RATIO).toFixed(5)),
        btcReturnPct: Number(((btc / baseBTC - 1) * 100).toFixed(1)),
        sipReturnPct: Number(((sip / SIP_INDEX_BASE - 1) * 100).toFixed(2)),
      });
    }
    return out;
  }, [compute.returns, applyAlpha, alphaPct]);

  // Per-leg contribution chart data (points contributed to the index move).
  const contributionData = useMemo(
    () =>
      LEGS.map((leg) => ({
        leg,
        contribution: Number(compute.contribPts[leg].toFixed(2)),
        returnPct: Number((compute.returns[leg] * 100).toFixed(2)),
        price: prices[leg],
      })).sort((a, b) => Math.abs(b.contribution) - Math.abs(a.contribution)),
    [compute, prices],
  );

  // Scenario presets relative to current basket prices.
  const scenarios = useMemo(() => {
    const make = (label: string, btcMult: number, equityMult: number, prefMult: number) => {
      const rs: Record<LegKey, number> = {
        BTC: (prices.BTC * btcMult) / baseBTC - 1,
        MSTR: (prices.MSTR * equityMult) / baseMSTR - 1,
        STRC: (prices.STRC * prefMult) / baseSTRC - 1,
        STRD: (prices.STRD * prefMult) / baseSTRD - 1,
        STRK: (prices.STRK * prefMult) / baseSTRK - 1,
        STRF: (prices.STRF * prefMult) / baseSTRF - 1,
      };
      const raw = sipIndexValueFromReturns(rs as any);
      const rawPct = (raw / SIP_INDEX_BASE - 1) * 100;
      const boost = applyAlpha ? (rawPct >= 0 ? alphaPct : alphaPct * 0.35) : 0;
      const value = SIP_INDEX_BASE * (1 + (rawPct + boost) / 100);
      return {
        label,
        btc: prices.BTC * btcMult,
        index: value,
        token: value / PEG_RATIO,
        ret: (value / SIP_INDEX_BASE - 1) * 100,
      };
    };
    return [
      make("Crash", 0.60, 0.45, 0.85),
      make("Bear", 0.80, 0.70, 0.93),
      make("Base", 1.00, 1.00, 1.00),
      make("Bull", 1.25, 1.45, 1.08),
      make("Moon", 1.75, 2.20, 1.18),
    ];
  }, [prices, applyAlpha, alphaPct]);

  const formatCurrency = (v: number) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(v);

  const formatPercent = (v: number) => `${v >= 0 ? "+" : ""}${v.toFixed(2)}%`;

  const resetAll = () => setPrices({ ...BASELINES });
  const snapToLive = () => {
    setPrices((prev) => {
      const next = { ...prev };
      for (const leg of LEGS) {
        const v = liveBag[leg];
        if (typeof v === "number" && Number.isFinite(v) && v > 0) next[leg] = v;
      }
      return next;
    });
  };

  const liveDeltaPct =
    typeof liveIndexValue === "number" && Number.isFinite(liveIndexValue) && liveIndexValue > 0
      ? ((compute.indexValue - liveIndexValue) / liveIndexValue) * 100
      : null;

  return (
    <Card className="border-border/60">
      <CardContent className="p-6 sm:p-8 space-y-8">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
              Saylor Index Protocol
            </div>
            <h2 className="mt-2 text-2xl font-bold text-foreground">CIP Live Pricing Calculator</h2>
            <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
              Canonical dollar-weighted basket of BTC + MSTR + STRC + STRD + STRK + STRF (equal
              dollar at inception, buy-and-hold). Each leg accepts its own live or scenario
              price — no proxy modeling, no β assumptions. Optional rebalance-alpha overlay for
              comparison against the modeled curve.
            </p>
            <p className="mt-1 text-[11px] italic text-muted-foreground">
              Inception: CIP = {SIP_INDEX_BASE.toLocaleString()} on {SIP_INDEX_INCEPTION_LABEL}.
              Disclaimer: scenario estimates only — not financial advice.
            </p>
          </div>
          <div className="flex flex-col items-end gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={snapToLive}
              className="gap-1.5"
              disabled={!Object.values(liveBag).some((v) => typeof v === "number" && v > 0)}
            >
              <Radio className="h-3.5 w-3.5" /> Snap to Live
            </Button>
            <Button variant="ghost" size="sm" onClick={resetAll} className="gap-1.5">
              <RotateCcw className="h-3.5 w-3.5" /> Reset to Baseline
            </Button>
          </div>
        </div>

        {/* Per-leg price controls */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {LEGS.map((leg) => {
            const live = liveBag[leg];
            const isLive =
              typeof live === "number" && Number.isFinite(live) && live > 0
                ? Math.abs(prices[leg] - live) / live < 0.001
                : false;
            const ret = (prices[leg] / BASELINES[leg] - 1) * 100;
            const base = BASELINES[leg];
            const range = leg === "BTC"
              ? { min: 30_000, max: 300_000, step: 500 }
              : { min: base * 0.3, max: base * 3, step: base * 0.005 };
            return (
              <div
                key={leg}
                className="space-y-2 rounded-lg border border-border bg-muted/20 p-3"
                style={{ borderTop: `3px solid ${LEG_COLORS[leg]}` }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="inline-block h-2 w-2 rounded-full"
                      style={{ backgroundColor: LEG_COLORS[leg] }}
                    />
                    <span className="text-xs font-bold text-foreground notranslate">{leg}</span>
                    <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                      1/6
                    </span>
                  </div>
                  {isLive && (
                    <span className="rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-emerald-500">
                      Live
                    </span>
                  )}
                </div>
                <Input
                  type="number"
                  value={Number(prices[leg].toFixed(leg === "BTC" ? 0 : 2))}
                  onChange={(e) =>
                    setPrices((p) => ({ ...p, [leg]: Number(e.target.value) || 0 }))
                  }
                  className="h-8 text-sm tabular-nums"
                />
                <Slider
                  value={[prices[leg]]}
                  min={range.min}
                  max={range.max}
                  step={range.step}
                  onValueChange={(v) => setPrices((p) => ({ ...p, [leg]: v[0] }))}
                />
                <div className="flex items-center justify-between text-[10px] text-muted-foreground tabular-nums">
                  <span>base ${base.toLocaleString(undefined, { maximumFractionDigits: 2 })}</span>
                  <span
                    className={`font-semibold ${
                      ret >= 0 ? "text-emerald-500" : "text-red-500"
                    }`}
                  >
                    {ret >= 0 ? "+" : ""}
                    {ret.toFixed(2)}%
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Alpha overlay toggle */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border bg-muted/20 p-4">
          <div className="flex items-start gap-3">
            <Switch checked={applyAlpha} onCheckedChange={setApplyAlpha} id="alpha-toggle" />
            <div>
              <label htmlFor="alpha-toggle" className="text-sm font-semibold text-foreground">
                Modeled Rebalance Alpha (α)
              </label>
              <p className="text-[11px] text-muted-foreground">
                Off = canonical dollar-weighted print (matches live index). On = layers
                asymmetric harvest overlay (+α on upside, +0.35α on drawdowns).
              </p>
            </div>
          </div>
          {applyAlpha && (
            <div className="flex items-center gap-3">
              <span className="text-[11px] uppercase tracking-wider text-muted-foreground">
                α =
              </span>
              <Input
                type="number"
                step={0.5}
                value={alphaPct}
                onChange={(e) => setAlphaPct(Number(e.target.value) || 0)}
                className="h-8 w-20 text-sm tabular-nums"
              />
              <span className="text-[11px] text-muted-foreground">%</span>
              <div className="hidden w-56 sm:block">
                <Slider
                  value={[alphaPct]}
                  min={0}
                  max={15}
                  step={0.5}
                  onValueChange={(v) => setAlphaPct(v[0])}
                />
              </div>
            </div>
          )}
        </div>

        {/* Headline metrics */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <MetricCard
            title="CIPX Index"
            value={compute.indexValue.toFixed(2)}
            sub={`raw ${compute.rawValue.toFixed(2)}${
              applyAlpha ? ` · α +${compute.boostPct.toFixed(2)}%` : ""
            }`}
            highlight
          />
          <MetricCard
            title="$CIP Token"
            value={`$${compute.tokenPrice.toFixed(6)}`}
            sub={`peg ${PEG_RATIO.toLocaleString()}:1`}
            highlight
          />
          <MetricCard
            title="Scenario Return"
            value={formatPercent(compute.rawReturnPct + compute.boostPct)}
            sub={`vs ${SIP_INDEX_INCEPTION_LABEL}`}
            tone={compute.rawReturnPct + compute.boostPct >= 0 ? "pos" : "neg"}
          />
          <MetricCard
            title="Live Index"
            value={
              typeof liveIndexValue === "number" && liveIndexValue > 0
                ? liveIndexValue.toFixed(2)
                : "—"
            }
            sub={
              liveDeltaPct !== null
                ? `scenario ${liveDeltaPct >= 0 ? "+" : ""}${liveDeltaPct.toFixed(2)}% vs live`
                : "awaiting quotes"
            }
          />
          <MetricCard
            title="Basket Δ"
            value={`${LEGS.filter((l) => compute.returns[l] >= 0).length}/${LEGS.length} up`}
            sub={`σ ${standardDeviation(LEGS.map((l) => compute.returns[l] * 100)).toFixed(2)}%`}
          />
        </div>

        {/* Per-leg contribution bar chart */}
        <div className="rounded-2xl border border-border bg-gradient-to-br from-card via-card to-primary/5 p-5 sm:p-6">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-foreground">
                Per-Leg Contribution to CIPX Index Move
              </h3>
              <p className="text-xs text-muted-foreground">
                Index points contributed by each leg (positive = pushes index above 1000).
                Sum of bars = scenario delta of {(compute.indexValue - SIP_INDEX_BASE).toFixed(2)} pts.
              </p>
            </div>
            <div className="text-[11px] text-muted-foreground">
              Sum:{" "}
              <span
                className={`font-semibold tabular-nums ${
                  compute.indexValue >= SIP_INDEX_BASE ? "text-emerald-500" : "text-red-500"
                }`}
              >
                {(compute.indexValue - SIP_INDEX_BASE >= 0 ? "+" : "")}
                {(compute.indexValue - SIP_INDEX_BASE).toFixed(2)} pts
              </span>
            </div>
          </div>
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={contributionData}
                margin={{ top: 10, right: 16, left: 0, bottom: 0 }}
              >
                <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} opacity={0.4} />
                <XAxis
                  dataKey="leg"
                  tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                  axisLine={false}
                  tickLine={false}
                  width={50}
                  tickFormatter={(v: number) => `${v >= 0 ? "+" : ""}${v.toFixed(0)}`}
                />
                <Tooltip itemStyle={chartTooltipText} labelStyle={chartTooltipText} 
                  cursor={{ fill: "color-mix(in srgb, var(--muted) 40%, transparent)" }}
                  contentStyle={{
                    backgroundColor: "var(--popover)",
                    border: "1px solid var(--border)",
                    borderRadius: "0.5rem",
                    fontSize: 12,
                    color: "var(--foreground)",
                  }}
                  formatter={(v: number, _name, p: any) => {
                    const row = p?.payload as { returnPct: number; price: number };
                    return [
                      `${v >= 0 ? "+" : ""}${v.toFixed(2)} pts  ·  price $${row.price.toLocaleString(
                        undefined,
                        { maximumFractionDigits: 2 },
                      )}  ·  return ${row.returnPct >= 0 ? "+" : ""}${row.returnPct.toFixed(2)}%`,
                      "Contribution",
                    ];
                  }}
                />
                <ReferenceLine y={0} stroke="var(--border)" />
                <Bar dataKey="contribution" radius={[6, 6, 0, 0]}>
                  {contributionData.map((row) => (
                    <Cell key={row.leg} fill={LEG_COLORS[row.leg as LegKey]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* BTC sensitivity curve */}
        <div className="relative overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-card via-card to-primary/5 p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-foreground">
                BTC Sensitivity — Index vs BTC Price
              </h3>
              <p className="text-xs text-muted-foreground">
                Sweeps BTC from $50K → $250K with all other legs HELD at current scenario
                prices. True marginal exposure of the basket to BTC, not a proxy.
              </p>
            </div>
            <div className="text-xs text-muted-foreground">
              BTC:{" "}
              <span className="font-semibold text-foreground notranslate">
                {formatCurrency(prices.BTC)}
              </span>{" "}
              · Index:{" "}
              <span className="font-semibold text-foreground notranslate">
                {compute.indexValue.toFixed(2)}
              </span>
            </div>
          </div>
          <div className="h-[280px] sm:h-[320px] w-full -mx-2">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={curveData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="sipCurveGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={LEG_COLORS.BTC} stopOpacity={0.55} />
                    <stop offset="100%" stopColor={LEG_COLORS.BTC} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} opacity={0.4} />
                <XAxis
                  dataKey="btcValue"
                  type="number"
                  domain={[50_000, 250_000]}
                  ticks={[50_000, 75_000, 100_000, 125_000, 150_000, 175_000, 200_000, 225_000, 250_000]}
                  tickFormatter={(v: number) => `$${(v / 1000).toFixed(0)}K`}
                  tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={8}
                />
                <YAxis
                  domain={["auto", "auto"]}
                  tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                  tickFormatter={(v: number) => v.toLocaleString("en-US", { maximumFractionDigits: 0 })}
                  axisLine={false}
                  tickLine={false}
                  width={56}
                />
                <Tooltip itemStyle={chartTooltipText} labelStyle={chartTooltipText} 
                  contentStyle={{
                    backgroundColor: "var(--popover)",
                    border: "1px solid var(--border)",
                    borderRadius: "0.5rem",
                    fontSize: 12,
                    color: "var(--foreground)",
                  }}
                  labelFormatter={(v: number) => `BTC ${formatCurrency(v)}`}
                  formatter={(v: number, name) => {
                    if (name === "CIPX Index") {
                      return [v.toLocaleString("en-US", { maximumFractionDigits: 2 }), "CIPX Index"];
                    }
                    return [v, name];
                  }}
                />
                <ReferenceLine y={SIP_INDEX_BASE} stroke="var(--muted-foreground)" strokeDasharray="2 4" />
                <ReferenceLine
                  x={prices.BTC}
                  stroke={LEG_COLORS.BTC}
                  strokeDasharray="4 4"
                  label={{
                    value: `${compute.indexValue.toFixed(2)}`,
                    position: "top",
                    fill: LEG_COLORS.BTC,
                    fontSize: 11,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="sip"
                  stroke={LEG_COLORS.BTC}
                  strokeWidth={2}
                  fill="url(#sipCurveGrad)"
                  name="CIPX Index"
                  dot={false}
                  activeDot={{ r: 4, fill: LEG_COLORS.BTC }}
                />
                <Legend
                  wrapperStyle={{ fontSize: 11, color: "var(--muted-foreground)" }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Scenario regimes */}
        <div>
          <h3 className="mb-3 text-sm font-semibold text-foreground">
            Regime Scenarios{" "}
            <span className="text-xs font-normal text-muted-foreground">
              (multipliers applied to current basket; α {applyAlpha ? "on" : "off"})
            </span>
          </h3>
          <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-5">
            {scenarios.map((s) => {
              const pos = s.ret >= 0;
              return (
                <div
                  key={s.label}
                  className="rounded-lg border border-border bg-muted/20 p-3"
                >
                  <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    {s.label}
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground tabular-nums">
                    BTC {formatCurrency(s.btc)}
                  </div>
                  <div className="mt-2 text-lg font-bold tabular-nums text-foreground notranslate">
                    {s.index.toFixed(2)}
                  </div>
                  <div className="text-xs text-primary tabular-nums notranslate">
                    ${s.token.toFixed(5)}
                  </div>
                  <div
                    className={`mt-1 text-xs font-semibold tabular-nums ${
                      pos ? "text-emerald-500" : "text-red-500"
                    }`}
                  >
                    {pos ? "+" : ""}
                    {s.ret.toFixed(2)}%
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* BTC sensitivity table */}
        <div>
          <h3 className="mb-3 text-sm font-semibold text-foreground">
            BTC Sensitivity Table{" "}
            <span className="text-xs font-normal text-muted-foreground">
              (other legs held at current scenario)
            </span>
          </h3>
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-[11px] uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-2 text-left">BTC Price</th>
                  <th className="px-4 py-2 text-right">BTC Return</th>
                  <th className="px-4 py-2 text-right">CIPX Index</th>
                  <th className="px-4 py-2 text-right">$CIP Token</th>
                  <th className="px-4 py-2 text-right">CIP Return</th>
                </tr>
              </thead>
              <tbody>
                {curveData
                  .filter((_, i) => i % 2 === 0)
                  .map((row) => (
                    <tr key={row.btcValue} className="border-t border-border/60">
                      <td className="px-4 py-2 tabular-nums">{formatCurrency(row.btcValue)}</td>
                      <td
                        className={`px-4 py-2 text-right tabular-nums ${
                          row.btcReturnPct >= 0 ? "text-emerald-500" : "text-red-500"
                        }`}
                      >
                        {row.btcReturnPct >= 0 ? "+" : ""}
                        {row.btcReturnPct}%
                      </td>
                      <td className="px-4 py-2 text-right tabular-nums">{row.sip.toFixed(2)}</td>
                      <td className="px-4 py-2 text-right tabular-nums text-primary notranslate">
                        ${row.tokenPrice.toFixed(5)}
                      </td>
                      <td
                        className={`px-4 py-2 text-right tabular-nums ${
                          row.sipReturnPct >= 0 ? "text-emerald-500" : "text-red-500"
                        }`}
                      >
                        {row.sipReturnPct >= 0 ? "+" : ""}
                        {row.sipReturnPct}%
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>

        <p className="text-[11px] text-muted-foreground">
          Model note: The default print matches the canonical live CIPX Index — a dollar-weighted,
          buy-and-hold basket of BTC, MSTR, STRC, STRD, STRK and STRF at 1/6 each, anchored to
          May 1, 2026. Per-leg returns drive the index directly with no proxy modeling. The
          optional Rebalance Alpha overlay is illustrative only. Actual results depend on
          execution, custody, liquidity, fees, oracle quality and regulatory structure.
        </p>
      </CardContent>
    </Card>
  );
}

function standardDeviation(values: number[]): number {
  if (!values.length) return 0;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const variance =
    values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length;
  return Math.sqrt(variance);
}

function MetricCard({
  title,
  value,
  sub,
  highlight = false,
  tone,
}: {
  title: string;
  value: string;
  sub?: string;
  highlight?: boolean;
  tone?: "pos" | "neg";
}) {
  const toneClass =
    tone === "pos"
      ? "text-emerald-500"
      : tone === "neg"
        ? "text-red-500"
        : highlight
          ? "text-primary"
          : "text-foreground";
  return (
    <Card className={`border-border/60 ${highlight ? "bg-primary/5" : "bg-muted/20"}`}>
      <CardContent className="p-4">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          {title}
        </div>
        <div className={`mt-1 text-2xl font-bold tabular-nums notranslate ${toneClass}`}>
          {value}
        </div>
        {sub && (
          <div className="mt-1 text-[10px] uppercase tracking-wider text-muted-foreground tabular-nums">
            {sub}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
