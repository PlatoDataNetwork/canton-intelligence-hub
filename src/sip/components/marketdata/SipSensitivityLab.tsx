// @ts-nocheck — imported CIP code, kept close to the source project.
// Interactive sensitivity & scenario-heatmap explorer for the CIPX Index.
// Drives two views from the workbook data already loaded in
// `src/lib/sipRegression.ts`:
//
//   1. Curves  — BTC slider + per-leg modeled prices + CIPX Index across the
//                full BTC_Scenarios grid (linearly interpolated between the
//                14 published rows).
//   2. Heatmap — uses the complete-factor regression coefficients to project
//                a single-day CIPX Index % return for a grid of BTC shocks
//                crossed with any secondary factor (ΔmNAV, Δ10Y, ΔHY OAS,
//                ΔFed Funds, ΔVIX, QQQ return). Each cell aggregates the
//                six legs (BTC plus the five equity legs) into a
//                dollar-weighted index-level return.
//
// All numbers are sourced from `SIP_dollar_weighted_final_V1.xlsx` — no
// hand-tuned constants here.
import { useMemo, useState } from "react";
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/sip/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/sip/components/ui/tabs";
import { Slider } from "@/sip/components/ui/slider";
import { Badge } from "@/sip/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/sip/components/ui/select";
import {
  SIP_BTC_SCENARIOS,
  SIP_FULL_REGRESSION,
  interpolateSipIndexFromBtc,
} from "@/sip/lib/sipRegression";
import { SIP_INDEX_INCEPTION_BASELINE } from "@/sip/lib/sipIndex";
import { chartTooltipText } from "@/cip-protocol/chartTheme";

const BTC_BASE = SIP_INDEX_INCEPTION_BASELINE.BTC;

