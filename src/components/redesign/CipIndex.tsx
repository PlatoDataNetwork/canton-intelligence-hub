/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useMemo, useState } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Chip, Kpi, Panel, Seg, Source } from "./kit";
import { Notice, PageHead, tip, useMounted } from "./Analytics";
import { DEFAULT_SELECTED, RANGES, assetColor, chartRows, cipApi, cipEngines, cipSummary, money, pctText } from "./cip-model";
import "./redesign.css";

type State = { s: "loading" } | { s: "error"; e: string } | { s: "ok"; d: any; prices: any; eng: { CipChart: any; CipNav: any } };
const Pct = ({ v }: { v: number | null | undefined }) => <span className={v == null || !isFinite(v) ? "" : v >= 0 ? "rd-up" : "rd-down"}>{pctText(v)}</span>;
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);

let history: any = null;
function loadAll() {
  return Promise.all([
    fetch(cipApi()).then(async (r) => { const j = await r.json(); if (!r.ok) throw Error(j.error || "Unavailable"); return j; }),
    history ? Promise.resolve(history) : fetch("/canton/data/canton-index-history.json").then((r) => { if (!r.ok) throw Error("History unavailable"); return r.json(); }).then((h) => (history = h)).catch(() => ({ prices: {} })),
    cipEngines(),
  ]);
}

/** Canton Index Protocol: presentation over the unchanged protocol response, NAV model and comparison engine. */
export function CipIndexPage() {
  const [st, setSt] = useState<State>({ s: "loading" });
  useEffect(() => { let alive = true; loadAll().then(([d, prices, eng]) => alive && setSt({ s: "ok", d, prices, eng })).catch((e) => alive && setSt({ s: "error", e: e.message })); return () => { alive = false; }; }, []);
  return <main className="rd rd-ax rd-ix">
    <PageHead eyebrow="Intelligence · Index protocol" title="Canton Index Protocol" lede="50% Canton Coin. 50% Canton-connected projects. One basket, balanced daily."
      fresh={st.s === "ok" ? <><Source>CoinGecko public USD quotes · updated {String(st.d.generated).replace("T", " ").slice(0, 16)} UTC</Source><span className="rd-src"><i className={st.d.liveError ? "is-warn" : ""} />{st.d.liveError ? "Live quotes unavailable · last archived observations" : "Live quotes marked"}</span></> : <span className="rd-src"><i className={st.s === "error" ? "is-bad" : "is-warn"} />{st.s === "error" ? "Observations unavailable" : "Loading public market observations"}</span>}>
      <Chip tone="quiet">Reference basket · research only</Chip>
    </PageHead>
    {st.s === "loading" ? <div className="rd-skel-block" style={{ height: 420 }} aria-label="Loading public market observations" /> : st.s === "error" ? <Offline e={st.e} /> : <Dashboard d={st.d} prices={st.prices} eng={st.eng} />}
  </main>;
}

function Offline({ e }: { e: string }) {
  return <>
    <section className="rd-ix-top"><Kpi size="lg" accent label="CIP index level" value="—" note="Observations unavailable" /><div className="rd-ix-side">{([["Canton Coin target", "50.00%"], ["Ecosystem basket", "Awaiting quotes"], ["Since inception", "—"], ["CIP token · modeled NAV", "—"]] as [string, string][]).map(([l, x]) => <Kpi key={l} size="sm" label={l} value={x} />)}</div></section>
    <Panel title="Market comparison" foot={<Source>CoinGecko public USD quotes. No unavailable observations are estimated.</Source>}><p className="rd-empty">Market observations unavailable — {e}</p></Panel>
    <Notice title="Reference basket · CIP token not issued.">No custody, verified reserves, circulating supply, minting, or redemption is connected. Index points are not a CIP token market price.</Notice>
    <Panel title="Constituents"><p className="rd-empty">Allocations and current prices require the existing market response.</p></Panel>
    <Panel title="CIP basket per 100,000,000 tokens" sub="Fixed modeled float: 100,000,000 CIP. Initial basket capital is an assumption, not verified reserves. No CIP tokens have been issued."><p className="rd-empty">Complete constituent prices are required. No modeled financial values are substituted.</p></Panel>
    <Panel title="Daily reference basket"><p className="rd-sub">Canton Coin resets to 50%; eligible ecosystem assets share the remaining 50%. Daily reset: 00:00 UTC. Constituent comparison histories are independently normalized to 100, not reconstructed CIP performance.</p></Panel>
  </>;
}

