import { useMemo, useState } from "react";
import { ClientOnly } from "@tanstack/react-router";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ReferenceLine } from "recharts";
import { ArrowLeft, RotateCcw, Play, Download, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { simulateShort, scenarioMarks, type ShortAssumptions, type ShortPoint } from "@/research/cip-short-math";
import { SHORT_BASKET, SHORT_COVERAGE, SHORT_WEIGHTS, SHORT_QUOTE_CAPTURE, SHORT_QUOTE_SOURCE, SHORT_ALIGNED_DAYS } from "@/research/cip-short-data";

const money = (n: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 }).format(n);
const quotePrice = (n: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 8 }).format(n);
const pct = (n: number) => `${(n * 100).toFixed(2)}%`;
const defaults = { notional: 100000, collateral: 50000, borrowPercent: 10, feeBps: 10, slippageBps: 20, days: 30, returnPct: -20, marginPercent: 25 };
type Form = typeof defaults;
const controls: { key: keyof Form; label: string; min: number; max?: number; step?: number }[] = [
  { key: "notional", label: "Initial short notional · USD", min: 1 },
  { key: "collateral", label: "User-funded collateral · USD", min: 0 },
  { key: "days", label: "Holding period · days", min: 1, max: 3650, step: 1 },
  { key: "returnPct", label: "Uniform constituent price shock · %", min: -99.99, step: .01 },
  { key: "borrowPercent", label: "Assumed annual borrow fee · %", min: 0, step: .1 },
  { key: "feeBps", label: "Trading fee · bps per side", min: 0, max: 9999, step: .1 },
  { key: "slippageBps", label: "Adverse slippage · bps per side", min: 0, max: 9999, step: .1 },
  { key: "marginPercent", label: "Hypothetical E/L threshold · %", min: 0, step: .1 },
];

