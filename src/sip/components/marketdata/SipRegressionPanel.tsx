// @ts-nocheck — imported CIP code, kept close to the source project.
// Regression + BTC sensitivity panel sourced from the CIP regression
// spreadsheet (Long_Sample_Regression, Complete_Factor_Regression,
// BTC_Scenarios tabs). All numbers are imported verbatim — see
// `src/lib/sipRegression.ts`.
import { useMemo, useState } from "react";
import { useSipSnapshot } from "@/sip/hooks/useSipSnapshot";
import type { SipDailyRow } from "@/sip/lib/sipRegression";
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
import { Badge } from "@/sip/components/ui/badge";
import {
  SIP_LONG_REGRESSION,
  SIP_FULL_REGRESSION,
  SIP_BTC_SCENARIOS,
  SIP_BTC_BETAS,
  SIP_DAILY_HISTORY,
  SIP_REGRESSION_SOURCE,
  type RegressionModel,
} from "@/sip/lib/sipRegression";
import { SIP_INDEX_INCEPTION, SIP_INDEX_INCEPTION_LABEL } from "@/sip/lib/sipIndex";
import { chartTooltipText } from "@/cip-protocol/chartTheme";

const fmtNum = (n: number, d = 4) =>
  n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
const fmtPct = (n: number) =>
  `${(n * 100).toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
const fmtUsd = (n: number) =>
  n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

const significance = (t: number) => {
  const a = Math.abs(t);
  if (a >= 2.58) return { label: "p<0.01", tone: "bg-emerald-500/20 text-emerald-500" };
  if (a >= 1.96) return { label: "p<0.05", tone: "bg-emerald-500/15 text-emerald-400" };
  if (a >= 1.64) return { label: "p<0.10", tone: "bg-amber-500/15 text-amber-400" };
  return { label: "n.s.", tone: "bg-muted text-muted-foreground" };
};

function RegressionTable({ model }: { model: RegressionModel }) {
  return (
    <Card className="border-border/60 bg-background/60">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <CardTitle className="text-base">
            {model.dependent}{" "}
            <span className="font-mono text-xs text-muted-foreground">
              (n={model.n})
            </span>
          </CardTitle>
          <div className="flex items-center gap-2 text-xs">
            <span className="text-muted-foreground">R²</span>
            <span className="font-mono font-semibold">{fmtNum(model.r2, 4)}</span>
            <span className="text-muted-foreground">/ adj</span>
            <span className="font-mono">{fmtNum(model.adjR2, 4)}</span>
          </div>
        </div>
        <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
          {model.start} → {model.end}
        </p>
      </CardHeader>
      <CardContent className="pt-0">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border/50 text-left text-[10px] uppercase tracking-wider text-muted-foreground">
                <th className="py-2 pr-2 font-medium">Variable</th>
                <th className="py-2 pr-2 text-right font-medium">Coef</th>
                <th className="py-2 pr-2 text-right font-medium">Std Err</th>
                <th className="py-2 pr-2 text-right font-medium">t</th>
                <th className="py-2 text-right font-medium">Sig</th>
              </tr>
            </thead>
            <tbody>
              {model.coefficients.map((c) => {
                const sig = significance(c.t);
                return (
                  <tr key={c.variable} className="border-b border-border/30 last:border-0">
                    <td className="py-1.5 pr-2 font-medium">{c.variable}</td>
                    <td className="py-1.5 pr-2 text-right font-mono">{fmtNum(c.coef, 4)}</td>
                    <td className="py-1.5 pr-2 text-right font-mono text-muted-foreground">{fmtNum(c.se, 4)}</td>
                    <td className="py-1.5 pr-2 text-right font-mono">{fmtNum(c.t, 2)}</td>
                    <td className="py-1.5 text-right">
                      <span className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${sig.tone}`}>
                        {sig.label}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

