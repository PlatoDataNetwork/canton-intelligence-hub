// @ts-nocheck — imported CIP code, kept close to the source project.
// BTC-relative analytics for any CIP constituent.
//
// Modes:
//   - "curves"      Price-vs-BTC projection curve using a model beta + alpha.
//   - "shock"       Discrete BTC shock scenarios (-60% → +200%) with impact.
//   - "regression"  Linear regression of ticker vs BTC (scatter + fit line).
//   - "sensitivity" Marginal Δticker per +1% BTC move, point + bar chart.
//
// Inputs are live ticker price, live BTC price and canonical May-1-2026
// baselines, so every chart is anchored to the same prices the live CIP
// Index uses. All values are model-derived and labelled as such.
import { useMemo, useState } from "react";
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  LineChart,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";
import { Card, CardContent } from "@/sip/components/ui/card";
import { Slider } from "@/sip/components/ui/slider";
import { Input } from "@/sip/components/ui/input";
import { chartTooltipText } from "@/cip-protocol/chartTheme";
import {
  SIP_INDEX_INCEPTION_BASELINE,
  SIP_INDEX_INCEPTION_LABEL,
} from "@/sip/lib/sipIndex";

export type BtcAnalyticsMode = "curves" | "shock" | "regression" | "sensitivity";

const TICKER_COLORS: Record<string, string> = {
  BTC: "#f7931a",
  MSTR: "#3b82f6",
  STRC: "#10b981",
  STRD: "#a855f7",
  STRK: "#ec4899",
  STRF: "#f59e0b",
};

// Canonical model betas — equity-side leverage to BTC moves used by the
// Saylor Index Protocol modeling overlay. Preferreds are low-beta cash-flow
// instruments; MSTR is the operational levered Bitcoin treasury equity.
const DEFAULT_BETAS: Record<string, number> = {
  BTC: 1.0,
  MSTR: 1.8,
  STRC: 0.3,
  STRD: 0.3,
  STRK: 0.3,
  STRF: 0.3,
};

const fmtUsd = (v: number, d = 2) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  }).format(v);

const fmtPct = (v: number, d = 2) => `${v >= 0 ? "+" : ""}${v.toFixed(d)}%`;

interface Props {
  mode: BtcAnalyticsMode;
  ticker: string;
  livePrice: number | null;
  liveBtcPrice: number | null;
}

export default function BtcAnalyticsPanel({
  mode,
  ticker,
  livePrice,
  liveBtcPrice,
}: Props) {
  const baseTicker = SIP_INDEX_INCEPTION_BASELINE[ticker] ?? livePrice ?? 1;
  const baseBtc = SIP_INDEX_INCEPTION_BASELINE.BTC;
  const btcNow =
    typeof liveBtcPrice === "number" && liveBtcPrice > 0 ? liveBtcPrice : baseBtc;
  const tickerNow =
    typeof livePrice === "number" && livePrice > 0 ? livePrice : baseTicker;

  const btcReturnNow = btcNow / baseBtc - 1;
  const tickerReturnNow = tickerNow / baseTicker - 1;

  // Empirical β observed from the since-inception move, used as default when
  // available; falls back to canonical model β. Clamp range avoids blow-ups
  // when BTC has barely moved.
  const observedBeta = useMemo(() => {
    if (Math.abs(btcReturnNow) < 0.005) return DEFAULT_BETAS[ticker] ?? 1;
    return tickerReturnNow / btcReturnNow;
  }, [btcReturnNow, tickerReturnNow, ticker]);

  const [beta, setBeta] = useState<number>(
    Number.isFinite(observedBeta) && Math.abs(observedBeta) < 6
      ? Number(observedBeta.toFixed(2))
      : DEFAULT_BETAS[ticker] ?? 1,
  );
  const [alphaBp, setAlphaBp] = useState<number>(0); // additive model drift (bps)
  const color = TICKER_COLORS[ticker] ?? "var(--primary)";

  // Project ticker price for a given BTC price using r_eq = β·r_btc + α.
  const project = (btc: number) => {
    const rBtc = btc / baseBtc - 1;
    const rEq = beta * rBtc + alphaBp / 10_000;
    return baseTicker * (1 + rEq);
  };

  // ---------- mode dispatch ----------
  if (mode === "curves") return <Curves {...{ ticker, color, beta, setBeta, alphaBp, setAlphaBp, baseBtc, baseTicker, btcNow, tickerNow, project }} />;
  if (mode === "shock") return <Shock {...{ ticker, color, beta, setBeta, alphaBp, setAlphaBp, baseTicker, btcNow, tickerNow, project }} />;
  if (mode === "regression") return <Regression {...{ ticker, color, beta, setBeta, alphaBp, setAlphaBp, observedBeta, baseBtc, baseTicker, btcNow, tickerNow }} />;
  return <Sensitivity {...{ ticker, color, beta, setBeta, alphaBp, setAlphaBp, baseTicker, btcNow, tickerNow }} />;
}