function Dashboard({ d, prices, eng }: { d: any; prices: any; eng: { CipChart: any; CipNav: any } }) {
  const S = useMemo(() => cipSummary(d), [d]);
  const [capital, setCapital] = useState<number>(1_000_000), [liab, setLiab] = useState<number>(0);
  const [range, setRange] = useState("90"), [mode, setMode] = useState<"day" | "base">("day"), [view, setView] = useState<"cards" | "table">("cards");
  const [selected, setSelected] = useState(() => new Set(DEFAULT_SELECTED)), [hidden, setHidden] = useState(() => new Set<string>()), [filter, setFilter] = useState("all"), [pq, setPq] = useState("");
  const model = useMemo(() => eng.CipNav.model(d.constituents, S.base, capital, liab), [eng, d, S.base, capital, liab]);
  const series: any[] = useMemo(() => eng.CipChart.buildSeries({ ...d, tokenModel: { base: S.base, initialCapital: capital, liabilities: liab } }, prices, +range), [eng, d, prices, range, S.base, capital, liab]);
  const plotted = series.filter((r) => selected.has(r.id) && !hidden.has(r.id) && r.points.length >= 2);
  const active = series.filter((r) => selected.has(r.id));
  const pick = series.filter((r) => filter === "all" || r.id === "cip-token" || r.id === "cip" || (filter === "native" ? d.constituents.find((c: any) => c.id === r.id)?.native : r.id !== "cip" && !d.constituents.find((c: any) => c.id === r.id)?.native));
  const rows = useMemo(() => chartRows(plotted), [plotted]);
  const ccValue = model?.rows.find((c: any) => c.id === "canton-network")?.value;
  const toggle = (id: string, on: boolean) => { const s = new Set(selected); on ? s.add(id) : s.delete(id); setSelected(s); const h = new Set(hidden); h.delete(id); setHidden(h); };
  const addChart = (id: string) => { toggle(id, true); document.getElementById("ix-compare")?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" }); };
  const hasHist = (id: string) => prices.prices?.[id]?.length > 1;
  const ccT = S.included.find((c: any) => c.id === "canton-network")?.target ?? 0;

  return <>
    <section className="rd-ix-top" aria-label="Index summary">
      <div className="rd-ix-hero rd-kpi is-accent">
        <span className="rd-kpi-l">CIP index level</span>
        <b className="rd-ix-level">{S.level}</b>
        <div className="rd-ix-heroline"><Pct v={S.totalReturn} /><span>since inception · base 1,000 on {d.series[0]?.d ?? "first observation"}</span></div>
        <div className="rd-ix-alloc" role="img" aria-label={`Allocation: Canton Coin ${(ccT * 100).toFixed(2)}%, ecosystem ${((1 - ccT) * 100).toFixed(2)}% across ${S.others} assets`}>
          <i style={{ width: `${ccT * 100}%` }} /><span style={{ width: `${(1 - ccT) * 100}%` }}>{S.included.filter((c: any) => c.id !== "canton-network").map((c: any) => <em key={c.id} style={{ flex: c.target, background: assetColor(d, c.id) }} title={`${c.symbol} ${(c.target * 100).toFixed(3)}%`} />)}</span>
        </div>
        <div className="rd-ix-legend2"><span><i className="cc" />Canton Coin {(ccT * 100).toFixed(2)}%</span><span><i />Ecosystem {((1 - ccT) * 100).toFixed(2)}% · {S.others} assets</span></div>
      </div>
      <div className="rd-ix-side">
        <Kpi size="sm" label="Canton Coin target" value="50.00%" note="Reset daily at 00:00 UTC" />
        <Kpi size="sm" label="Ecosystem basket" value={S.ecosystem} note={`${S.perAsset}% each`} />
        <Kpi size="sm" label="Since inception" value={<Pct v={S.totalReturn} />} note={`${d.series.length} daily observation${d.series.length === 1 ? "" : "s"}`} />
        <Kpi size="sm" label="CIP token · modeled NAV" value={model ? "$" + model.nav.toFixed(6) : "—"} note={model ? <><Pct v={model.gainPercent} /> since inception · {model.gain >= 0 ? "+" : "−"}${Math.abs(model.gain).toFixed(6)}</> : "Model unavailable"} />
      </div>
    </section>
    <Notice title="Reference basket · CIP token not issued.">No custody, verified reserves, circulating supply, minting, or redemption is connected. Index points are not a CIP token market price.{d.provisional && " Initial live preview: awaiting the first scheduled daily observation."}{d.liveError && " Live quotes unavailable; showing the last archived observations."}</Notice>

    <Panel id="ix-compare" title="Market comparison" sub="Each line is independently rebased to 100 at the start of the window."
      tools={<><Seg label="Timeframe" value={range} onChange={setRange} options={RANGES} />
        <details className="rd-ix-picker"><summary>Compare ({active.length})</summary><div className="rd-ix-menu">
          <input className="rd-search" type="search" placeholder="Search constituents" aria-label="Search comparison constituents" value={pq} onChange={(e) => setPq(e.target.value)} />
          <label className="rd-ix-filter">Filter <select aria-label="Comparison filter" value={filter} onChange={(e) => setFilter(e.target.value)}><option value="all">All constituents</option><option value="native">Canton-native</option><option value="ecosystem">Ecosystem projects</option></select></label>
          <div className="rd-ix-list">{pick.filter((r) => (r.symbol + " " + r.name).toLowerCase().includes(pq.toLowerCase())).map((r) => <label key={r.id}><input type="checkbox" checked={selected.has(r.id)} disabled={r.points.length < 2} onChange={(e) => toggle(r.id, e.target.checked)} /><i className="rd-sw" style={{ background: r.color }} />{r.symbol}<small>{r.points.length < 2 ? "History pending" : r.name}</small></label>)}</div>
          <div className="rd-ix-acts"><button type="button" className="rd-btn" onClick={() => { const s = new Set(selected); pick.filter((r) => r.points.length >= 2).forEach((r) => s.add(r.id)); setSelected(s); setHidden(new Set()); }}>Select available</button><button type="button" className="rd-btn" onClick={() => { setSelected(new Set(DEFAULT_SELECTED)); setHidden(new Set()); setFilter("all"); }}>↺ Reset</button></div>
        </div></details></>}
      foot={<><Source>{d.series.length < 2 ? "CIP & token NAV history: one daily observation. " : ""}Comparison base 100 · asset histories are not CIP backfill</Source><span>Daily reset 00:00 UTC · last observation {d.lastRebalance || "pending"}{d.skipped.length ? ` · missing-quote days skipped: ${d.skipped.length}` : ""}</span></>}>
      <div className="rd-ix-legend" role="group" aria-label="Series visibility">{active.map((r) => <button key={r.id} type="button" aria-pressed={!hidden.has(r.id)} disabled={r.points.length < 2} title={r.points.length < 2 ? "History pending" : `Show or hide ${r.name}`} onClick={() => { const h = new Set(hidden); h.has(r.id) ? h.delete(r.id) : h.add(r.id); setHidden(h); }}><i className="rd-sw" style={{ background: r.color }} />{r.symbol}{r.points.length < 2 ? " · pending" : ""}</button>)}</div>
      <CompareChart rows={rows} plotted={plotted} />
      <div className="rd-ix-stats">{([["Observed high", S.peak == null ? "—" : S.peak.toFixed(2)], ["Max drawdown", <Pct key="dd" v={S.drawdown} />], ["Daily observations", String(d.series.length)], ["Next rebalance · UTC", S.next]] as [string, React.ReactNode][]).map(([l, x]) => <div key={l}><small>{l}</small><b>{x}</b></div>)}</div>
    </Panel>

    <Panel title="Constituents" sub={`${S.included.length} in the latest daily basket · ${S.excluded.length} on the watchlist or screened out.`}
      tools={<><Seg label="Performance window" value={mode} onChange={setMode} options={[["day", "Trailing 24h"], ["base", "Since inception"]]} /><Seg label="Constituent view" value={view} onChange={setView} options={[["cards", "Cards"], ["table", "Table"]]} /></>}>
      {view === "cards" ? <div className="rd-ix-cards">{S.included.map((c: any) => <Asset key={c.id} c={c} d={d} mode={mode} onCompare={hasHist(c.id) ? () => addChart(c.id) : null} />)}</div>
        : <ConstTable list={S.included} d={d} mode={mode} />}
    </Panel>
    <Panel title="Candidate watchlist & screened assets" sub="Not in the latest daily basket, with the screening reason.">
      <ConstTable list={S.excluded} d={d} mode={mode} screened />
    </Panel>

    <div className="rd-grid-2">
      <Panel title="What is moving the basket now?" sub="Modeled units × live price minus the allocation at the last observation. Contributions sum to the intraday change in index points; these are not lifetime asset returns." foot={<Source>Weighted contribution · since latest reset</Source>}>
        {S.flows.length ? <ul className="rd-ix-flow">{S.flows.slice().sort((a: any, b: any) => b.points - a.points).map((c: any) => <li key={c.id}><span>{c.symbol}</span><div className="rd-ix-track"><i className={c.points < 0 ? "neg" : ""} style={{ width: `${Math.abs(c.points) / S.flowMax * 50}%` }} /></div><b className={c.points < 0 ? "rd-down" : "rd-up"}>{c.points >= 0 ? "+" : ""}{c.points.toFixed(3)} pts</b></li>)}</ul> : <p className="rd-empty">Contributions need current prices.</p>}
      </Panel>
      <Panel className="rd-tablepanel" title="Observed CIP index prints" sub="Daily data">
        <div className="rd-table-wrap rd-table-tall"><table className="rd-table"><thead><tr><th scope="col">Date · UTC</th><th scope="col" className="n">CIP level</th><th scope="col" className="n">Change from prior observation</th></tr></thead><tbody>{S.prints.map((r: any) => <tr key={r.d}><td className="mono">{r.d}</td><td className="n">{r.v}</td><td className="n">{r.ch == null ? "Inception" : <Pct v={r.ch} />}</td></tr>)}</tbody></table></div>
      </Panel>
    </div>

    <Panel title="CIP basket per 100,000,000 tokens" sub="Token NAV · composition model. Holdings scale from the daily-rebalanced index basket and are valued at current constituent prices. Initial basket capital is an assumption, not verified reserves. No CIP tokens have been issued.">
      <div className="rd-ix-model">
        <fieldset className="rd-ix-inputs"><legend>Model inputs</legend>
          <label>Initial modeled basket capital (USD)<input id="ixReserve" type="number" min={0} step={1000} defaultValue={capital} onInput={(e) => { const t = e.currentTarget.value; setCapital(t === "" ? NaN : +t); }} /></label>
          <label>Modeled liabilities (USD)<input id="ixLiabilities" type="number" min={0} step={1000} defaultValue={liab} onInput={(e) => { const t = e.currentTarget.value; setLiab(t === "" ? NaN : +t); }} /></label>
          <label>Fixed modeled token float<input id="ixSupply" type="number" value={100000000} readOnly /></label>
          <p className="rd-sub">50% Canton Coin and 50% eligible ecosystem tokens at each daily reset; live values drift with prices. A token float alone cannot determine NAV without a basket capital assumption.</p>
        </fieldset>
        <div className="rd-ix-results">
          <div className="rd-ix-res">
            <Kpi accent label="Modeled NAV per CIP" value={<span id="ixNav">{model ? "$" + model.nav.toFixed(8) : "—"}</span>} note={model ? <><Pct v={model.gainPercent} /> vs initial ${model.initialNav.toFixed(8)}</> : "Complete prices and valid capital assumptions required"} />
            <Kpi label="Marked basket value" value={<span id="ixGross">{money(model?.gross)}</span>} />
            <Kpi label="Net modeled assets" value={<span id="ixNet">{money(model?.net)}</span>} />
            <Kpi label="Verified token NAV" value="Not available" note="No custody connected" />
          </div>
          {model && <div className="rd-ix-split" role="img" aria-label={`Modeled Canton Coin value ${money(ccValue)}, ecosystem value ${money(ccValue != null ? model.gross - ccValue : null)}`}><div><i className="cc" style={{ width: `${(ccValue ?? 0) / (model.gross || 1) * 100}%` }} /><i style={{ width: `${(1 - (ccValue ?? 0) / (model.gross || 1)) * 100}%` }} /></div><p className="rd-sub">Modeled CC value: <b>{money(ccValue)}</b> · Ecosystem value: <b>{money(model && ccValue != null ? model.gross - ccValue : null)}</b></p></div>}
        </div>
      </div>
      <div className="rd-table-wrap"><table className="rd-table"><thead><tr><th scope="col">Constituent</th><th scope="col" className="n">Target</th><th scope="col" className="n">Modeled units</th><th scope="col" className="n">Current value</th><th scope="col" className="n">Units per CIP</th></tr></thead>
        <tbody>{model ? model.rows.map((c: any) => <tr key={c.id}><td><i className="rd-sw" style={{ background: assetColor(d, c.id) }} /> {c.symbol}</td><td className="n">{(c.target * 100).toFixed(3)}%</td><td className="n">{c.units.toLocaleString("en-US", { maximumFractionDigits: 6 })}</td><td className="n">{money(c.value)}</td><td className="n">{c.unitsPerToken.toPrecision(6)}</td></tr>) : <tr><td colSpan={5} className="rd-empty">Complete prices and valid capital assumptions required</td></tr>}</tbody></table></div>
      <pre className="rd-ix-code">{"Modeled units_i = index units_i × initial basket capital / inception index level\nModeled basket value = Σ(modeled units_i × current USD price_i)\nModeled NAV per CIP = (modeled basket value − liabilities) / 100,000,000"}</pre>
    </Panel>

    <div className="rd-grid-2">
      <Panel title="How the index is priced" sub={`CIP uses a daily, self-financing weighted basket. Canton Coin resets to 50%; each of the other ${S.others} eligible assets resets to ${S.perAsset}%.`}>
        <ol className="rd-ix-steps">
          <li><b>Observe and screen.</b> Capture USD prices once daily. Require $100,000 daily volume and $1 million market cap for non-native assets; exclude stablecoins.</li>
          <li><b>Value the existing holdings.</b> Multiply yesterday’s units by today’s prices. This captures the day’s gain or loss before changing the basket.</li>
          <li><b>Reset the dollar allocations.</b> Allocate 50% to CC and divide 50% equally among the eligible ecosystem tokens. Sell or buy modeled units without injecting extra capital.</li>
          <li><b>Publish and mark live.</b> Start at 1,000 points on the first observation. Intraday weights drift; the next daily reset restores targets.</li>
        </ol>
      </Panel>
      <Panel title="Pricing formula">
        <pre className="rd-ix-code">{"w_CC = 0.5; w_i = 0.5 / N\nI_d = I_(d−1) × [0.5 × (P_CC,d / P_CC,d−1)\n + (0.5 / N) × Σ(P_i,d / P_i,d−1)]"}</pre>
        <p className="rd-sub">For an unchanged eligible set: N is the number of non-CC constituents. Returns compound across daily periods—not from one permanently fixed inception price.</p>
        <pre className="rd-ix-code">{"V_d = Σ(q_i,previous × P_i,d)\nq_i,new = V_d × w_i,new / P_i,d\nΣ(q_i,new × P_i,d) = V_d"}</pre>
        <p className="rd-sub">If membership changes, value the old basket first, then buy the new basket at that same observation. A missing held-asset price pauses the reset rather than pricing it at zero.</p>
        <div className="rd-ix-weights">{S.included.map((c: any) => <span key={c.id}>{c.symbol}<b>{(c.target * 100).toFixed(3)}%</b></span>)}</div>
        <p className="rd-sub"><b>Example:</b> CC rises 10%, every other asset is flat → CIP rises 5%. At 1,000 points the new level is 1,050. A rebalance alone does not create profit.</p>
      </Panel>
    </div>
    <p className="rd-sub rd-ix-foot">Source: CoinGecko public USD quotes. No invented sentiment scores. No historical CIP backfill using today’s membership. Daily captures are provider observations near midnight, not exchange-certified closing prices. Fees, slippage, taxes, yield, custody costs and actual trades are not modeled. Research only, not investment advice. Updated {d.generated}.</p>
  </>;
}

function CompareChart({ rows, plotted }: { rows: any[]; plotted: any[] }) {
  const ok = useMounted();
  if (!plotted.length) return <p className="rd-empty rd-ix-empty">No selected series with enough history.</p>;
  return <div className="rd-chart" style={{ height: 380 }} role="img" aria-label={`Comparison chart, base 100: ${plotted.map((r) => r.symbol).join(", ")}, ${iso(rows[0].t)} to ${iso(rows[rows.length - 1].t)}`}>
    {ok && <ResponsiveContainer width="100%" height="100%"><LineChart data={rows} margin={{ top: 10, right: 8, left: -6, bottom: 0 }}>
      <CartesianGrid stroke="var(--border)" strokeDasharray="2 4" vertical={false} />
      <XAxis dataKey="t" type="number" scale="time" domain={["dataMin", "dataMax"]} tickFormatter={(t) => iso(t).slice(5)} tick={{ fill: "var(--muted-foreground)", fontSize: 10 }} tickLine={false} axisLine={{ stroke: "var(--border)" }} minTickGap={28} />
      <YAxis domain={[(lo: number) => Math.floor(lo - 2), (hi: number) => Math.ceil(hi + 2)]} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} tickLine={false} axisLine={false} width={44} />
      <Tooltip contentStyle={tip} labelFormatter={(t) => iso(Number(t))} formatter={(v: number, _n, item: any) => { const r = plotted.find((x) => x.id === item.dataKey), p = item.payload[item.dataKey + "__p"]; return [`${v.toFixed(2)}  ·  ${r?.unit === "USD" ? "$" + Number(p).toPrecision(5) : Number(p).toFixed(2) + " pts"}`, r?.symbol]; }} />
      {plotted.map((r) => <Line key={r.id} dataKey={r.id} name={r.symbol} stroke={r.color} strokeWidth={r.id === "cip" ? 3.5 : 2} dot={false} connectNulls isAnimationActive={false} />)}
    </LineChart></ResponsiveContainer>}
  </div>;
}