export default function SipRegressionPanel() {
  const [view, setView] = useState<"backtest" | "long" | "full" | "scenarios" | "betas">("backtest");

  const { snap, tokenPrice, loading } = useSipSnapshot();

  // Merge a live "today" row on top of the bundled history so the table and
  // backtest chart stay current every day without a redeploy. If today's date
  // is already present in the bundled history, we replace it with live data.
  const dailyHistory = useMemo<SipDailyRow[]>(() => {
    const base = SIP_DAILY_HISTORY.slice();
    if (loading || !snap?.contributions?.length) return base;
    const px = (t: string) =>
      snap.contributions.find((c) => c.ticker === t)?.price ?? null;
    const today = new Date().toISOString().slice(0, 10);
    const btc = px("BTC"), mstr = px("MSTR"), strk = px("STRK"),
      strf = px("STRF"), strc = px("STRC"), strd = px("STRD");
    if ([btc, mstr, strk, strf, strc, strd].some((v) => v == null)) return base;
    const liveRow: SipDailyRow = {
      date: today,
      btc: btc as number, mstr: mstr as number, strk: strk as number,
      strf: strf as number, strc: strc as number, strd: strd as number,
      sipIndex: Number(snap.value.toFixed(4)),
      sipToken: Number(tokenPrice.toFixed(6)),
    };
    const lastDate = base[base.length - 1]?.date ?? "";
    if (lastDate === today) base[base.length - 1] = liveRow;
    else if (today > lastDate) base.push(liveRow);
    return base;
  }, [snap, tokenPrice, loading]);

  const backtestSeries = useMemo(
    () =>
      dailyHistory.map((r) => ({
        date: r.date,
        t: new Date(r.date + "T00:00:00Z").getTime(),
        sipIndex: r.sipIndex,
        btc: r.btc,
        mstr: r.mstr,
      })),
    [dailyHistory],
  );


  const scenarioChart = useMemo(
    () =>
      SIP_BTC_SCENARIOS.map((r) => ({
        btc: r.btc,
        sipIndex: r.sipIndex,
        sipToken: r.sipToken,
        mstr: r.mstr,
        btcLabel: `$${(r.btc / 1000).toFixed(0)}k`,
      })),
    [],
  );

  return (
    <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
            Statistical Model
          </div>
          <h2 className="mt-1 text-2xl font-bold sm:text-3xl">
            Regression &amp; BTC Sensitivity
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Imported verbatim from the CIP regression workbook. The long
            sample (n≈177, Sep 2025 → May 2026) and complete-factor sample
            (n=37, adds Fed Funds + VIX) explain each leg&apos;s daily return.
            BTC sensitivity rows model CIPX Index prints across BTC scenarios.
          </p>
        </div>
        <Badge variant="outline" className="font-mono text-[10px]">
          {SIP_REGRESSION_SOURCE.rawRange}
        </Badge>
      </div>

      <Tabs value={view} onValueChange={(v) => setView(v as typeof view)}>
        <TabsList className="grid w-full grid-cols-2 md:w-auto md:grid-cols-5">
          <TabsTrigger value="backtest">Daily Backtest</TabsTrigger>
          <TabsTrigger value="long">Long Sample</TabsTrigger>
          <TabsTrigger value="full">Complete Factor</TabsTrigger>
          <TabsTrigger value="scenarios">BTC Scenarios</TabsTrigger>
          <TabsTrigger value="betas">Implied Betas</TabsTrigger>
        </TabsList>

        <TabsContent value="backtest" className="mt-6 space-y-6">
          <Card className="border-border/60 bg-background/60">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">
                CIPX Index — daily backtest ({dailyHistory.length} sessions)
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                Dollar-weighted index applied to historical closes from{" "}
                <span className="font-mono">{dailyHistory[0].date}</span> →{" "}
                <span className="font-mono">{dailyHistory[dailyHistory.length - 1].date}</span>.
                Base = 1,000 on May 1, 2026. Source:{" "}
                <span className="font-mono">Daily_Data</span> tab.
              </p>
            </CardHeader>
            <CardContent className="h-[340px] pt-0">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={backtestSeries} margin={{ top: 8, right: 16, bottom: 8, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" opacity={0.4} />
                  <XAxis
                    dataKey="t"
                    type="number"
                    scale="time"
                    domain={["dataMin", "dataMax"]}
                    tickFormatter={(v) => new Date(v).toLocaleDateString("en-US", { month: "short", year: "2-digit" })}
                    stroke="var(--muted-foreground)"
                    fontSize={11}
                  />
                  <YAxis
                    yAxisId="idx"
                    stroke="var(--muted-foreground)"
                    fontSize={11}
                    domain={["dataMin - 50", "dataMax + 50"]}
                  />
                  <YAxis
                    yAxisId="btc"
                    orientation="right"
                    stroke="var(--muted-foreground)"
                    fontSize={11}
                    tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`}
                  />
                  <Tooltip itemStyle={chartTooltipText} labelStyle={chartTooltipText} 
                    contentStyle={{
                      background: "var(--background)",
                      border: "1px solid var(--border)",
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                    labelFormatter={(v) => new Date(Number(v)).toLocaleDateString()}
                    formatter={(v: number, name) =>
                      name === "CIPX Index" ? [fmtNum(v, 2), name] : [fmtUsd(v), name]
                    }
                  />
                  <ReferenceLine
                    yAxisId="idx"
                    y={1000}
                    stroke="var(--muted-foreground)"
                    strokeDasharray="4 4"
                    label={{ value: "Base = 1,000", position: "right", fontSize: 10, fill: "var(--muted-foreground)" }}
                  />
                  <ReferenceLine
                    yAxisId="idx"
                    x={new Date("2026-05-01T00:00:00Z").getTime()}
                    stroke="var(--primary)"
                    strokeDasharray="2 4"
                    label={{ value: "Inception", position: "top", fontSize: 10, fill: "var(--primary)" }}
                  />
                  <Area
                    yAxisId="idx"
                    type="monotone"
                    dataKey="sipIndex"
                    name="CIPX Index"
                    stroke="var(--primary)"
                    fill="color-mix(in srgb, var(--primary) 18%, transparent)"
                    strokeWidth={2}
                  />
                  <Line
                    yAxisId="btc"
                    type="monotone"
                    dataKey="btc"
                    name="BTC"
                    stroke="hsl(38 92% 50%)"
                    strokeWidth={1.2}
                    dot={false}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </ComposedChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-background/60">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Daily Data — since CIP inception</CardTitle>
              <p className="text-xs text-muted-foreground">
                Every session from <span className="font-mono">{SIP_INDEX_INCEPTION_LABEL}</span>{" "}
                inception to today, newest first. Scroll for older prints.
              </p>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="max-h-[420px] overflow-auto rounded-md border border-border/40">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 z-10 bg-background/95 backdrop-blur">
                    <tr className="border-b border-border/50 text-left text-[10px] uppercase tracking-wider text-muted-foreground">
                      <th className="py-2 pl-3 pr-3">Date</th>
                      <th className="py-2 pr-3 text-right">BTC</th>
                      <th className="py-2 pr-3 text-right">MSTR</th>
                      <th className="py-2 pr-3 text-right">STRK</th>
                      <th className="py-2 pr-3 text-right">STRF</th>
                      <th className="py-2 pr-3 text-right">STRC</th>
                      <th className="py-2 pr-3 text-right">STRD</th>
                      <th className="py-2 pr-3 text-right">CIPX Index</th>
                      <th className="py-2 pr-3 text-right">$CIP</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dailyHistory
                      .filter((r) => r.date >= SIP_INDEX_INCEPTION)
                      .slice()
                      .reverse()
                      .map((r) => (
                        <tr key={r.date} className="border-b border-border/30 last:border-0">
                          <td className="py-1.5 pl-3 pr-3 font-mono">{r.date}</td>
                          <td className="py-1.5 pr-3 text-right font-mono">{fmtUsd(r.btc)}</td>
                          <td className="py-1.5 pr-3 text-right font-mono">{r.mstr.toFixed(2)}</td>
                          <td className="py-1.5 pr-3 text-right font-mono">{r.strk.toFixed(2)}</td>
                          <td className="py-1.5 pr-3 text-right font-mono">{r.strf.toFixed(2)}</td>
                          <td className="py-1.5 pr-3 text-right font-mono">{r.strc.toFixed(2)}</td>
                          <td className="py-1.5 pr-3 text-right font-mono">{r.strd.toFixed(2)}</td>
                          <td className="py-1.5 pr-3 text-right font-mono font-semibold">{r.sipIndex.toFixed(2)}</td>
                          <td className="py-1.5 pr-3 text-right font-mono">${r.sipToken.toFixed(4)}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="long" className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {SIP_LONG_REGRESSION.map((m) => (
            <RegressionTable key={m.dependent} model={m} />
          ))}
        </TabsContent>

        <TabsContent value="full" className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {SIP_FULL_REGRESSION.map((m) => (
            <RegressionTable key={m.dependent} model={m} />
          ))}
        </TabsContent>

        <TabsContent value="scenarios" className="mt-6 space-y-6">
          <Card className="border-border/60 bg-background/60">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">CIPX Index vs BTC scenario curve</CardTitle>
              <p className="text-xs text-muted-foreground">
                Modeled CIPX Index print (base = 1,000 on May 1, 2026) across
                hypothetical BTC prints. Source: <span className="font-mono">BTC_Scenarios</span> tab.
              </p>
            </CardHeader>
            <CardContent className="h-[320px] pt-0">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={scenarioChart} margin={{ top: 8, right: 16, bottom: 8, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" opacity={0.4} />
                  <XAxis
                    dataKey="btc"
                    tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`}
                    stroke="var(--muted-foreground)"
                    fontSize={11}
                  />
                  <YAxis
                    yAxisId="idx"
                    stroke="var(--muted-foreground)"
                    fontSize={11}
                    domain={["dataMin - 50", "dataMax + 50"]}
                  />
                  <Tooltip itemStyle={chartTooltipText} labelStyle={chartTooltipText} 
                    contentStyle={{
                      background: "var(--background)",
                      border: "1px solid var(--border)",
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                    labelFormatter={(v) => `BTC ${fmtUsd(Number(v))}`}
                    formatter={(v: number, name) =>
                      name === "CIPX Index" ? [fmtNum(v, 2), name] : [fmtUsd(v), name]
                    }
                  />
                  <ReferenceLine
                    yAxisId="idx"
                    y={1000}
                    stroke="var(--muted-foreground)"
                    strokeDasharray="4 4"
                    label={{ value: "Base = 1,000", position: "right", fontSize: 10, fill: "var(--muted-foreground)" }}
                  />
                  <Area
                    yAxisId="idx"
                    type="monotone"
                    dataKey="sipIndex"
                    name="CIPX Index"
                    stroke="var(--primary)"
                    fill="color-mix(in srgb, var(--primary) 18%, transparent)"
                    strokeWidth={2}
                  />
                  <Line
                    yAxisId="idx"
                    type="monotone"
                    dataKey="mstr"
                    name="MSTR (modeled)"
                    stroke="hsl(var(--chart-2, 38 92% 50%))"
                    strokeWidth={1.5}
                    dot={false}
                    
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </ComposedChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-background/60">
            <CardContent className="pt-6">
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-border/50 text-left text-[10px] uppercase tracking-wider text-muted-foreground">
                      <th className="py-2 pr-3">BTC</th>
                      <th className="py-2 pr-3 text-right">BTC Δ</th>
                      <th className="py-2 pr-3 text-right">MSTR</th>
                      <th className="py-2 pr-3 text-right">STRK</th>
                      <th className="py-2 pr-3 text-right">STRF</th>
                      <th className="py-2 pr-3 text-right">STRC</th>
                      <th className="py-2 pr-3 text-right">STRD</th>
                      <th className="py-2 pr-3 text-right">CIPX Index</th>
                      <th className="py-2 pr-3 text-right">CIP Δ</th>
                      <th className="py-2 text-right">$CIP Token</th>
                    </tr>
                  </thead>
                  <tbody>
                    {SIP_BTC_SCENARIOS.map((r) => {
                      const sipTone =
                        r.sipPct > 0 ? "text-emerald-500" : r.sipPct < 0 ? "text-red-500" : "text-muted-foreground";
                      const btcTone =
                        r.btcPct > 0 ? "text-emerald-500" : r.btcPct < 0 ? "text-red-500" : "text-muted-foreground";
                      return (
                        <tr key={r.btc} className="border-b border-border/30 last:border-0">
                          <td className="py-1.5 pr-3 font-mono font-semibold">{fmtUsd(r.btc)}</td>
                          <td className={`py-1.5 pr-3 text-right font-mono ${btcTone}`}>{fmtPct(r.btcPct)}</td>
                          <td className="py-1.5 pr-3 text-right font-mono">{r.mstr.toFixed(2)}</td>
                          <td className="py-1.5 pr-3 text-right font-mono">{r.strk.toFixed(2)}</td>
                          <td className="py-1.5 pr-3 text-right font-mono">{r.strf.toFixed(2)}</td>
                          <td className="py-1.5 pr-3 text-right font-mono">{r.strc.toFixed(2)}</td>
                          <td className="py-1.5 pr-3 text-right font-mono">{r.strd.toFixed(2)}</td>
                          <td className="py-1.5 pr-3 text-right font-mono font-semibold">{r.sipIndex.toFixed(2)}</td>
                          <td className={`py-1.5 pr-3 text-right font-mono ${sipTone}`}>{fmtPct(r.sipPct)}</td>
                          <td className="py-1.5 text-right font-mono">${r.sipToken.toFixed(4)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="betas" className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-6">
          {(() => {
            // CIP β vs BTC = equal-dollar average of leg betas + BTC's own β (=1).
            const legs = SIP_BTC_BETAS;
            const sipBeta =
              (1 + legs.MSTR + legs.STRK + legs.STRF + legs.STRC + legs.STRD) / 6;
            const items: Array<{ key: string; value: number }> = [
              { key: "CIP", value: sipBeta },
              ...(Object.keys(legs) as Array<keyof typeof legs>).map((k) => ({
                key: k as string,
                value: legs[k],
              })),
            ];
            // Brand accents — mirror /community CIP Signals cards.
            const BRAND: Record<string, { border: string; glow: string }> = {
              CIP: {
                border: "border-orange-500/60",
                glow: "shadow-[0_0_0_1px_hsl(24_95%_53%/0.35),0_0_24px_-4px_hsl(24_95%_53%/0.45)]",
              },
              MSTR: {
                border: "border-emerald-500/60",
                glow: "shadow-[0_0_0_1px_hsl(160_84%_39%/0.35),0_0_24px_-4px_hsl(160_84%_39%/0.45)]",
              },
              STRK: {
                border: "border-pink-500/60",
                glow: "shadow-[0_0_0_1px_hsl(330_81%_60%/0.35),0_0_24px_-4px_hsl(330_81%_60%/0.45)]",
              },
              STRF: {
                border: "border-emerald-400/60",
                glow: "shadow-[0_0_0_1px_hsl(152_76%_52%/0.35),0_0_24px_-4px_hsl(152_76%_52%/0.45)]",
              },
              STRC: {
                border: "border-sky-500/60",
                glow: "shadow-[0_0_0_1px_hsl(199_89%_48%/0.35),0_0_24px_-4px_hsl(199_89%_48%/0.45)]",
              },
              STRD: {
                border: "border-fuchsia-500/60",
                glow: "shadow-[0_0_0_1px_hsl(292_84%_61%/0.35),0_0_24px_-4px_hsl(292_84%_61%/0.45)]",
              },
            };
            return items.map((it) => {
              const b = BRAND[it.key];
              return (
                <Card
                  key={it.key}
                  className={`bg-background/60 border ${b?.border ?? "border-border/60"} ${b?.glow ?? ""}`}
                >
                  <CardHeader className="pb-1">
                    <CardTitle className="text-sm text-muted-foreground">{it.key}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="font-mono text-3xl font-bold tracking-tight">
                      {it.value.toFixed(4)}
                    </div>
                    <div className="mt-1 text-[10px] uppercase tracking-wider text-muted-foreground">
                      β vs BTC
                    </div>
                  </CardContent>
                </Card>
              );
            });
          })()}
          <Card className="border-border/60 bg-background/60 md:col-span-2 lg:col-span-6">
            <CardContent className="pt-6 text-xs text-muted-foreground">
              Betas are the implied per-leg sensitivity of price (%) to a 1%
              BTC move, derived from the scenario projections. Constant across
              the BTC_Scenarios grid because the underlying preferred-price
              functions are linearized around May 1, 2026 baselines. CIP β is
              the equal-dollar average of the six constituent betas
              (BTC β ≡ 1).
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <p className="mt-4 text-[10px] text-muted-foreground">
        Source: <span className="font-mono">{SIP_REGRESSION_SOURCE.file}</span>{" "}
        · {SIP_REGRESSION_SOURCE.notes}
      </p>
    </section>
  );
}