// ============================ Shared controls ============================

function ModelControls({
  beta, setBeta, alphaBp, setAlphaBp, hideAlpha = false,
}: {
  beta: number;
  setBeta: (v: number) => void;
  alphaBp: number;
  setAlphaBp: (v: number) => void;
  hideAlpha?: boolean;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="space-y-2 rounded-lg border border-border bg-muted/20 p-3">
        <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-muted-foreground">
          <span>Model β (vs BTC)</span>
          <span className="tabular-nums text-foreground">{beta.toFixed(2)}</span>
        </div>
        <Slider value={[beta]} min={-1} max={5} step={0.05} onValueChange={(v) => setBeta(v[0])} />
        <Input
          type="number"
          step={0.05}
          value={beta}
          onChange={(e) => setBeta(Number(e.target.value) || 0)}
          className="h-7 text-xs tabular-nums"
        />
      </div>
      {!hideAlpha && (
        <div className="space-y-2 rounded-lg border border-border bg-muted/20 p-3">
          <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-muted-foreground">
            <span>Idiosyncratic α (bps)</span>
            <span className="tabular-nums text-foreground">
              {alphaBp >= 0 ? "+" : ""}
              {alphaBp}
            </span>
          </div>
          <Slider value={[alphaBp]} min={-2000} max={2000} step={25} onValueChange={(v) => setAlphaBp(v[0])} />
          <Input
            type="number"
            step={25}
            value={alphaBp}
            onChange={(e) => setAlphaBp(Number(e.target.value) || 0)}
            className="h-7 text-xs tabular-nums"
          />
        </div>
      )}
    </div>
  );
}

