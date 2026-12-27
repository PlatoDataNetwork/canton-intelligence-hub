import { useEffect, useMemo, useState } from "react";
import { CartesianGrid, ComposedChart, Legend, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { chartAxis, chartTooltipProps } from "./chartTheme";
import { buildFactorModel, HAC_LAGS, MIN_OBSERVATIONS, type DependentModel, type FactorKey, type Fit, type PriceHistory } from "./factor-model";

const FACTOR: Record<FactorKey, string> = { const: "Daily drift (constant)", btc: "Bitcoin (CBTC)", link: "Chainlink" };
const NAME: Record<DependentModel["key"], string> = { cc: "Canton Coin", basket: "Ecosystem basket" };
const n4 = (v: number) => v.toFixed(4);
const n2 = (v: number) => v.toFixed(2);
const pct0 = (v: number) => `${Math.round(v * 100)}%`;
const coef = (f: Fit, key: FactorKey) => f.terms.find((t) => t.key === key)?.coef ?? NaN;
const move = (v: number) => `${v < 0 ? "fell" : "moved"} ${Math.abs(v).toFixed(2)}%`;
const box = "rounded-lg border border-border p-5";
const th = "py-3 pr-4 font-medium whitespace-nowrap";
const td = "py-3 pr-4 whitespace-nowrap";
const missing = `Not enough data: the model needs at least ${MIN_OBSERVATIONS} days on which every series has a daily return, and factors that move independently.`;

function Summary({ model }: { model: DependentModel }) {
  const f = model.twoFactor;
  if (!f) return <p className="text-sm text-muted-foreground">{NAME[model.key]}: {missing}</p>;
  const explained = Math.max(0, Math.min(1, f.r2));
  return <p className="text-sm text-muted-foreground"><span className="font-semibold text-foreground">{NAME[model.key]}.</span> On days when Bitcoin moved 1% and Chainlink did not, {model.key === "cc" ? "Canton Coin" : "the basket"} {move(coef(f, "btc"))} on average. On days when Chainlink moved 1% and Bitcoin did not, it {move(coef(f, "link"))}. Together the two factors explain about {pct0(explained)} of its daily movement; about {pct0(1 - explained)} is left unexplained.</p>;
}

function FitTable({ fit, caption }: { fit: Fit; caption: string }) {
  return <div className="overflow-x-auto"><table className="w-full min-w-[620px] text-left text-sm tabular-nums"><caption className="sr-only">{caption}</caption><thead className="border-b border-border text-xs text-muted-foreground"><tr><th className={th}>Factor</th><th className={th}>Coefficient</th><th className={th}>Standard error</th><th className={th}>t</th><th className={th}>95% range</th><th className="py-3 font-medium">Evidence</th></tr></thead><tbody>{fit.terms.map((t) => <tr key={t.key} className="border-b border-border/60"><th scope="row" className={`${td} font-medium`}>{FACTOR[t.key]}</th><td className={td}>{n4(t.coef)}</td><td className={td}>{n4(t.se)}</td><td className={td}>{n2(t.t)}</td><td className={td}>{n4(t.lo)} to {n4(t.hi)}</td><td className="py-3">{t.verdict}</td></tr>)}</tbody></table></div>;
}

function Facts({ fit }: { fit: Fit }) {
  return <dl className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">{[["Daily observations", String(fit.n)], ["Returns dated (UTC)", `${fit.from} to ${fit.to}`], ["R²", n4(fit.r2)], ["Adjusted R²", n4(fit.adjR2)]].map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 break-words text-sm font-semibold tabular-nums">{value}</dd></div>)}</dl>;
}

type State = { status: "loading" } | { status: "error" } | { status: "ready"; history: PriceHistory };