function Asset({ c, d, mode, onCompare }: { c: any; d: any; mode: "day" | "base"; onCompare: (() => void) | null }) {
  const ch = mode === "day" ? c.change24h : c.changeSinceInception;
  return <article className="rd-ix-asset" style={{ ["--asset-color" as any]: assetColor(d, c.id) }}>
    <header><div><h4><i className="rd-sw" />{c.symbol}</h4><small>{c.name}</small></div><div className="rd-ix-price"><b>{money(c.price)}</b><span><Pct v={ch} /> <small>{mode === "day" ? "24H" : ch == null ? "Unavailable" : "Since inception"}</small></span></div></header>
    <dl><div><dt>Target</dt><dd>{(c.target * 100).toFixed(3)}%</dd></div><div><dt>Live weight</dt><dd>{(c.weight * 100).toFixed(3)}%</dd></div><div><dt>Market cap</dt><dd>{money(c.marketCap)}</dd></div><div><dt>24h volume</dt><dd>{money(c.volume)}</dd></div></dl>
    <div className="rd-ix-meter" role="meter" aria-valuenow={+(c.target * 100).toFixed(3)} aria-valuemin={0} aria-valuemax={100} aria-label={`${c.symbol} daily target allocation`}><i style={{ width: `${c.target * 100}%` }} /></div>
    <p>{c.connection || (c.native ? "Asset issued on Canton." : "Public token of a Canton registry project.")}</p>
    <footer>{<button type="button" className="rd-linkbtn" disabled={!onCompare} title={onCompare ? undefined : "Historical prices pending"} onClick={onCompare ?? undefined}>Compare ↗</button>}{c.pid && <a href={`/app/project/${c.pid}`}>Research →</a>}<a href={c.source || "https://www.coingecko.com/en/coins/" + c.id} target="_blank" rel="noopener noreferrer">Source ↗</a></footer>
  </article>;
}