const fmtUsd0 = (n: number) =>
  n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const fmtUsd2 = (n: number) =>
  n.toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtPct1 = (n: number) =>
  `${(n * 100).toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
const fmtPct2 = (n: number) =>
  `${(n * 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;

// Pull coefficient by variable name from a regression row
const coef = (dep: string, variable: string): number => {
  const row = SIP_FULL_REGRESSION.find((m) => m.dependent === dep);
  const c = row?.coefficients.find((x) => x.variable === variable);
  return c?.coef ?? 0;
};

interface ShockVector {
  btcReturn: number;          // decimal e.g. 0.05
  qqqReturn: number;          // decimal
  dMnav: number;              // decimal change in diluted mNAV (Δ)
  d10y: number;               // bps / 100 — same units as regression (Δ 10Y in % pts)
  dHyOas: number;             // same
  dFedFunds: number;          // %
  dVix: number;               // points
}

/** Project a single-day return for each leg from the complete-factor
 *  regression, then aggregate into a CIPX Index % return.
 *  Equal-dollar weights at May 1, 2026 inception → index return at t=0
 *  is the simple average of the 6 leg returns. */
function projectShock(shock: ShockVector) {
  const mstr =
    coef("MSTR", "Intercept") +
    coef("MSTR", "BTC_Return") * shock.btcReturn +
    coef("MSTR", "QQQ_Return") * shock.qqqReturn +
    coef("MSTR", "Delta_Diluted mNAV") * shock.dMnav +
    coef("MSTR", "Delta_10Y") * shock.d10y +
    coef("MSTR", "Delta_HY OAS") * shock.dHyOas +
    coef("MSTR", "Delta_Implied Fed Funds") * shock.dFedFunds +
    coef("MSTR", "Delta_VIX") * shock.dVix;

  const legReturn = (dep: "STRK" | "STRF" | "STRC" | "STRD") =>
    coef(dep, "Intercept") +
    coef(dep, "BTC_Return") * shock.btcReturn +
    coef(dep, "MSTR_Return") * mstr +
    coef(dep, "Delta_Diluted mNAV") * shock.dMnav +
    coef(dep, "Delta_10Y") * shock.d10y +
    coef(dep, "Delta_HY OAS") * shock.dHyOas +
    coef(dep, "Delta_Implied Fed Funds") * shock.dFedFunds +
    coef(dep, "Delta_VIX") * shock.dVix;

  const strk = legReturn("STRK");
  const strf = legReturn("STRF");
  const strc = legReturn("STRC");
  const strd = legReturn("STRD");

  const sip = (shock.btcReturn + mstr + strk + strf + strc + strd) / 6;
  return { btc: shock.btcReturn, mstr, strk, strf, strc, strd, sip };
}

// secondary-factor configuration for the heatmap
type FactorKey = "dMnav" | "d10y" | "dHyOas" | "dFedFunds" | "dVix" | "qqqReturn";
const FACTORS: Record<
  FactorKey,
  { label: string; unit: string; range: number[]; format: (n: number) => string }
> = {
  dMnav: {
    label: "Δ Diluted mNAV",
    unit: "%",
    range: [-0.05, -0.025, -0.01, 0, 0.01, 0.025, 0.05],
    format: (n) => `${n >= 0 ? "+" : ""}${(n * 100).toFixed(1)}%`,
  },
  d10y: {
    label: "Δ 10Y Yield",
    unit: "% pts",
    range: [-0.5, -0.25, -0.1, 0, 0.1, 0.25, 0.5],
    format: (n) => `${n >= 0 ? "+" : ""}${n.toFixed(2)}`,
  },
  dHyOas: {
    label: "Δ HY OAS",
    unit: "% pts",
    range: [-1, -0.5, -0.25, 0, 0.25, 0.5, 1],
    format: (n) => `${n >= 0 ? "+" : ""}${n.toFixed(2)}`,
  },
  dFedFunds: {
    label: "Δ Implied Fed Funds",
    unit: "% pts",
    range: [-0.5, -0.25, -0.1, 0, 0.1, 0.25, 0.5],
    format: (n) => `${n >= 0 ? "+" : ""}${n.toFixed(2)}`,
  },
  dVix: {
    label: "Δ VIX",
    unit: "pts",
    range: [-10, -5, -2, 0, 2, 5, 10],
    format: (n) => `${n >= 0 ? "+" : ""}${n.toFixed(0)}`,
  },
  qqqReturn: {
    label: "QQQ Return",
    unit: "%",
    range: [-0.05, -0.025, -0.01, 0, 0.01, 0.025, 0.05],
    format: (n) => `${n >= 0 ? "+" : ""}${(n * 100).toFixed(1)}%`,
  },
};

const BTC_SHOCKS = [-0.25, -0.15, -0.1, -0.05, -0.025, 0, 0.025, 0.05, 0.1, 0.15, 0.25];

// Map a CIP return to an HSL color: red → neutral → emerald.
function heatColor(sipRet: number) {
  const clamp = Math.max(-0.15, Math.min(0.15, sipRet));
  const intensity = Math.min(1, Math.abs(clamp) / 0.12);
  if (clamp >= 0) {
    // emerald
    return `hsl(152 70% ${50 - intensity * 20}% / ${0.18 + intensity * 0.7})`;
  }
  return `hsl(0 78% ${55 - intensity * 18}% / ${0.18 + intensity * 0.7})`;
}

export default function SipSensitivityLab() {
  const [btcSliderPct, setBtcSliderPct] = useState<number[]>([0]); // BTC move from baseline as %
  const [factor, setFactor] = useState<FactorKey>("dMnav");

  const btcPrice = BTC_BASE * (1 + btcSliderPct[0] / 100);

  const interpolated = useMemo(() => interpolateSipIndexFromBtc(btcPrice), [btcPrice]);

  // Build the full per-leg curve from interpolated scenario grid
  const curveData = useMemo(() => {
    const minBtc = SIP_BTC_SCENARIOS[0].btc;
    const maxBtc = SIP_BTC_SCENARIOS[SIP_BTC_SCENARIOS.length - 1].btc;
    const steps = 80;
    const points = [];
    for (let i = 0; i <= steps; i++) {
      const b = minBtc + ((maxBtc - minBtc) * i) / steps;
      const r = interpolateSipIndexFromBtc(b);
      points.push({
        btc: b,
        sipIndex: r.sipIndex,
        mstr: r.mstr,
        strk: r.strk,
        strf: r.strf,
        strc: r.strc,
        strd: r.strd,
      });
    }
    return points;
  }, []);

  // Heatmap rows (BTC shocks) × cols (selected factor range)
  const heatmap = useMemo(() => {
    const cfg = FACTORS[factor];
    const rows = BTC_SHOCKS.map((btcRet) => ({
      btcRet,
      cells: cfg.range.map((factorVal) => {
        const shock: ShockVector = {
          btcReturn: btcRet,
          qqqReturn: factor === "qqqReturn" ? factorVal : 0,
          dMnav: factor === "dMnav" ? factorVal : 0,
          d10y: factor === "d10y" ? factorVal : 0,
          dHyOas: factor === "dHyOas" ? factorVal : 0,
          dFedFunds: factor === "dFedFunds" ? factorVal : 0,
          dVix: factor === "dVix" ? factorVal : 0,
        };
        const out = projectShock(shock);
        return { factorVal, ...out };
      }),
    }));
    return rows;
  }, [factor]);

  const cfg = FACTORS[factor];

  return (
    <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
            Sensitivity Lab
          </div>
          <h2 className="mt-1 text-2xl font-bold sm:text-3xl">
            CIPX Index — interactive sensitivity &amp; scenario heatmaps
          </h2>
          <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
            Explore the CIPX Index against any BTC level on the published
            scenario grid, and stress-test single-day index returns under joint
            BTC × factor shocks using the complete-factor regression
            coefficients (β_BTC, β_QQQ, β_mNAV, β_10Y, β_HY OAS, β_Fed Funds,
            β_VIX) sourced from the workbook.
          </p>
        </div>
        <Badge variant="outline" className="font-mono text-[10px]">
          BTC base = {fmtUsd0(BTC_BASE)}
        </Badge>
      </div>

      <Tabs defaultValue="curves">
        <TabsList className="grid w-full grid-cols-2 md:w-auto md:grid-cols-2">
          <TabsTrigger value="curves">BTC Scenario Curves</TabsTrigger>
          <TabsTrigger value="heatmap">Factor-Shock Heatmap</TabsTrigger>
        </TabsList>

        {/* CURVES */}
        <TabsContent value="curves" className="mt-6 space-y-6">
          <Card className="border-border/60 bg-background/60">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">
                BTC scenario slider
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                Drag to set BTC vs the May 1, 2026 baseline. Per-leg prices,
                CIPX Index, and $CIP token are interpolated across the
                published <span className="font-mono">BTC_Scenarios</span> grid.
              </p>
            </CardHeader>
            <CardContent className="space-y-5 pt-2">
              <div className="space-y-2">
                <div className="flex items-baseline justify-between text-xs">
                  <span className="text-muted-foreground">BTC shock vs baseline</span>
                  <span className="font-mono text-base font-semibold">
                    {btcSliderPct[0] >= 0 ? "+" : ""}
                    {btcSliderPct[0].toFixed(1)}% →{" "}
                    <span className="text-primary">{fmtUsd0(btcPrice)}</span>
                  </span>
                </div>
                <Slider
                  min={-40}
                  max={130}
                  step={0.5}
                  value={btcSliderPct}
                  onValueChange={setBtcSliderPct}
                />
                <div className="flex justify-between text-[10px] font-mono text-muted-foreground">
                  <span>-40% ($47k)</span>
                  <span>baseline</span>
                  <span>+130% ($180k)</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
                <Stat label="CIPX Index" value={interpolated.sipIndex.toFixed(2)} accent />
                <Stat label="$CIP" value={`$${interpolated.sipToken.toFixed(4)}`} accent />
                <Stat label="MSTR" value={fmtUsd2(interpolated.mstr)} />
                <Stat label="STRK" value={fmtUsd2(interpolated.strk)} />
                <Stat label="STRF" value={fmtUsd2(interpolated.strf)} />
                <Stat label="STRC" value={fmtUsd2(interpolated.strc)} />
                <Stat label="STRD" value={fmtUsd2(interpolated.strd)} />
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-background/60">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Per-leg sensitivity curves</CardTitle>
              <p className="text-xs text-muted-foreground">
                Modeled price for each leg across the BTC scenario range, with
                the CIPX Index print on the right axis.
              </p>
            </CardHeader>
            <CardContent className="h-[380px] pt-0">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={curveData} margin={{ top: 8, right: 16, bottom: 8, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" opacity={0.4} />
                  <XAxis
                    dataKey="btc"
                    tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`}
                    stroke="var(--muted-foreground)"
                    fontSize={11}
                  />
                  <YAxis
                    yAxisId="px"
                    stroke="var(--muted-foreground)"
                    fontSize={11}
                    tickFormatter={(v) => `$${v}`}
                  />
                  <YAxis
                    yAxisId="idx"
                    orientation="right"
                    stroke="var(--primary)"
                    fontSize={11}
                  />
                  <Tooltip itemStyle={chartTooltipText} labelStyle={chartTooltipText} 
                    contentStyle={{
                      background: "var(--background)",
                      border: "1px solid var(--border)",
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                    labelFormatter={(v) => `BTC ${fmtUsd0(Number(v))}`}
                    formatter={(v: number, name) =>
                      name === "CIPX Index" ? [v.toFixed(2), name] : [fmtUsd2(v), name]
                    }
                  />
                  <ReferenceLine
                    yAxisId="idx"
                    y={1000}
                    stroke="var(--muted-foreground)"
                    strokeDasharray="4 4"
                  />
                  <ReferenceLine
                    yAxisId="px"
                    x={btcPrice}
                    stroke="var(--primary)"
                    strokeDasharray="2 4"
                    label={{ value: "Slider", position: "top", fontSize: 10, fill: "var(--primary)" }}
                  />
                  <Area
                    yAxisId="idx"
                    type="monotone"
                    dataKey="sipIndex"
                    name="CIPX Index"
                    stroke="var(--primary)"
                    fill="color-mix(in srgb, var(--primary) 15%, transparent)"
                    strokeWidth={2}
                  />
                  <Line yAxisId="px" type="monotone" dataKey="mstr" name="MSTR" stroke="hsl(38 92% 50%)" strokeWidth={1.3} dot={false} />
                  <Line yAxisId="px" type="monotone" dataKey="strk" name="STRK" stroke="hsl(199 89% 48%)" strokeWidth={1.1} dot={false} />
                  <Line yAxisId="px" type="monotone" dataKey="strf" name="STRF" stroke="hsl(152 70% 45%)" strokeWidth={1.1} dot={false} />
                  <Line yAxisId="px" type="monotone" dataKey="strc" name="STRC" stroke="hsl(280 70% 60%)" strokeWidth={1.1} dot={false} />
                  <Line yAxisId="px" type="monotone" dataKey="strd" name="STRD" stroke="hsl(340 75% 55%)" strokeWidth={1.1} dot={false} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </ComposedChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </TabsContent>

        {/* HEATMAP */}
        <TabsContent value="heatmap" className="mt-6 space-y-6">
          <Card className="border-border/60 bg-background/60">
            <CardHeader className="pb-2">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <CardTitle className="text-base">
                    Joint BTC × factor shock — CIPX Index 1-day return
                  </CardTitle>
                  <p className="text-xs text-muted-foreground">
                    Single-day projection: each leg&apos;s return is built from
                    the complete-factor regression betas, then averaged into
                    the index (equal-dollar weights). Rows = BTC return,
                    columns = selected factor shock.
                  </p>
                </div>
                <Select value={factor} onValueChange={(v) => setFactor(v as FactorKey)}>
                  <SelectTrigger className="w-[220px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.keys(FACTORS) as FactorKey[]).map((k) => (
                      <SelectItem key={k} value={k}>
                        {FACTORS[k].label} ({FACTORS[k].unit})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </CardHeader>
            <CardContent className="pt-2">
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr>
                      <th className="sticky left-0 z-10 bg-background py-2 pr-3 text-left text-[10px] uppercase tracking-wider text-muted-foreground">
                        BTC ↓ / {cfg.label} →
                      </th>
                      {cfg.range.map((v) => (
                        <th key={v} className="px-1.5 py-2 text-center font-mono text-[10px] text-muted-foreground">
                          {cfg.format(v)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {heatmap.map((row) => (
                      <tr key={row.btcRet}>
                        <td className="sticky left-0 z-10 bg-background py-1.5 pr-3 text-right font-mono font-semibold">
                          {row.btcRet >= 0 ? "+" : ""}
                          {(row.btcRet * 100).toFixed(1)}%
                        </td>
                        {row.cells.map((cell, i) => (
                          <td
                            key={i}
                            className="px-1.5 py-1.5 text-center font-mono text-[11px]"
                            style={{ background: heatColor(cell.sip) }}
                            title={`BTC ${fmtPct1(cell.btc)} · ${cfg.label} ${cfg.format(cell.factorVal)}
CIP ${fmtPct2(cell.sip)}
MSTR ${fmtPct2(cell.mstr)} · STRK ${fmtPct2(cell.strk)} · STRF ${fmtPct2(cell.strf)} · STRC ${fmtPct2(cell.strc)} · STRD ${fmtPct2(cell.strd)}`}
                          >
                            {fmtPct2(cell.sip)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mt-4 flex items-center gap-3 text-[10px] text-muted-foreground">
                <span>Color scale</span>
                <div className="flex h-3 flex-1 overflow-hidden rounded">
                  {[-0.12, -0.08, -0.04, -0.01, 0, 0.01, 0.04, 0.08, 0.12].map((v) => (
                    <div key={v} className="flex-1" style={{ background: heatColor(v) }} />
                  ))}
                </div>
                <span className="font-mono">-12% → +12%</span>
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-background/60">
            <CardContent className="pt-6 text-xs text-muted-foreground">
              <strong className="text-foreground">Methodology.</strong>{" "}
              For each cell: MSTR return = β·shock vector (Complete-Factor
              regression, n=77). Preferreds (STRK/STRF/STRC/STRD) take that
              MSTR return as a regressor in addition to the same exogenous
              shocks. The index return is the equal-weighted average of the
              six leg returns — which is exact at inception (May 1, 2026) and
              a close approximation thereafter as dollar-weighted leg weights
              drift with relative performance. Negative β_BTC entries on
              STRC, STRF, STRK in the full regression are the workbook&apos;s
              own estimates; they reflect short-window covariance, not
              causality.
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </section>
  );
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="rounded-md border border-border/60 bg-background/60 px-3 py-2">
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className={`mt-0.5 font-mono text-sm font-semibold ${accent ? "text-primary" : ""}`}>
        {value}
      </div>
    </div>
  );
}