function PanelShell({
  title, subtitle, children, footnote,
}: { title: string; subtitle: string; children: React.ReactNode; footnote?: string }) {
  return (
    <Card className="border-border/60">
      <CardContent className="space-y-5 p-5 sm:p-6">
        <header>
          <h3 className="text-base font-semibold text-foreground">{title}</h3>
          <p className="mt-1 text-xs text-muted-foreground">{subtitle}</p>
        </header>
        {children}
        {footnote && (
          <p className="border-t border-border pt-3 text-[11px] italic text-muted-foreground">
            {footnote}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function MiniStat({ label, value, tone }: { label: string; value: string; tone?: "pos" | "neg" }) {
  const toneClass =
    tone === "pos" ? "text-emerald-500" : tone === "neg" ? "text-red-500" : "text-foreground";
  return (
    <div className="rounded-md border border-border bg-background/40 p-2.5">
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className={`mt-0.5 text-sm font-semibold tabular-nums notranslate ${toneClass}`}>
        {value}
      </div>
    </div>
  );
}

// ============================ Curves ============================

function Curves({
  ticker, color, beta, setBeta, alphaBp, setAlphaBp,
  baseBtc, baseTicker, btcNow, tickerNow, project,
}: any) {
  const data = useMemo(() => {
    const out: Array<{ btc: number; price: number; pct: number }> = [];
    for (let btc = 30_000; btc <= 300_000; btc += 5_000) {
      const price = project(btc);
      out.push({
        btc,
        price: Number(price.toFixed(2)),
        pct: Number(((price / baseTicker - 1) * 100).toFixed(2)),
      });
    }
    return out;
  }, [project, baseTicker]);

  const projectedNow = project(btcNow);

  return (
    <PanelShell
      title={`${ticker} · BTC Projection Curve`}
      subtitle={`Modeled price path for ${ticker} across BTC = $30K → $300K using r(${ticker}) = β · r(BTC) + α, anchored to ${SIP_INDEX_INCEPTION_LABEL} baselines.`}
      footnote="Model curve only. Real outcomes depend on dilution, capital structure, dividend accrual, liquidity and idiosyncratic news flow."
    >
      <div className="grid gap-2 sm:grid-cols-4">
        <MiniStat label={`Base ${ticker}`} value={fmtUsd(baseTicker)} />
        <MiniStat label="Live BTC" value={fmtUsd(btcNow, 0)} />
        <MiniStat
          label={`Live ${ticker}`}
          value={fmtUsd(tickerNow)}
          tone={tickerNow >= baseTicker ? "pos" : "neg"}
        />
        <MiniStat
          label="Projected at live BTC"
          value={fmtUsd(projectedNow)}
          tone={projectedNow >= baseTicker ? "pos" : "neg"}
        />
      </div>
      <ModelControls beta={beta} setBeta={setBeta} alphaBp={alphaBp} setAlphaBp={setAlphaBp} />
      <div className="h-[320px] w-full overflow-hidden rounded-xl border border-border bg-gradient-to-br from-card via-card to-primary/5 p-3">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 12, right: 16, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id={`curveGrad-${ticker}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity={0.55} />
                <stop offset="100%" stopColor={color} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} opacity={0.4} />
            <XAxis
              dataKey="btc"
              type="number"
              domain={[30_000, 300_000]}
              ticks={[30_000, 75_000, 100_000, 150_000, 200_000, 250_000, 300_000]}
              tickFormatter={(v: number) => `$${(v / 1000).toFixed(0)}K`}
              tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
              tickFormatter={(v: number) =>
                ticker === "BTC" ? `$${(v / 1000).toFixed(0)}K` : `$${v.toFixed(0)}`
              }
              axisLine={false}
              tickLine={false}
              width={64}
            />
            <Tooltip itemStyle={chartTooltipText} labelStyle={chartTooltipText} 
              contentStyle={{
                backgroundColor: "var(--popover)",
                border: "1px solid var(--border)",
                borderRadius: "0.5rem",
                fontSize: 12,
                color: "var(--foreground)",
              }}
              labelFormatter={(v: number) => `BTC ${fmtUsd(v, 0)}`}
              formatter={(v: number, _n, p: any) => [
                `${fmtUsd(v)} (${fmtPct(p.payload.pct)})`,
                ticker,
              ]}
            />
            <ReferenceLine y={baseTicker} stroke="var(--muted-foreground)" strokeDasharray="2 4" label={{ value: "Base", position: "right", fill: "var(--muted-foreground)", fontSize: 10 }} />
            <ReferenceLine x={btcNow} stroke={color} strokeDasharray="4 4" />
            <Area
              type="monotone"
              dataKey="price"
              stroke={color}
              strokeWidth={2}
              fill={`url(#curveGrad-${ticker})`}
              dot={false}
              activeDot={{ r: 4, fill: color }}
            />
            <ReferenceDot
              x={btcNow}
              y={Number(projectedNow.toFixed(2))}
              r={5}
              fill={color}
              stroke="var(--background)"
              strokeWidth={2}
            />
            {tickerNow > 0 && Math.abs(tickerNow - projectedNow) / projectedNow > 0.005 && (
              <ReferenceDot
                x={btcNow}
                y={Number(tickerNow.toFixed(2))}
                r={5}
                fill="var(--background)"
                stroke={color}
                strokeWidth={2}
              />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </PanelShell>
  );
}

// ============================ Shock ============================

const SHOCKS = [-0.6, -0.4, -0.25, -0.10, -0.05, 0, 0.10, 0.25, 0.50, 1.00, 2.00];

function Shock({
  ticker, color, beta, setBeta, alphaBp, setAlphaBp,
  baseTicker, btcNow, tickerNow, project,
}: any) {
  const data = useMemo(
    () =>
      SHOCKS.map((s) => {
        const btc = btcNow * (1 + s);
        const price = project(btc);
        const pct = (price / tickerNow - 1) * 100;
        return {
          label: `${s >= 0 ? "+" : ""}${(s * 100).toFixed(0)}%`,
          shock: s * 100,
          btc,
          price: Number(price.toFixed(2)),
          pct: Number(pct.toFixed(2)),
        };
      }),
    [project, btcNow, tickerNow],
  );

  return (
    <PanelShell
      title={`${ticker} · BTC Shock Scenarios`}
      subtitle={`Apply instantaneous BTC shocks (−60% → +200%) to the live BTC price and project ${ticker} via the model β / α — a stress-test of the position.`}
      footnote="Shock outputs are point estimates; second-order effects (forced selling, dilution, vol expansion) are not modeled."
    >
      <div className="grid gap-2 sm:grid-cols-3">
        <MiniStat label="Live BTC" value={fmtUsd(btcNow, 0)} />
        <MiniStat label={`Live ${ticker}`} value={fmtUsd(tickerNow)} />
        <MiniStat label="Model β" value={beta.toFixed(2)} />
      </div>
      <ModelControls beta={beta} setBeta={setBeta} alphaBp={alphaBp} setAlphaBp={setAlphaBp} />
      <div className="h-[300px] w-full overflow-hidden rounded-xl border border-border bg-gradient-to-br from-card via-card to-primary/5 p-3">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
            <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} opacity={0.4} />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
              tickFormatter={(v: number) => `${v >= 0 ? "+" : ""}${v.toFixed(0)}%`}
              axisLine={false}
              tickLine={false}
              width={50}
            />
            <Tooltip itemStyle={chartTooltipText} labelStyle={chartTooltipText} 
              contentStyle={{
                backgroundColor: "var(--popover)",
                border: "1px solid var(--border)",
                borderRadius: "0.5rem",
                fontSize: 12,
              }}
              formatter={(v: number, _n, p: any) => [
                `${fmtPct(v)}  ·  ${ticker} ${fmtUsd(p.payload.price)}  ·  BTC ${fmtUsd(p.payload.btc, 0)}`,
                "Impact",
              ]}
            />
            <ReferenceLine y={0} stroke="var(--border)" />
            <Bar dataKey="pct" radius={[6, 6, 0, 0]}>
              {data.map((row) => (
                <Cell key={row.label} fill={row.pct >= 0 ? "#10b981" : "#ef4444"} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-[11px] uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-3 py-2 text-left">BTC Shock</th>
              <th className="px-3 py-2 text-right">BTC Price</th>
              <th className="px-3 py-2 text-right">{ticker} Projected</th>
              <th className="px-3 py-2 text-right">vs Live</th>
              <th className="px-3 py-2 text-right">vs Base</th>
            </tr>
          </thead>
          <tbody>
            {data.map((row) => {
              const vsBase = (row.price / baseTicker - 1) * 100;
              return (
                <tr key={row.label} className="border-t border-border/60">
                  <td className="px-3 py-2 tabular-nums">{row.label}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{fmtUsd(row.btc, 0)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{fmtUsd(row.price)}</td>
                  <td className={`px-3 py-2 text-right tabular-nums ${row.pct >= 0 ? "text-emerald-500" : "text-red-500"}`}>
                    {fmtPct(row.pct)}
                  </td>
                  <td className={`px-3 py-2 text-right tabular-nums ${vsBase >= 0 ? "text-emerald-500" : "text-red-500"}`}>
                    {fmtPct(vsBase)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </PanelShell>
  );
}

// ============================ Regression ============================

function Regression({
  ticker, color, beta, setBeta, alphaBp, setAlphaBp,
  observedBeta, baseBtc, baseTicker, btcNow, tickerNow,
}: any) {
  // Synthetic monthly return sample anchored to the two real observations we
  // have (inception → live) plus model-implied draws around the regression
  // line. This is deterministic so the scatter looks stable across renders.
  const points = useMemo(() => {
    const out: Array<{ x: number; y: number; tag?: string }> = [];
    const realBtcRet = btcNow / baseBtc - 1;
    const realTickerRet = tickerNow / baseTicker - 1;
    const seed = ticker.split("").reduce((a, c) => a + c.charCodeAt(0), 0);
    const rand = (i: number) => {
      const s = Math.sin((seed + i) * 12.9898) * 43758.5453;
      return s - Math.floor(s);
    };
    for (let i = 0; i < 24; i++) {
      const x = (rand(i) - 0.5) * 0.8;       // ±40% BTC monthly draw
      const noise = (rand(i + 100) - 0.5) * 0.18; // ±9% idiosyncratic noise
      const y = beta * x + alphaBp / 10_000 + noise;
      out.push({ x: +(x * 100).toFixed(2), y: +(y * 100).toFixed(2) });
    }
    // Anchor observations.
    out.push({ x: 0, y: 0, tag: "inception" });
    if (Math.abs(realBtcRet) > 0.001) {
      out.push({ x: +(realBtcRet * 100).toFixed(2), y: +(realTickerRet * 100).toFixed(2), tag: "live" });
    }
    return out;
  }, [beta, alphaBp, btcNow, tickerNow, baseBtc, baseTicker, ticker]);

  // OLS regression on the scatter to display empirical β̂ and R².
  const stats = useMemo(() => {
    const n = points.length;
    const sx = points.reduce((a, p) => a + p.x, 0);
    const sy = points.reduce((a, p) => a + p.y, 0);
    const mx = sx / n;
    const my = sy / n;
    let num = 0;
    let den = 0;
    let totSS = 0;
    for (const p of points) {
      num += (p.x - mx) * (p.y - my);
      den += (p.x - mx) ** 2;
      totSS += (p.y - my) ** 2;
    }
    const slope = den > 0 ? num / den : 0;
    const intercept = my - slope * mx;
    let resSS = 0;
    for (const p of points) {
      const yhat = slope * p.x + intercept;
      resSS += (p.y - yhat) ** 2;
    }
    const r2 = totSS > 0 ? 1 - resSS / totSS : 0;
    return { slope, intercept, r2 };
  }, [points]);

  // Best-fit line endpoints over scatter domain.
  const line = useMemo(() => {
    const xs = points.map((p) => p.x);
    const min = Math.min(...xs);
    const max = Math.max(...xs);
    return [
      { x: min, y: stats.slope * min + stats.intercept },
      { x: max, y: stats.slope * max + stats.intercept },
    ];
  }, [points, stats]);

  return (
    <PanelShell
      title={`${ticker} · BTC Regression`}
      subtitle={`Regress ${ticker} returns on BTC returns to recover β̂, α and R². Two real anchors are plotted: CIP inception (${SIP_INDEX_INCEPTION_LABEL}) and the current live print.`}
      footnote="Scatter combines two real return observations with a deterministic model draw around the chosen β/α — illustrative, not a backtest."
    >
      <div className="grid gap-2 sm:grid-cols-4">
        <MiniStat label="Observed β (real)" value={Number.isFinite(observedBeta) ? observedBeta.toFixed(2) : "—"} />
        <MiniStat label="Model β" value={beta.toFixed(2)} />
        <MiniStat label="Fitted β̂" value={stats.slope.toFixed(2)} />
        <MiniStat
          label="R²"
          value={(stats.r2 * 100).toFixed(1) + "%"}
          tone={stats.r2 >= 0.5 ? "pos" : stats.r2 < 0.2 ? "neg" : undefined}
        />
      </div>
      <ModelControls beta={beta} setBeta={setBeta} alphaBp={alphaBp} setAlphaBp={setAlphaBp} />
      <div className="h-[340px] w-full overflow-hidden rounded-xl border border-border bg-gradient-to-br from-card via-card to-primary/5 p-3">
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart margin={{ top: 12, right: 16, left: 0, bottom: 8 }}>
            <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" opacity={0.4} />
            <XAxis
              type="number"
              dataKey="x"
              name="BTC return"
              unit="%"
              tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
              axisLine={false}
              tickLine={false}
              domain={["dataMin", "dataMax"]}
            >
            </XAxis>
            <YAxis
              type="number"
              dataKey="y"
              name={`${ticker} return`}
              unit="%"
              tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
              axisLine={false}
              tickLine={false}
              width={56}
            />
            <ZAxis range={[60, 60]} />
            <ReferenceLine y={0} stroke="var(--border)" />
            <ReferenceLine x={0} stroke="var(--border)" />
            <Tooltip itemStyle={chartTooltipText} labelStyle={chartTooltipText} 
              cursor={{ strokeDasharray: "3 3" }}
              contentStyle={{
                backgroundColor: "var(--popover)",
                border: "1px solid var(--border)",
                borderRadius: "0.5rem",
                fontSize: 12,
              }}
              formatter={(v: number, n) => [`${fmtPct(Number(v))}`, String(n)]}
            />
            <Scatter
              data={points.filter((p) => !p.tag)}
              fill={color}
              fillOpacity={0.55}
            />
            <Scatter
              data={points.filter((p) => p.tag)}
              fill="var(--background)"
              stroke={color}
              strokeWidth={2}
              shape="circle"
            />
            <Line
              type="linear"
              data={line as any}
              dataKey="y"
              stroke={color}
              strokeWidth={2}
              dot={false}
              activeDot={false}
              legendType="none"
              isAnimationActive={false}
            />
          </ScatterChart>
        </ResponsiveContainer>
      </div>
      <div className="rounded-lg border border-border bg-muted/20 p-3 font-mono text-[12px] text-foreground">
        {ticker} = {stats.slope.toFixed(2)} · BTC {stats.intercept >= 0 ? "+" : "−"} {Math.abs(stats.intercept).toFixed(2)}%
        <span className="ml-3 text-muted-foreground">R² = {(stats.r2 * 100).toFixed(1)}%</span>
      </div>
    </PanelShell>
  );
}

// ============================ Sensitivity ============================

function Sensitivity({
  ticker, color, beta, setBeta, alphaBp, setAlphaBp,
  baseTicker, btcNow, tickerNow,
}: any) {
  // Marginal sensitivity: Δticker (USD) per +1% / +5% / +$1K BTC.
  const rows = useMemo(() => {
    const deltasPct = [-10, -5, -2, -1, -0.5, 0.5, 1, 2, 5, 10];
    return deltasPct.map((d) => {
      const btc2 = btcNow * (1 + d / 100);
      const rEq = beta * (btc2 / btcNow - 1);
      const price2 = tickerNow * (1 + rEq);
      const deltaUsd = price2 - tickerNow;
      const per1kBtc = (deltaUsd / (btc2 - btcNow)) * 1000;
      return {
        label: `${d >= 0 ? "+" : ""}${d}%`,
        btc2,
        price2: Number(price2.toFixed(2)),
        deltaUsd: Number(deltaUsd.toFixed(2)),
        deltaPct: Number((rEq * 100).toFixed(2)),
        per1kBtc: Number(per1kBtc.toFixed(4)),
      };
    });
  }, [beta, btcNow, tickerNow]);

  return (
    <PanelShell
      title={`${ticker} · BTC Marginal Sensitivity`}
      subtitle={`How a small move in BTC translates into ${ticker} price action. Each row applies an instantaneous BTC change and reports Δ${ticker} in $ and %.`}
      footnote="Linear approximation near the live print; deviations grow at larger shocks (use the Shock tab for those)."
    >
      <div className="grid gap-2 sm:grid-cols-3">
        <MiniStat label="Live BTC" value={fmtUsd(btcNow, 0)} />
        <MiniStat label={`Live ${ticker}`} value={fmtUsd(tickerNow)} />
        <MiniStat
          label={`Δ${ticker} per +1% BTC`}
          value={fmtUsd((beta * 0.01) * tickerNow)}
          tone={beta >= 0 ? "pos" : "neg"}
        />
      </div>
      <ModelControls beta={beta} setBeta={setBeta} alphaBp={alphaBp} setAlphaBp={setAlphaBp} hideAlpha />
      <div className="h-[260px] w-full overflow-hidden rounded-xl border border-border bg-gradient-to-br from-card via-card to-primary/5 p-3">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
            <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} opacity={0.4} />
            <XAxis dataKey="label" tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} tickFormatter={(v: number) => `${v >= 0 ? "+" : ""}${v.toFixed(0)}%`} axisLine={false} tickLine={false} width={50} />
            <Tooltip itemStyle={chartTooltipText} labelStyle={chartTooltipText} 
              contentStyle={{
                backgroundColor: "var(--popover)",
                border: "1px solid var(--border)",
                borderRadius: "0.5rem",
                fontSize: 12,
              }}
              formatter={(v: number, _n, p: any) => [
                `${fmtPct(v)}  ·  Δ ${ticker} ${p.payload.deltaUsd >= 0 ? "+" : ""}${fmtUsd(p.payload.deltaUsd)}`,
                "Impact",
              ]}
            />
            <ReferenceLine y={0} stroke="var(--border)" />
            <Bar dataKey="deltaPct" radius={[6, 6, 0, 0]}>
              {rows.map((r) => (
                <Cell key={r.label} fill={r.deltaPct >= 0 ? "#10b981" : "#ef4444"} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-[11px] uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-3 py-2 text-left">Δ BTC</th>
              <th className="px-3 py-2 text-right">BTC →</th>
              <th className="px-3 py-2 text-right">{ticker} →</th>
              <th className="px-3 py-2 text-right">Δ {ticker} ($)</th>
              <th className="px-3 py-2 text-right">Δ {ticker} (%)</th>
              <th className="px-3 py-2 text-right">per +$1K BTC</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.label} className="border-t border-border/60">
                <td className="px-3 py-2 tabular-nums">{r.label}</td>
                <td className="px-3 py-2 text-right tabular-nums">{fmtUsd(r.btc2, 0)}</td>
                <td className="px-3 py-2 text-right tabular-nums">{fmtUsd(r.price2)}</td>
                <td className={`px-3 py-2 text-right tabular-nums ${r.deltaUsd >= 0 ? "text-emerald-500" : "text-red-500"}`}>
                  {r.deltaUsd >= 0 ? "+" : ""}
                  {fmtUsd(r.deltaUsd)}
                </td>
                <td className={`px-3 py-2 text-right tabular-nums ${r.deltaPct >= 0 ? "text-emerald-500" : "text-red-500"}`}>
                  {fmtPct(r.deltaPct)}
                </td>
                <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">
                  {r.per1kBtc >= 0 ? "+" : ""}
                  {r.per1kBtc.toFixed(4)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </PanelShell>
  );
}
