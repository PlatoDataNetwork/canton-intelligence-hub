/* eslint-disable @typescript-eslint/no-explicit-any */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Chip, Kpi, Panel, RankBars, Seg, Source } from "./kit";
import { Notice, PageHead, SeriesBars } from "./Analytics";
import { SPANS, ago, detailEntries, explorerGet, filterRows, flowModel, governanceModel, indexTile, mergeRows, n, norm, peakDay, searchResults, short, spanSeries, statsModel, validatorModel, type Row } from "./explorer-model";
import { cipApi } from "./cip-model";
import "./redesign.css";

type Load<T> = { s: "loading" } | { s: "ok"; v: T } | { s: "error"; e: string };
const utc = (iso: string) => iso.replace("T", " ").slice(0, 19) + " UTC";
const Skel = () => <span className="rd-skel" aria-hidden="true" />;

/** Network explorer: same proxy calls, cadence and limits as the legacy view, in the approved layout. */
export function ExplorerPage() {
  const [stats, setStats] = useState<Load<{ m: ReturnType<typeof statsModel>; price: number; at: string; stale: boolean }>>({ s: "loading" });
  const [hist6m, setHist6m] = useState<any[] | null>(null), [histErr, setHistErr] = useState(false);
  const [span, setSpan] = useState("30");
  const [tab, setTab] = useState<"transfers" | "transactions">("transfers"), [paused, setPaused] = useState(false);
  const [rows, setRows] = useState<Row[]>([]), [feedErr, setFeedErr] = useState(""), [filt, setFilt] = useState("");
  const [sel, setSel] = useState<Row | null>(null), [lookup, setLookup] = useState<null | { q: string; r: Load<ReturnType<typeof searchResults>> }>(null);
  const [val, setVal] = useState<Load<ReturnType<typeof validatorModel>>>({ s: "loading" });
  const [gov, setGov] = useState<Load<ReturnType<typeof governanceModel>>>({ s: "loading" });
  const [rounds, setRounds] = useState<Load<any[]>>({ s: "loading" });
  const [idx, setIdx] = useState<Load<ReturnType<typeof indexTile>>>({ s: "loading" });
  const [now, setNow] = useState(() => Date.now());
  const seen = useRef(new Set<string>()), rowsRef = useRef<Row[]>([]), pausedRef = useRef(paused), tabRef = useRef(tab);
  pausedRef.current = paused;

  useEffect(() => {
    let alive = true; const t: ReturnType<typeof setTimeout>[] = [];
    // The network source is sometimes slow or busy: retry a few times before showing "Unavailable".
    const loadStats = (tries: number) => explorerGet("stats").then(({ body, at, stale }) => alive && setStats({ s: "ok", v: { m: statsModel(body), price: Number(body.cc_price) || 0, at, stale } })).catch((e) => { if (!alive) return; if (tries) t.push(setTimeout(() => loadStats(tries - 1), 4000)); else setStats({ s: "error", e: e.message }); });
    loadStats(4);
    const loadHist = (tries: number) => explorerGet("stats/tx-history", "&window=6m").then(({ body }) => alive && setHist6m(body.history || [])).catch(() => { if (!alive) return; setHistErr(true); if (tries) t.push(setTimeout(() => loadHist(tries - 1), 5000)); });
    t.push(setTimeout(() => loadHist(3), 800));
    fetch(cipApi()).then(async (r) => { const j = await r.json(); if (!r.ok) throw Error(j.error || "Unavailable"); return j; }).then((d) => alive && setIdx({ s: "ok", v: indexTile(d) })).catch(() => alive && setIdx({ s: "error", e: "Unavailable" }));
    t.push(setTimeout(() => explorerGet("validators", "&limit=200").then(({ body }) => alive && setVal({ s: "ok", v: validatorModel(body) })).catch(() => alive && setVal({ s: "error", e: "Validator data is busy. Refresh in a minute." })), 1500));
    t.push(setTimeout(() => explorerGet("governance", "&limit=20").then(({ body }) => alive && setGov({ s: "ok", v: governanceModel(body) })).catch(() => alive && setGov({ s: "error", e: "Governance data is busy. Refresh in a minute." })), 3000));
    explorerGet("rounds", "&limit=12").then(({ body }) => alive && setRounds({ s: "ok", v: body.rounds || [] })).catch(() => alive && setRounds({ s: "error", e: "Rounds unavailable" }));
    const clock = setInterval(() => setNow(Date.now()), 15000);
    return () => { alive = false; t.forEach(clearTimeout); clearInterval(clock); };
  }, []);

  // Live feed: 25 records every 12 s, newest first, capped at 200 — as before. Switching tab restarts it.
  useEffect(() => {
    let alive = true, timer: ReturnType<typeof setTimeout>; tabRef.current = tab; seen.current = new Set(); rowsRef.current = []; setRows([]); setFeedErr(""); setSel(null);
    const poll = async () => {
      if (!alive) return;
      if (!pausedRef.current) {
        try { const { body } = await explorerGet(tab, "&limit=25"); if (!alive) return; const list = (body[tab] || []).map((x: any) => norm(tab, x)); rowsRef.current = mergeRows(rowsRef.current, seen.current, list); setRows(rowsRef.current); setFeedErr(""); setNow(Date.now()); }
        catch (e: any) { if (alive) setFeedErr(e.message); }
      }
      timer = setTimeout(poll, 12000);
    };
    poll();
    return () => { alive = false; clearTimeout(timer); };
  }, [tab]);

  const list = useMemo(() => filterRows(rows, filt), [rows, filt]);
  const flow = useMemo(() => tab === "transfers" ? flowModel(rows, stats.s === "ok" ? stats.v.price : 0) : null, [rows, tab, stats]);
  const sm = stats.s === "ok" ? stats.v.m : null;
  const ser = useMemo(() => spanSeries(sm?.hist14 || [], hist6m, +span), [sm, hist6m, span]);
  const peak = hist6m ? peakDay(hist6m) : null;
  const live = !feedErr && !paused && rows.length > 0;
  const runLookup = useCallback((q: string) => { setSel(null); setLookup({ q, r: { s: "loading" } }); explorerGet("search", "&q=" + encodeURIComponent(q)).then(({ body }) => setLookup({ q, r: { s: "ok", v: searchResults(body) } })).catch((e) => setLookup({ q, r: { s: "error", e: e.message } })); }, []);
  const lastObs = rows[0]?.time;
  const v = (x: string | undefined) => stats.s === "loading" ? <Skel /> : x ?? "—";

  return <main className="rd rd-ax rd-cx">
    <PageHead eyebrow="Intelligence · Network explorer" title="Canton Explorer" lede="Network activity, Canton Coin and ledger observations from the public Canton Network, read through a cached, read-only proxy."
      fresh={<>
        <Source>Lighthouse by CantonLoop · public chain data</Source>
        <span className="rd-src"><i className={stats.s === "error" ? "is-bad" : stats.s === "ok" && stats.v.stale ? "is-warn" : ""} />{stats.s === "ok" ? `Response received · ${utc(stats.v.at)}${stats.v.stale ? " · cached copy" : ""}` : stats.s === "error" ? "Source unavailable" : "Awaiting source response"}</span>
        <span className="rd-src"><i className={lastObs ? "" : "is-warn"} />{lastObs ? `Latest ${tab === "transfers" ? "transfer" : "update"} observed · ${utc(new Date(lastObs).toISOString())}` : "No activity observed yet"}</span>
      </>}>
      <span className={`rd-livepill${live ? "" : " off"}`} role="status"><i />{feedErr ? "Unavailable" : paused ? "Paused" : live ? "Live · 12 s" : "Connecting"}</span>
    </PageHead>

    <section className="rd-cx-primary" aria-label="Network figures">
      <Kpi size="lg" accent label="Market capitalisation" value={v(sm?.marketCap)} note={sm ? `${sm.price} × ${sm.supply} CC${sm.provider ? " · price via " + sm.provider : ""}` : stats.s === "error" ? "Unavailable" : undefined} />
      <Kpi size="lg" label="Transactions" value={v(sm?.transactions)} note={sm ? `${sm.avg} / day avg (14d)` : undefined} />
      <Kpi size="lg" label="Validators" value={v(sm?.validators)} note="Licensed validators" />
      <Kpi size="lg" label="Super Validators" value={v(sm?.sv)} note="Governance operators" />
      <Kpi size="lg" label="Parties" value={v(sm?.parties)} note={sm ? `${sm.txPerParty} tx per party` : undefined} />
    </section>
    <section className="rd-cx-secondary" aria-label="Supporting network figures">
      {([["CC price", sm?.price], ["CC supply", sm?.supply], ["Rewards paid", sm?.rewards], ["Featured apps", sm?.featured], ["Avg tx / day (14d)", sm?.avg]] as [string, string | undefined][]).map(([l, x]) => <Kpi key={l} size="sm" label={l} value={v(x)} />)}
      <Kpi size="sm" label="14-day trend" value={sm ? <span className={sm.tp == null ? "" : sm.tp >= 0 ? "rd-up" : "rd-down"}>{sm.trend}</span> : v(undefined)} />
      <Kpi size="sm" label="Tx per party" value={v(sm?.txPerParty)} />
      <Kpi size="sm" label="Network version" value={v(sm?.version)} />
      <Kpi size="sm" label="Busiest day (6M)" value={peak ? n(peak.tx_count) : histErr ? "—" : <Skel />} note={peak?.day} />
      <Kpi size="sm" label="Canton Index" href="/app/index" note={idx.s === "ok" && !idx.v ? "Needs two daily observations" : undefined} value={idx.s === "ok" && idx.v ? <>{idx.v.level} <small className={idx.v.up ? "rd-up" : "rd-down"}>{idx.v.up ? "▲" : "▼"} {idx.v.change}</small></> : idx.s === "loading" ? <Skel /> : "Unavailable"} />
    </section>

    <Panel title="Transactions per day" sub={ser.h.length ? `${ser.h[0]!.day} → ${ser.h[ser.h.length - 1]!.day} · peak ${n(ser.mx)}${ser.fullNote ? " · " + ser.fullNote : ""}` : "Daily transaction observations"} tools={<Seg label="Timeframe" value={span} onChange={setSpan} options={SPANS} />}
      foot={<><Source>Lighthouse daily transaction observations</Source><span>Longer ranges show only available history.</span></>}>
      {stats.s === "loading" && !hist6m ? <div className="rd-skel-block" style={{ height: 300 }} aria-label="Loading transaction history" /> : ser.h.length ? <SeriesBars height={300} unit="transactions" data={ser.h.map((d) => ({ label: d.day, v: d.tx_count, tick: d.day.slice(5) }))} /> : <p className="rd-empty">Transaction history unavailable — {histErr ? "source observations could not be loaded." : "no observations returned for this period."}</p>}
    </Panel>

    <Panel className="rd-cx-activity" title="Network activity" sub="Search filters the live feed as you type; press Enter to search the whole network."
      tools={<>
        <form className="rd-cx-q" role="search" onSubmit={(e) => { e.preventDefault(); if (filt.trim()) runLookup(filt.trim()); }}><input className="rd-search" type="search" placeholder="Party, update ID or name" aria-label="Search transactions" value={filt} onChange={(e) => setFilt(e.target.value)} /></form>
        <Seg label="Activity type" value={tab} onChange={setTab} options={[["transfers", "Transfers"], ["transactions", "Updates"]]} />
        <button type="button" className="rd-btn" aria-pressed={paused} onClick={() => setPaused(!paused)}>{paused ? "Resume" : "Pause"}</button>
        <Chip tone="quiet">{list.length} shown</Chip>
      </>}>
      <div className="rd-cx-wrap">
        <div className="rd-table-wrap rd-cx-feed" aria-live="polite" aria-busy={!rows.length && !feedErr}>
          {feedErr && !rows.length ? <p className="rd-empty">Activity unavailable — {feedErr}</p> :
            <table className="rd-table"><thead><tr><th scope="col">Time</th><th scope="col">{tab === "transfers" ? "Sender" : "Update ID"}</th><th scope="col">{tab === "transfers" ? "Receiver" : "Type"}</th><th scope="col" className="n">{tab === "transfers" ? "Amount" : "Round"}</th></tr></thead>
              <tbody>{list.map((r) => <tr key={r.id} className={(r.fresh ? "is-new " : "") + (sel?.id === r.id ? "is-sel" : "")} tabIndex={0} aria-selected={sel?.id === r.id} aria-label={`${tab === "transfers" ? "Transfer " : "Update "}${r.amt}, ${short(r.a)} to ${short(r.b)}`}
                onClick={() => { setLookup(null); setSel(r); }} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setLookup(null); setSel(r); } }}>
                <td className="mono rd-na">{ago(r.time, now)}</td><td className="mono" title={r.a}>{short(r.a)}</td><td className="mono" title={r.b}>{short(r.b)}</td><td className="n rd-cx-amt">{r.amt}</td></tr>)}
                {!list.length && <tr><td colSpan={4} className="rd-empty">{rows.length ? "Nothing in the live feed matches that." : "Loading live activity…"}</td></tr>}</tbody></table>}
          {feedErr && rows.length > 0 && <p className="rd-sub" role="status">Last update failed: {feedErr}. Showing earlier records.</p>}
        </div>
        <aside className="rd-cx-detail" aria-label="Record details">
          {lookup ? <><h3>Network search: “{lookup.q}”</h3>{lookup.r.s === "loading" ? <p className="rd-sub">Searching the network…</p> : lookup.r.s === "error" ? <p className="rd-sub">{lookup.r.e}</p> : lookup.r.v.list.length ? lookup.r.v.list.map((kv: [string, string][], i: number) => <dl key={i} className="rd-kv">{kv.map(([k, x]: [string, string]) => <div key={k}><dt>{k}</dt><dd><code>{x}</code></dd></div>)}</dl>) : <p className="rd-sub">No matches on the network.</p>}</>
            : sel ? <><h3>{tab === "transfers" ? "Transfer" : "Ledger update"}</h3><dl className="rd-kv">{detailEntries(sel.raw).map(([k, x]) => <div key={k}><dt>{k}</dt><dd><code>{x}</code></dd></div>)}</dl></>
              : <><h3>Details</h3><p className="rd-sub">No record selected. Choose a row to inspect every field returned by the network.</p></>}
        </aside>
      </div>
    </Panel>

    <div className="rd-grid-main">
      <Panel title="Live flow" sub={flow ? `From the ${flow.count} transfers in the feed (${flow.minutes} min).` : undefined}>
        {tab !== "transfers" ? <p className="rd-empty">Switch to Transfers to see volume analytics for the live feed.</p> : !flow ? <p className="rd-empty">Waiting for transfers…</p> : <>
          <div className="rd-cx-mini">{([["Volume", flow.volume], ["Avg size", flow.avg], ["Largest", flow.largest], ["Per minute", flow.perMinute], ["Senders", flow.senders], ["Value", flow.value]] as [string, string][]).map(([l, x]) => <div key={l}><small>{l}</small><b>{x}</b></div>)}</div>
          <h4 className="rd-h4">Transfer sizes</h4><RankBars rows={flow.sizes.map(([label, x]) => ({ label, v: x }))} unit="transfers" max={6} />
          <h4 className="rd-h4">Top receivers by volume</h4><RankBars rows={flow.receivers.map(([label, x]) => ({ label, v: Math.round(x * 100) / 100 }))} unit="CC" max={6} />
        </>}
      </Panel>
      <Panel title="Validators" sub={val.s === "ok" ? `${n(val.v.count)} licensed validators. ${val.v.all ? "Breakdown across all of them." : `Breakdown from the ${val.v.sample} most recent records.`}` : undefined}>
        {val.s === "loading" ? <p className="rd-sub">Loading…</p> : val.s === "error" ? <p className="rd-empty">{val.e}</p> : <>
          <h4 className="rd-h4">Top sponsors (Super Validators)</h4><RankBars rows={val.v.sponsors.map(([label, x]) => ({ label, v: x }))} unit="validators" max={7} />
          <h4 className="rd-h4">Onboarded by month</h4><RankBars rows={val.v.months.map(([label, x]) => ({ label, v: x }))} unit="validators" max={8} />
        </>}
      </Panel>
      <Panel title="Governance" sub={gov.s === "ok" ? `${gov.v.open} open vote${gov.v.open === 1 ? "" : "s"} among the latest ${gov.v.total} Super Validator proposals.` : undefined}>
        {gov.s === "loading" ? <p className="rd-sub">Loading…</p> : gov.s === "error" ? <p className="rd-empty">{gov.e}</p> :
          <ul className="rd-cx-votes">{gov.v.items.map((x: any, i: number) => <li key={i}><div><b>{x.requester}</b><Chip tone={x.open ? "good" : "quiet"}>{x.open ? `open until ${x.until}` : `closed ${x.until}`}</Chip></div><p>{x.body}{x.url && <> <a href={x.url} target="_blank" rel="noopener noreferrer">Details ↗</a></>}</p></li>)}</ul>}
      </Panel>
    </div>

    <Panel title="Recent rounds" sub="Mining rounds as opened on the network." foot={<><Source>Lighthouse by CantonLoop</Source><span>Activity refreshes about every 12 seconds.</span></>}>
      {rounds.s === "loading" ? <p className="rd-sub">Loading…</p> : rounds.s === "error" || !rounds.v.length ? <p className="rd-empty">Rounds unavailable.</p> :
        <ol className="rd-cx-rounds">{rounds.v.map((r: any) => <li key={r.round}><b>#{n(r.round)}</b><span>{ago(r.open_at, now)}</span><small>validator coupon {r.issuance_per_validator_reward_coupon ?? "—"}</small></li>)}</ol>}
    </Panel>
    {stats.s === "error" && <Notice title="Network statistics unavailable.">{stats.e} No values are estimated while the source is unavailable.</Notice>}
  </main>;
}