export default function CompleteFactorTab() {
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const stop = new AbortController();
    setState({ status: "loading" });
    fetch("/canton/data/canton-index-history.json", { signal: stop.signal })
      .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then((v: unknown) => {
        const prices = (v as { prices?: unknown } | null)?.prices;
        if (!prices || typeof prices !== "object") throw new Error("shape");
        setState({ status: "ready", history: v as PriceHistory });
      })
      .catch(() => { if (!stop.signal.aborted) setState({ status: "error" }); });
    return () => stop.abort();
  }, [attempt]);
  const model = useMemo(() => (state.status === "ready" ? buildFactorModel(state.history) : null), [state]);
  const chart = useMemo(() => {
    const f = model?.cc.twoFactor;
    return f ? f.dates.map((d, i) => ({ d, actual: (f.actual[i] ?? 0) * 100, modelled: (f.fitted[i] ?? 0) * 100 })) : [];
  }, [model]);

  const heading = <><h3 className="text-base font-semibold">Complete Factor — how Canton moves with Bitcoin and Chainlink</h3><p className="mt-2 max-w-3xl text-xs text-muted-foreground">Daily returns of Canton Coin and of an equal-weight ecosystem basket, set against Bitcoin and Chainlink over the same days. Recomputed from the archived price file each time this tab opens.</p></>;

  if (state.status === "loading") return <div className={box} role="status" aria-live="polite">{heading}<p className="mt-4 text-sm text-muted-foreground">Loading archived prices…</p></div>;
  if (state.status === "error") return <div className={box}>{heading}<p className="mt-4 text-sm text-muted-foreground" role="alert">The archived price file could not be loaded, so no model is shown.</p><Button className="mt-4" variant="outline" onClick={() => setAttempt((a) => a + 1)}>Retry</Button></div>;
  if (!model || (!model.cc.twoFactor && !model.basket.twoFactor)) return <div className={box}>{heading}<p className="mt-4 text-sm text-muted-foreground" data-testid="factor-insufficient">{missing}</p></div>;

  const deps = [model.cc, model.basket];
  const vif = model.cc.twoFactor?.vif["btc"] ?? model.basket.twoFactor?.vif["btc"];
  const any = model.cc.twoFactor ?? model.basket.twoFactor;
  return <div className="space-y-6" data-testid="factor-model">
    <div className={box}>{heading}<div className="mt-4 space-y-3">{deps.map((d) => <Summary key={d.key} model={d} />)}</div></div>

    {deps.map((d) => <div key={d.key} className={box}><h4 className="font-semibold">{NAME[d.key]} · two-factor model</h4>{d.key === "basket" && <p className="mt-1 text-xs text-muted-foreground">Equal-weight average of the daily returns of {model.basketIds.length} archived tokens with a complete history across the window.</p>}{d.twoFactor ? <><div className="mt-3"><FitTable fit={d.twoFactor} caption={`${NAME[d.key]} two-factor regression results`} /></div><Facts fit={d.twoFactor} /></> : <p className="mt-3 text-sm text-muted-foreground">{missing}</p>}</div>)}

    <div className={box}><h4 className="font-semibold">Bitcoin-only comparison</h4><p className="mt-1 text-xs text-muted-foreground">The same days with Chainlink left out. Bitcoin's coefficient is larger here because it also picks up the part of the move it shares with Chainlink.</p><div className="mt-3 overflow-x-auto"><table className="w-full min-w-[620px] text-left text-sm tabular-nums"><caption className="sr-only">Bitcoin-only regression compared with the two-factor model</caption><thead className="border-b border-border text-xs text-muted-foreground"><tr><th className={th}>Dependent</th><th className={th}>Bitcoin coefficient</th><th className={th}>Standard error</th><th className={th}>t</th><th className={th}>R² Bitcoin only</th><th className="py-3 font-medium">R² two factors</th></tr></thead><tbody>{deps.map((d) => { const b = d.btcOnly; const t = b?.terms.find((x) => x.key === "btc"); return <tr key={d.key} className="border-b border-border/60"><th scope="row" className={`${td} font-medium`}>{NAME[d.key]}</th>{b && t ? <><td className={td}>{n4(t.coef)}</td><td className={td}>{n4(t.se)}</td><td className={td}>{n2(t.t)}</td><td className={td}>{n4(b.r2)}</td></> : <td className={td} colSpan={4}>Not enough data</td>}<td className="py-3">{d.twoFactor ? n4(d.twoFactor.r2) : "—"}</td></tr>; })}</tbody></table></div></div>

    <div className={box}><h4 className="font-semibold">CIPX Index · implied sensitivity</h4>{model.implied ? <><div className="mt-3 overflow-x-auto"><table className="w-full min-w-[460px] text-left text-sm tabular-nums"><caption className="sr-only">Implied CIPX sensitivity from the 50/50 blend</caption><thead className="border-b border-border text-xs text-muted-foreground"><tr><th className={th}>Row</th><th className={th}>Bitcoin (CBTC)</th><th className="py-3 font-medium">Chainlink</th></tr></thead><tbody><tr className="border-b border-border/60"><th scope="row" className={`${td} font-medium`}>50% Canton Coin + 50% basket</th><td className={td} data-testid="factor-implied-btc">{n4(model.implied.btc)}</td><td className="py-3" data-testid="factor-implied-link">{n4(model.implied.link)}</td></tr></tbody></table></div><p className="mt-3 text-xs text-muted-foreground">Implied for the 50/50 blend, not estimated from index history. Too few of the index's own daily returns overlap the archive to estimate it directly, and the live index holds more tokens than this basket.</p></> : <p className="mt-3 text-sm text-muted-foreground">{missing}</p>}</div>

    {chart.length > 0 && <div className={box}><h4 className="font-semibold">Canton Coin · actual against modelled daily return</h4><div className="mt-4 h-[280px] min-w-0 w-full" role="img" aria-label={`Canton Coin actual daily return against the two-factor model's daily return, in percent, ${model.cc.twoFactor?.from ?? ""} to ${model.cc.twoFactor?.to ?? ""}`}><ResponsiveContainer width="100%" height="100%"><ComposedChart data={chart} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}><CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} /><XAxis dataKey="d" tick={chartAxis} axisLine={false} minTickGap={48} /><YAxis tick={chartAxis} axisLine={false} width={44} tickFormatter={(v: number) => `${v.toFixed(0)}%`} /><Tooltip {...chartTooltipProps} formatter={(v) => `${Number(v).toFixed(2)}%`} /><Legend wrapperStyle={{ fontSize: 11 }} /><ReferenceLine y={0} stroke="var(--border)" /><Line dataKey="actual" name="Actual" stroke="var(--muted-foreground)" strokeWidth={1} dot={false} isAnimationActive={false} /><Line dataKey="modelled" name="Modelled" stroke="var(--primary)" strokeWidth={1.5} dot={false} isAnimationActive={false} /></ComposedChart></ResponsiveContainer></div></div>}

    <div className={box}><h4 className="font-semibold">Notes</h4><ul className="mt-3 list-disc space-y-2 pl-5 text-xs text-muted-foreground">
      <li>Price data ends on {model.archiveEnd ?? "an unknown date"} (00:00 UTC), the last full day in the archive{any ? `; the latest return used is dated ${any.to}` : ""}. Only exact 00:00 UTC prices one calendar day apart are used; gaps are never bridged or filled.</li>
      <li>Bitcoin is measured through CBTC, the wrapped Bitcoin on Canton, so the sample starts when CBTC prices begin.</li>
      <li>The two factors overlap{vif !== undefined ? ` (variance inflation factor ${n2(vif)} for both)` : ""}: Bitcoin and Chainlink often move together, which makes it harder to separate their individual effects.</li>
      <li>Chainlink is itself an index holding, so part of its link to the ecosystem is mechanical.</li>
      <li>The basket holds only the {model.basketIds.length} tokens with full history across the window{model.basketDropped.length ? `; ${model.basketDropped.length} with gaps are left out` : ""}, and stablecoins are excluded. It therefore leaves out tokens that failed or stopped trading.</li>
      <li>Ordinary least squares with an intercept on daily log returns; standard errors are Newey-West ({HAC_LAGS} lags). “Clear” means a p value under 0.05, “Weak” under 0.10.</li>
      <li>This describes past co-movement. It does not show cause, it is not a forecast, and it is not investment advice.</li>
    </ul></div>
  </div>;
}