function ConstTable({ list, d, mode, screened }: { list: any[]; d: any; mode: "day" | "base"; screened?: boolean }) {
  if (!list.length) return <p className="rd-empty">None.</p>;
  return <div className="rd-table-wrap"><table className="rd-table"><thead><tr><th scope="col">Asset</th><th scope="col" className="n">Price</th><th scope="col" className="n">{mode === "day" ? "24h" : "Since inception"}</th><th scope="col" className="n">Target</th><th scope="col" className="n">Live weight</th><th scope="col" className="n">Market cap</th><th scope="col" className="n">24h volume</th>{screened && <th scope="col">Status</th>}<th scope="col"><span className="sr-only">Links</span></th></tr></thead>
    <tbody>{list.map((c) => { const ch = mode === "day" ? c.change24h : c.changeSinceInception; return <tr key={c.id}><td><i className="rd-sw" style={{ background: assetColor(d, c.id) }} /> <b>{c.symbol}</b> <span className="rd-na">{c.name}</span></td><td className="n">{money(c.price)}</td><td className="n"><Pct v={ch} /></td><td className="n">{(c.target * 100).toFixed(3)}%</td><td className="n">{(c.weight * 100).toFixed(3)}%</td><td className="n">{money(c.marketCap)}</td><td className="n">{money(c.volume)}</td>{screened && <td><Chip tone="quiet">{c.excluded}</Chip></td>}<td className="rd-ix-links">{c.pid && <a href={`/app/project/${c.pid}`}>Research</a>} <a href={c.source || "https://www.coingecko.com/en/coins/" + c.id} target="_blank" rel="noopener noreferrer">Source ↗</a></td></tr>; })}</tbody></table></div>;
}