function Plot({ points, equity = false }: { points: ShortPoint[]; equity?: boolean }) {
  return <div className="short-plot" role="img" aria-label={equity ? "Scenario collateral equity chart" : "Scenario gross and net profit and loss chart"}>
    <ClientOnly fallback={<p>Loading scenario chart…</p>}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={points} margin={{ top: 16, right: 12, left: 0, bottom: 8 }}>
          <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="day" tick={{ fill: "var(--ink3)", fontSize: 11 }} tickFormatter={d => `D${d}`} minTickGap={28} />
          <YAxis width={64} tick={{ fill: "var(--ink3)", fontSize: 11 }} tickFormatter={n => `${n < 0 ? "−" : ""}$${Math.abs(n / 1000).toFixed(0)}k`} />
          <Tooltip wrapperClassName="short-tooltip" formatter={(v: number) => money(v)} labelFormatter={d => `Scenario day ${d}`} />
          <Legend />
          <ReferenceLine y={0} stroke="var(--ink3)" />
          <Line type="linear" dataKey={equity ? "openEquity" : "grossPnl"} name={equity ? "Open equity (E)" : "Gross P&L"} stroke="var(--good)" strokeWidth={2} dot={false} isAnimationActive={false} />
          <Line type="linear" dataKey={equity ? "coverEquity" : "netPnl"} name={equity ? "Equity after cover" : "Net P&L after cover"} stroke="var(--blue2)" strokeWidth={2} dot={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </ClientOnly>
  </div>;
}

export function ShortSimulator() {
  const [form, setForm] = useState<Form>(defaults);
  const [active, setActive] = useState<Form>(defaults);
  const [error, setError] = useState("");
  const result = useMemo(() => {
    const a: ShortAssumptions = { notional: active.notional, collateral: active.collateral,
      borrowApr: active.borrowPercent / 100, feeBps: active.feeBps,
      slippageBps: active.slippageBps, maintenanceRatio: active.marginPercent / 100 };
    return simulateShort(SHORT_BASKET, scenarioMarks(SHORT_BASKET, active.days, active.returnPct), a);
  }, [active]);
  const end = result.points.at(-1);
  if (!end) return <main><h1>Whole-basket short simulator</h1><p>Complete basket marks unavailable.</p></main>;
  const run = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      simulateShort(SHORT_BASKET, scenarioMarks(SHORT_BASKET, form.days, form.returnPct), {
        notional: form.notional, collateral: form.collateral, borrowApr: form.borrowPercent / 100,
        feeBps: form.feeBps, slippageBps: form.slippageBps, maintenanceRatio: form.marginPercent / 100 });
      setActive({ ...form }); setError("");
    } catch (err) { setError(err instanceof Error ? err.message : "Invalid simulation assumptions."); }
  };
  const exportCsv = () => {
    const headers = ["scenario_day", "liability_usd", "gross_pnl_usd", "borrow_fees_usd", "collateral_cash_usd", "open_equity_usd", "net_pnl_after_cover_usd", "equity_after_cover_usd", "exit_slippage_usd", "exit_fee_usd", "equity_liability_ratio", "hypothetical_threshold_breach"];
    const rows = result.points.map(p => [p.day, p.liability, p.grossPnl, p.borrowFees, p.collateralCash, p.openEquity, p.netPnl, p.coverEquity, p.exitSlippage, p.exitFee, p.equityRatio, p.breach]);
    const assumptions = `# SCENARIO ONLY; fixed units; quotes captured ${SHORT_QUOTE_CAPTURE}; notional=${active.notional}; funded collateral=${active.collateral}; borrow APR=${active.borrowPercent}%; fee=${active.feeBps}bps; slippage=${active.slippageBps}bps; shock=${active.returnPct}%; days=${active.days}; hypothetical E/L threshold=${active.marginPercent}%; borrow ACT/365 previous liability; no automatic liquidation\n`;
    const url = URL.createObjectURL(new Blob([assumptions + [headers, ...rows].map(r => r.join(",")).join("\n")], { type: "text/csv" }));
    const link = document.createElement("a"); link.href = url; link.download = "cip-fixed-short-scenario.csv"; link.click(); URL.revokeObjectURL(url);
  };
  const ledger = [
    ["User-funded collateral", active.collateral, "External cash supplied once at entry"],
    ["Restricted short-sale proceeds", result.restrictedProceeds, "Entry notional minus adverse entry slippage; not profit"],
    ["Entry trading fee", -result.entryFee, "Fee charged on actual simulated sale proceeds"],
    ["Cumulative borrow fees", -end.borrowFees, "ACT/365 × previous marked liability over each day"],
    ["Collateral-account cash (C)", end.collateralCash, "Funded cash + restricted proceeds − entry fee − borrow fees"],
    ["Marked short liability (L)", -end.liability, "Cost of borrowed units at scenario mark, before exit costs"],
    ["Open equity (E = C − L)", end.openEquity, "Before hypothetical cover costs"],
    ["Exit adverse slippage", -end.exitSlippage, "Marked liability × slippage rate"],
    ["Exit trading fee", -end.exitFee, "Fee on liability plus exit slippage"],
    ["Equity after hypothetical cover", end.coverEquity, "No remaining short liability; no equity floor"],
    ["Net P&L after cover", end.netPnl, "Equity after cover minus original funded collateral"],
  ] as const;

  return <main className="short-sim">
    <nav className="short-links" aria-label="CIP views"><Button asChild variant="ghost"><a href="/app/index"><ArrowLeft />CIP Index</a></Button><span>Fixed entry basket · scenario only</span><Button className="short-button" variant="outline" onClick={exportCsv}><Download />Export scenario</Button></nav>
    <header><div className="eyebrow">Canton Index Protocol / Position laboratory</div><h1>Whole-basket short simulator</h1><p className="lede">Short the observed entry basket: 50% Canton Coin, 50% equally split across eligible ecosystem assets. Units remain fixed until hypothetical cover.</p></header>
    <div className="short-warning"><ShieldAlert aria-hidden="true" /><p><strong>Hypothetical scenario — not a backtest or live trading.</strong> Shorts can lose more than initial collateral, with no upper bound on price-driven losses. No lending availability, executable access or actual borrow rates are verified.</p></div>
    <form onSubmit={run} className="short-controls">
      {controls.map(c => <label key={c.key} htmlFor={`short-${c.key}`}>{c.label}<Input id={`short-${c.key}`} type="number" required min={c.min} max={c.max} step={c.step ?? "any"} value={Number.isNaN(form[c.key]) ? "" : form[c.key]} onChange={e => setForm(f => ({ ...f, [c.key]: e.target.valueAsNumber }))} /></label>)}
      <div className="short-actions"><Button type="submit" className="short-button primary"><Play />Run scenario</Button><Button type="button" variant="outline" className="short-button" onClick={() => { setForm(defaults); setActive(defaults); setError(""); }}><RotateCcw />Reset</Button></div>
      {error && <p role="alert">{error}</p>}
    </form>
    <p className="short-note">Results: {active.days}-day linear scenario; each asset ends {active.returnPct > 0 ? "+" : ""}{active.returnPct}% from its observed entry quote. Intermediate marks are explicitly invented scenario steps, not interpolated market history. 1 bp = 0.01%.</p>
    <div className="short-metrics" aria-live="polite">
      {[["Gross P&L", money(end.grossPnl)], ["Net P&L after cover", money(end.netPnl)], ["Equity after cover", money(end.coverEquity)], ["Total modelled costs", money(result.entrySlippage + result.entryFee + end.borrowFees + end.exitSlippage + end.exitFee)]].map(([label, value]) => <div key={label}><span>{label}</span><strong>{value}</strong></div>)}
    </div>
    <section className="short-section"><h2>Scenario profit & loss</h2><p>Gross = initial marked notional − current liability. Net includes entry costs, accrued borrowing and one hypothetical cover at each plotted day; cover costs are not charged repeatedly.</p><Plot points={result.points} /></section>
    <section className="short-section"><h2>Scenario collateral equity</h2><p>Restricted proceeds offset borrowed-asset liabilities. Starting equity is funded collateral less entry costs, never collateral plus sale proceeds.</p><Plot points={result.points} equity /></section>
    <section className="short-section"><h2>Hypothetical threshold monitor</h2><p>Threshold condition: E / L ≤ {active.marginPercent}%, where E is open collateral-account equity before exit costs and L is current positive marked short liability (not original notional). No real broker margin policy is implied.</p>
      <div className="short-warning"><p><strong>{result.firstBreach ? `First modelled breach: scenario day ${result.firstBreach.day}` : "No threshold breach on the sampled scenario marks"}</strong> · Exit-day E/L: {pct(end.equityRatio)}. {result.firstBreach ? `At first breach: E = ${money(result.firstBreach.openEquity)}, L = ${money(result.firstBreach.liability)}.` : ""} The simulation continues without closing, adding funds or guaranteeing liquidation. Only deterministic daily scenario marks are tested; intraday paths are unknown.</p></div>
    </section>
    <section className="short-section"><h2>Constituent short exposures</h2><p>{result.positions.length} eligible assets · weights locked at entry, not rebalanced daily. Quote snapshot captured {SHORT_QUOTE_CAPTURE.replace("T", " ").slice(0,19)} UTC · {SHORT_QUOTE_SOURCE}. This saved observation is not a streaming or executable quote.</p>
      <div className="short-table" tabIndex={0} role="region" aria-label="Constituent short exposures"><table><thead><tr>{["Constituent", "Entry weight", "Entry quote", "Short units", "Entry exposure", "Exit liability", "Gross P&L"].map(t => <th key={t}>{t}</th>)}</tr></thead><tbody>
        {result.positions.map(p => <tr key={p.id}><td><strong>{p.symbol}</strong><small>{p.name}</small></td><td>{pct(p.weight)}</td><td>{quotePrice(p.price)}</td><td>{p.units.toLocaleString("en-US", { maximumFractionDigits: 4 })}</td><td>{money(p.entryExposure)}</td><td>{money(p.entryExposure * (1 + active.returnPct / 100))}</td><td>{money(-p.entryExposure * active.returnPct / 100)}</td></tr>)}
        <tr><td>Total whole basket</td><td>100.00%</td><td>—</td><td>Fixed</td><td>{money(active.notional)}</td><td>{money(end.liability)}</td><td>{money(end.grossPnl)}</td></tr>
      </tbody></table></div>
    </section>
    <section className="short-section"><h2>Cost & collateral reconciliation · scenario day {active.days}</h2><p>Entry slippage {money(result.entrySlippage)} is already deducted from restricted proceeds. There are no interest earnings, distributions, collateral top-ups or cash withdrawals in this model.</p><div className="short-table" tabIndex={0} role="region" aria-label="Cost and collateral ledger"><table><thead><tr><th>Ledger item</th><th>USD</th><th>Definition</th></tr></thead><tbody>{ledger.map(([label, value, note]) => <tr key={label}><td>{label}</td><td>{money(value)}</td><td>{note}</td></tr>)}</tbody></table></div></section>
    <section className="short-section"><h2>Data coverage & basket eligibility</h2><p><strong>{SHORT_ALIGNED_DAYS} aligned historical days for the entire current eligible basket.</strong> Historical mode is unavailable: missing histories are not replaced by proxies, fabricated prices or interpolation. The separate backtesting draft is not present on this branch. Saved constituent histories are coverage evidence only; they are not used in these charts.</p>
      <div className="short-table" tabIndex={0} role="region" aria-label="Data coverage and eligibility"><table><thead><tr><th>Asset</th><th>Current eligibility / weight</th><th>Provider quote · UTC</th><th>History rows</th><th>Dated coverage</th></tr></thead><tbody>{SHORT_COVERAGE.map(c => <tr key={c.id}><td>{c.symbol}</td><td>{c.excluded ?? pct(SHORT_WEIGHTS[c.id] ?? 0)}</td><td>{c.quoteAt?.replace("T", " ").slice(0,19) ?? "Unavailable"}</td><td>{c.historyCount}</td><td>{c.firstDay ? `${c.firstDay} – ${c.lastDay}` : "No constituent history"}</td></tr>)}</tbody></table></div>
      <p>Shared eligibility screens: stablecoins excluded; positive reliable public price; ≥ $100,000 24h volume; ≥ $1,000,000 market cap for non-native candidates. Eligibility and quotes are those observed at the saved capture, not independently verified borrowing eligibility. Reopening the simulator does not refresh this snapshot.</p>
    </section>
    <section className="short-section short-assumptions"><h2>Accounting & model limitations</h2><dl>
      <dt>Fixed short, not an inverse basket</dt><dd>qᵢ = initial notional × entry weightᵢ / entry priceᵢ. Liability = Σ qᵢ × markᵢ. No daily target trades or daily-reset inverse-token behavior; price changes cause weight drift. No short position is actually opened.</dd>
      <dt>Self-financing accounting</dt><dd>Cash = funded collateral + restricted actual sale proceeds − entry fees − accrued borrow fees. Open equity = cash − liability. Net P&L = cash − liability − exit slippage − exit fee − funded collateral. Borrowing is assumed continuously available with fractional units; no additional capital is introduced.</dd>
      <dt>Borrow assumption, not a lending quote</dt><dd>A single user-assumed annual rate applies to all assets on ACT/365, charged against the previous day’s marked liability. No rates, locates, recalls, collateral eligibility, funding availability or broker liquidation mechanics are verified. Rebates, collateral interest, distributions, taxes and market impact beyond the entered adverse slippage are omitted.</dd>
      <dt>History limitations</dt><dd>Current membership applied retrospectively would be a hypothetical current-basket simulation with survivorship bias, not historical CIP performance. Complete aligned observations are required; gaps cannot be invented or filled. No historical simulation is enabled here.</dd>
      <dt>CIPX is separate</dt><dd>100,000,000 tokens is the fixed design supply, not verified issuance. $0.01 is a hypothetical design assumption, not a market price or guaranteed redemption value. $1,000,000 is a hypothetical modelled value, not funds raised, market capitalization or verified reserves. None sets this simulation’s short notional or collateral. No inverse token is issued or represented as tradable.</dd>
    </dl></section>
  </main>;
}