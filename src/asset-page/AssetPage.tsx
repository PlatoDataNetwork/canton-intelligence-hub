import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CANDIDATES } from "@/research/cip-basket";
import { feedSlug } from "@/lib/feed-slug";
import snapshot from "./asset-snapshot.json";
import { annualVol, bollinger, ema, macd, maxDrawdown, rsi, sma, toCandles, type Candle } from "./indicators";
import "./asset.css";
import { useLiveCip } from "@/cip-protocol/useLiveCip";
import { LogoImage } from '@/components/LogoImage';
import { ResponsiveImage } from '@/components/ResponsiveImage';

type Snap = { name?: string; tagline?: { text?: string } | null; desc?: string; logo?: string; website?: string; categories?: string[]; showcase?: string | null;
  github: { login: string; name?: string; avatar?: string; followers?: number; public_repos?: number; url: string; stars: number; forks: number; repos: { n: string; u: string; d: string; l?: string; s: number; f: number; p: string }[] }[] };
const SNAP = snapshot as unknown as Record<string, Snap>;
type Range = "1" | "7" | "30" | "90" | "365";
const RANGES: { k: Range; l: string }[] = [{ k: "1", l: "1D" }, { k: "7", l: "7D" }, { k: "30", l: "30D" }, { k: "90", l: "90D" }, { k: "365", l: "1Y" }];
type Overlay = "sma20" | "sma50" | "ema12" | "bb";
const OVERLAYS: { k: Overlay; l: string; c: string }[] = [{ k: "sma20", l: "SMA 20", c: "#5ec8ff" }, { k: "sma50", l: "SMA 50", c: "#ff9f43" }, { k: "ema12", l: "EMA 12", c: "#c08bff" }, { k: "bb", l: "Bollinger", c: "#8a8a93" }];

const md = async <T,>(qs: string): Promise<T> => { const r = await fetch(`/api/public/market-data?${qs}`); if (!r.ok) throw new Error("Market data unavailable"); return r.json() as Promise<T>; };
const usd = (v?: number | null, compact = false) => v == null || !Number.isFinite(v) ? "—" : compact ? new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", notation: "compact", maximumFractionDigits: 2 }).format(v)
  : new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumSignificantDigits: v < 1 ? 4 : undefined, maximumFractionDigits: v < 1 ? undefined : 2 }).format(v);
const num = (v?: number | null) => v == null ? "—" : new Intl.NumberFormat("en-US", { notation: v > 1e6 ? "compact" : "standard", maximumFractionDigits: 2 }).format(v);
const pct = (v?: number | null) => v == null || !Number.isFinite(v) ? <span className="as-flat">—</span> : <span className={v >= 0 ? "as-up" : "as-down"}>{v >= 0 ? "+" : ""}{v.toFixed(2)}%</span>;
const strip = (h: string) => h.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();

// CoinGecko coin profile (subset we read).
type Coin = { name: string; symbol: string; image?: { large?: string }; market_cap_rank?: number; hashing_algorithm?: string | null; genesis_date?: string | null; categories?: string[];
  description?: { en?: string }; sentiment_votes_up_percentage?: number | null; watchlist_portfolio_users?: number;
  links?: { homepage?: string[]; whitepaper?: string; blockchain_site?: string[]; twitter_screen_name?: string; telegram_channel_identifier?: string; subreddit_url?: string; repos_url?: { github?: string[] }; official_forum_url?: string[] };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  market_data?: any; developer_data?: any; community_data?: any; last_updated?: string };
type Chart = { prices: [number, number][]; total_volumes: [number, number][] };

function useWidth() {
  const ref = useRef<HTMLDivElement>(null); const [w, setW] = useState(900);
  useEffect(() => { const el = ref.current; if (!el) return; const ro = new ResizeObserver(([e]) => setW(Math.max(300, e!.contentRect.width))); ro.observe(el); return () => ro.disconnect(); }, []);
  return [ref, w] as const;
}

function PriceChart({ candles, vols, overlays, mode, range }: { candles: Candle[]; vols: number[]; overlays: Set<Overlay>; mode: "candle" | "line"; range: Range }) {
  const [ref, W] = useWidth(); const [hover, setHover] = useState<number | null>(null);
  const closes = candles.map((c) => c.c);
  const ind = useMemo(() => ({ sma20: sma(closes, 20), sma50: sma(closes, 50), ema12: ema(closes, 12), bb: bollinger(closes), rsi: rsi(closes), macd: macd(closes) }), [candles]);
  const n = candles.length; if (n < 2) return <div ref={ref} className="as-chart-empty">Price history is loading or unavailable for this range.</div>;
  const P = { l: 8, r: 74 }, H1 = 340, HV = 70, HR = 90, HM = 90, gap = 18;
  const tops = { price: 10, vol: 10 + H1 - HV, rsi: 10 + H1 + gap, macd: 10 + H1 + gap * 2 + HR }; const total = tops.macd + HM + 26;
  const iw = W - P.l - P.r, x = (i: number) => P.l + (i + 0.5) * (iw / n), bw = Math.max(1, (iw / n) * 0.62);
  let lo = Math.min(...candles.map((c) => c.l)), hi = Math.max(...candles.map((c) => c.h));
  if (overlays.has("bb")) ind.bb.forEach((b) => { if (b) { lo = Math.min(lo, b.lower); hi = Math.max(hi, b.upper); } });
  const padY = (hi - lo) * 0.06 || hi * 0.01; lo -= padY; hi += padY;
  const y = (v: number) => tops.price + (1 - (v - lo) / (hi - lo)) * (H1 - HV - 6);
  const vmax = Math.max(1, ...vols), yv = (v: number) => tops.vol + HV - (v / vmax) * HV;
  const yr = (v: number) => tops.rsi + (1 - v / 100) * HR;
  const mvals = ind.macd.flatMap((m) => [m.macd, m.signal, m.hist].filter((v): v is number => v != null)); const mabs = Math.max(1e-12, ...mvals.map(Math.abs));
  const ym = (v: number) => tops.macd + HM / 2 - (v / mabs) * (HM / 2 - 4);
  const path = (vals: (number | null)[], fy: (v: number) => number) => vals.reduce((d, v, i) => v == null ? d : d + `${d && vals[i - 1] != null ? "L" : "M"}${x(i).toFixed(1)},${fy(v).toFixed(1)}`, "");
  const ticks = Array.from({ length: 5 }, (_, i) => lo + ((hi - lo) * (i + 0.5)) / 5);
  const fmtT = (t: number) => new Date(t).toLocaleString("en-US", range === "1" ? { hour: "numeric", minute: "2-digit" } : range === "365" ? { month: "short", year: "2-digit" } : { month: "short", day: "numeric" });
  const xt = Array.from({ length: 6 }, (_, i) => Math.round((i * (n - 1)) / 5));
  const last = candles[n - 1]!, up = last.c >= candles[0]!.o, h = hover != null ? candles[hover]! : null;
  const area = `${path(closes, y)}L${x(n - 1)},${tops.price + H1 - HV - 6}L${x(0)},${tops.price + H1 - HV - 6}Z`;
  const onMove = (e: React.PointerEvent<SVGSVGElement>) => { const r = e.currentTarget.getBoundingClientRect(); const i = Math.floor(((e.clientX - r.left) * (W / r.width) - P.l) / (iw / n)); setHover(i >= 0 && i < n ? i : null); };
  return <div ref={ref} className="as-chart">
    {h && <div className="as-tip"><b>{new Date(h.t).toLocaleString("en-US", { dateStyle: "medium", timeStyle: range === "90" || range === "365" ? undefined : "short" })}</b>
      <span>O {usd(h.o)}</span><span>H {usd(h.h)}</span><span>L {usd(h.l)}</span><span>C {usd(h.c)}</span>{vols[hover!] ? <span>Vol {usd(vols[hover!], true)}</span> : null}
      {ind.rsi[hover!] != null && <span>RSI {ind.rsi[hover!]!.toFixed(1)}</span>}</div>}
    <svg viewBox={`0 0 ${W} ${total}`} width="100%" height={total} onPointerMove={onMove} onPointerLeave={() => setHover(null)} role="img" aria-label="Price chart with technical overlays">
      <defs><linearGradient id="asArea" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={up ? "var(--good)" : "var(--bad)"} stopOpacity=".28" /><stop offset="1" stopColor={up ? "var(--good)" : "var(--bad)"} stopOpacity="0" /></linearGradient></defs>
      {ticks.map((t) => <g key={t}><line x1={P.l} x2={W - P.r} y1={y(t)} y2={y(t)} className="as-grid" /><text x={W - P.r + 6} y={y(t) + 4} className="as-ax">{usd(t)}</text></g>)}
      {xt.map((i) => <text key={i} x={x(i)} y={total - 6} className="as-ax" textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"}>{fmtT(candles[i]!.t)}</text>)}
      {vols.map((v, i) => v ? <rect key={i} x={x(i) - bw / 2} y={yv(v)} width={bw} height={tops.vol + HV - yv(v)} className={candles[i]!.c >= candles[i]!.o ? "as-vol up" : "as-vol"} /> : null)}
      {overlays.has("bb") && <><path d={path(ind.bb.map((b) => b?.upper ?? null), y)} className="as-bb" /><path d={path(ind.bb.map((b) => b?.lower ?? null), y)} className="as-bb" /><path d={path(ind.bb.map((b) => b?.mid ?? null), y)} className="as-bb mid" /></>}
      {mode === "line" ? <><path d={area} fill="url(#asArea)" /><path d={path(closes, y)} className={up ? "as-line up" : "as-line down"} /></>
        : candles.map((c, i) => <g key={i} className={c.c >= c.o ? "as-c up" : "as-c down"}><line x1={x(i)} x2={x(i)} y1={y(c.h)} y2={y(c.l)} /><rect x={x(i) - bw / 2} y={y(Math.max(c.o, c.c))} width={bw} height={Math.max(1, Math.abs(y(c.o) - y(c.c)))} /></g>)}
      {OVERLAYS.filter((o) => o.k !== "bb" && overlays.has(o.k)).map((o) => <path key={o.k} d={path(ind[o.k as "sma20"], y)} stroke={o.c} className="as-ov" />)}
      <line x1={P.l} x2={W - P.r} y1={y(last.c)} y2={y(last.c)} className="as-lastline" /><rect x={W - P.r + 2} y={y(last.c) - 10} width={P.r - 4} height={20} rx={5} className={up ? "as-lasttag up" : "as-lasttag down"} /><text x={W - P.r + 6} y={y(last.c) + 4} className="as-lasttxt">{usd(last.c)}</text>
      <text x={P.l + 4} y={tops.rsi + 12} className="as-panel">RSI 14</text>
      <rect x={P.l} y={yr(70)} width={iw} height={yr(30) - yr(70)} className="as-rsiband" />
      {[30, 50, 70].map((v) => <g key={v}><line x1={P.l} x2={W - P.r} y1={yr(v)} y2={yr(v)} className="as-grid" /><text x={W - P.r + 6} y={yr(v) + 4} className="as-ax">{v}</text></g>)}
      <path d={path(ind.rsi, yr)} className="as-rsi" />
      <text x={P.l + 4} y={tops.macd + 12} className="as-panel">MACD 12·26·9</text>
      <line x1={P.l} x2={W - P.r} y1={ym(0)} y2={ym(0)} className="as-grid" />
      {ind.macd.map((m, i) => m.hist == null ? null : <rect key={i} x={x(i) - bw / 2} width={bw} y={Math.min(ym(0), ym(m.hist))} height={Math.abs(ym(m.hist) - ym(0))} className={m.hist >= 0 ? "as-hist up" : "as-hist down"} />)}
      <path d={path(ind.macd.map((m) => m.macd), ym)} className="as-macd" /><path d={path(ind.macd.map((m) => m.signal), ym)} className="as-signal" />
      {hover != null && <><line x1={x(hover)} x2={x(hover)} y1={tops.price} y2={tops.macd + HM} className="as-cross" /><line x1={P.l} x2={W - P.r} y1={y(candles[hover]!.c)} y2={y(candles[hover]!.c)} className="as-cross" /></>}
    </svg>
  </div>;
}

function Bar({ lo, hi, v, l, r }: { lo: number; hi: number; v: number; l: string; r: string }) {
  const p = hi > lo ? Math.min(100, Math.max(0, ((v - lo) / (hi - lo)) * 100)) : 50;
  return <div className="as-range"><div className="as-range-t"><i style={{ left: `${p}%` }} /><span style={{ width: `${p}%` }} /></div><div className="as-range-l"><span>{l}</span><span>{r}</span></div></div>;
}

type Feed = { items: { url: string; title: string; description?: string; host?: string; project_ids?: string[]; published_at?: string }[] };

export function AssetPage({ id, embedded = false }: { id: string; embedded?: boolean }) {
  const cand = CANDIDATES.find((c) => c.id === id)!;
  const snap = cand.pid ? SNAP[cand.pid] : undefined;
  const [range, setRange] = useState<Range>("30");
  const [mode, setMode] = useState<"candle" | "line">("candle");
  const [overlays, setOverlays] = useState<Set<Overlay>>(new Set(["sma20", "bb"]));
  const coin = useQuery({ queryKey: ["asset-coin", id], queryFn: () => md<Coin>(`kind=coin&id=${id}`), staleTime: 5 * 60_000, retry: 1 });
  const intraday = range === "1" || range === "7" || range === "30";
  const chart = useQuery({ queryKey: ["asset-chart", id, range], queryFn: () => md<Chart>(intraday ? `kind=intraday&id=${id}&days=${range}` : `kind=chart&id=${id}&days=${range}`), staleTime: 2 * 60_000, retry: 1 });
  const ohlc = useQuery({ queryKey: ["asset-ohlc", id, range], enabled: intraday, queryFn: () => md<[number, number, number, number, number][]>(`kind=ohlc&id=${id}&days=${range}`), staleTime: 2 * 60_000, retry: 1 });
  const yearly = useQuery({ queryKey: ["asset-chart", id, "365"], queryFn: () => md<Chart>(`kind=chart&id=${id}&days=365`), staleTime: 15 * 60_000, retry: 1 });
  const feed = useQuery({ queryKey: ["feed-items"], queryFn: async () => (await fetch("/api/public/feed-items")).json() as Promise<Feed>, staleTime: 60_000 });

  const { candles, vols } = useMemo(() => {
    const prices = chart.data?.prices ?? [];
    const bucket = range === "1" ? 30 * 60_000 : range === "7" ? 2 * 3600_000 : range === "30" ? 8 * 3600_000 : 86_400_000;
    let cs: Candle[] = ohlc.data?.length && ohlc.data.length > 20 ? ohlc.data.map(([t, o, h, l, c]) => ({ t, o, h, l, c })) : toCandles(prices, bucket);
    if (!intraday) cs = cs.map((c) => ({ ...c, h: Math.max(c.h, c.o), l: Math.min(c.l, c.o) }));
    const vs = cs.map((c, i) => { const end = cs[i + 1]?.t ?? Infinity; const pts = (chart.data?.total_volumes ?? []).filter(([t]) => t >= c.t && t < end); return pts.length ? pts[pts.length - 1]![1] : 0; });
    return { candles: cs, vols: vs };
  }, [chart.data, ohlc.data, range, intraday]);

  const m = coin.data?.market_data ?? {};
  const live = useLiveCip(15_000)?.constituents?.find((c) => c.symbol === cand.symbol);
  const price = (live?.price ?? m.current_price?.usd) as number | undefined;
  const chg24 = live?.change24h ?? m.price_change_percentage_24h;
  const prevPrice = useRef<number | undefined>(undefined); const [flash, setFlash] = useState<"up" | "down" | null>(null);
  useEffect(() => { const p = prevPrice.current; prevPrice.current = price; if (p != null && price != null && p !== price) { setFlash(price > p ? "up" : "down"); const t = setTimeout(() => setFlash(null), 900); return () => clearTimeout(t); } return undefined; }, [price]);
  const yc = (yearly.data?.prices ?? []).map(([, p]) => p);
  const closes = candles.map((c) => c.c), r = rsi(closes), lastRsi = [...r].reverse().find((v) => v != null) ?? null;
  const s20 = sma(closes, 20).at(-1), s50 = sma(closes, 50).at(-1);
  const signal = lastRsi == null ? "Neutral" : lastRsi > 70 ? "Overbought" : lastRsi < 30 ? "Oversold" : price && s20 && s50 ? (price > s20 && s20 > s50 ? "Uptrend" : price < s20 && s20 < s50 ? "Downtrend" : "Range-bound") : "Neutral";
  const name = coin.data?.name || cand.name;
  const terms = [cand.name.split(/[ (/]/)[0]!.toLowerCase(), snap?.name?.toLowerCase()].filter((t): t is string => !!t && t.length > 2);
  const news = (feed.data?.items ?? []).filter((it) => (cand.pid && it.project_ids?.includes(cand.pid)) || terms.some((t) => new RegExp(`\\b${t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(it.title))).slice(0, 8);
  const L = coin.data?.links;
  const links: { l: string; u: string }[] = [
    ...(L?.homepage ?? []).filter(Boolean).slice(0, 1).map((u) => ({ l: "Website", u })),
    ...(L?.whitepaper ? [{ l: "Whitepaper", u: L.whitepaper }] : []),
    ...(L?.blockchain_site ?? []).filter(Boolean).slice(0, 3).map((u) => ({ l: (() => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return "Explorer"; } })(), u })),
    ...(L?.twitter_screen_name ? [{ l: "X", u: `https://x.com/${L.twitter_screen_name}` }] : []),
    ...(L?.telegram_channel_identifier ? [{ l: "Telegram", u: `https://t.me/${L.telegram_channel_identifier}` }] : []),
    ...(L?.subreddit_url && L.subreddit_url !== "https://www.reddit.com" ? [{ l: "Reddit", u: L.subreddit_url }] : []),
    ...(L?.repos_url?.github ?? []).filter(Boolean).slice(0, 2).map((u) => ({ l: "GitHub", u })),
    { l: "CoinGecko", u: `https://www.coingecko.com/en/coins/${id}` },
  ];
  const dev = coin.data?.developer_data ?? {}, com = coin.data?.community_data ?? {};
  const bucketLabel = cand.native && cand.id === "canton-network" ? "Canton Coin · 50% sleeve" : cand.smallCap ? "Small-cap sleeve · 5% shared" : cand.stable ? "Stablecoin · screened" : cand.pid ? "Eligible constituent sleeve" : "Registry-only sleeve";
  const toggle = (k: Overlay) => setOverlays((s) => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n; });

  return <div className="as">
    {!embedded && <Link to="/app/index" className="as-back">← CIPX Index constituents</Link>}
    <header className="as-head">
      <div className="as-id">
        {(coin.data?.image?.large || snap?.logo) && <LogoImage src={coin.data?.image?.large || snap?.logo} alt="" width={64} height={64} loading="eager" />}
        <div><h1>{name} <small>{cand.symbol}</small></h1>
          <div className="as-tags">{coin.data?.market_cap_rank && <span>Rank #{coin.data.market_cap_rank}</span>}<span>{bucketLabel}</span>{cand.native && <span className="lime">Canton-native</span>}{snap?.categories?.slice(0, 2).map((c) => <span key={c}>{c}</span>)}</div></div>
      </div>
      <div className="as-quote"><b className={flash ? `as-flash-${flash}` : undefined}>{usd(price)}</b><div>{pct(chg24)} <small>24h</small></div>
        <small className="as-upd">{coin.data?.last_updated ? `CoinGecko · ${new Date(coin.data.last_updated).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}` : coin.isError ? "Live quote unavailable — retrying shortly" : "Loading live quote…"}</small></div>
    </header>

    {m.low_24h?.usd != null && price != null && <div className="as-24"><span>24h range</span><Bar lo={m.low_24h.usd} hi={m.high_24h.usd} v={price} l={usd(m.low_24h.usd)} r={usd(m.high_24h.usd)} /></div>}

    <section className="as-card">
      <div className="as-tools">
        <div className="as-seg">{RANGES.map((x) => <button key={x.k} className={range === x.k ? "on" : ""} onClick={() => setRange(x.k)}>{x.l}</button>)}</div>
        <div className="as-seg">{(["candle", "line"] as const).map((k) => <button key={k} className={mode === k ? "on" : ""} onClick={() => setMode(k)}>{k === "candle" ? "Candles" : "Line"}</button>)}</div>
        <div className="as-ovs">{OVERLAYS.map((o) => <button key={o.k} className={overlays.has(o.k) ? "on" : ""} onClick={() => toggle(o.k)} style={{ "--c": o.c } as React.CSSProperties}><i />{o.l}</button>)}</div>
      </div>
      {chart.isLoading ? <div className="as-chart-empty">Loading price history…</div> : chart.isError ? <div className="as-chart-empty">Price history is temporarily unavailable from CoinGecko. Try another range in a moment.</div>
        : <PriceChart candles={candles} vols={vols} overlays={overlays} mode={mode} range={range} />}
      <div className="as-sig"><div><small>Technical read</small><b>{signal}</b></div><div><small>RSI 14</small><b>{lastRsi?.toFixed(1) ?? "—"}</b></div><div><small>vs SMA 20</small><b>{price && s20 ? pct((price / s20 - 1) * 100) : "—"}</b></div><div><small>vs SMA 50</small><b>{price && s50 ? pct((price / s50 - 1) * 100) : "—"}</b></div>
        <div><small>1Y volatility</small><b>{annualVol(yc)?.toFixed(1) ?? "—"}%</b></div><div><small>1Y max drawdown</small><b>{pct(maxDrawdown(yc))}</b></div></div>
      <p className="as-note">Indicators are computed from CoinGecko prices for the selected range. Informational only — not a trading signal or investment advice.</p>
    </section>

    <div className="as-grid2">
      <section className="as-card"><h2>Market</h2><dl className="as-dl">
        <div><dt>Market cap</dt><dd>{usd(m.market_cap?.usd, true)}</dd></div><div><dt>Fully diluted value</dt><dd>{usd(m.fully_diluted_valuation?.usd, true)}</dd></div>
        <div><dt>24h volume</dt><dd>{usd(m.total_volume?.usd, true)}</dd></div><div><dt>Volume / market cap</dt><dd>{m.total_volume?.usd && m.market_cap?.usd ? (m.total_volume.usd / m.market_cap.usd * 100).toFixed(2) + "%" : "—"}</dd></div>
        <div><dt>All-time high</dt><dd>{usd(m.ath?.usd)} {pct(m.ath_change_percentage?.usd)}<small>{m.ath_date?.usd ? new Date(m.ath_date.usd).toLocaleDateString("en-US", { dateStyle: "medium" }) : ""}</small></dd></div>
        <div><dt>All-time low</dt><dd>{usd(m.atl?.usd)} {pct(m.atl_change_percentage?.usd)}<small>{m.atl_date?.usd ? new Date(m.atl_date.usd).toLocaleDateString("en-US", { dateStyle: "medium" }) : ""}</small></dd></div>
      </dl></section>
      <section className="as-card"><h2>Performance</h2><div className="as-perf">
        {([["1h", m.price_change_percentage_1h_in_currency?.usd], ["24h", m.price_change_percentage_24h], ["7d", m.price_change_percentage_7d], ["14d", m.price_change_percentage_14d], ["30d", m.price_change_percentage_30d], ["60d", m.price_change_percentage_60d], ["200d", m.price_change_percentage_200d], ["1y", m.price_change_percentage_1y]] as [string, number | undefined][]).map(([k, v]) => {
          const mx = 100; const w = v == null ? 0 : Math.min(50, (Math.abs(v) / mx) * 50);
          return <div key={k} className="as-perf-r"><span>{k}</span><div className="as-perf-t"><i className={v != null && v < 0 ? "down" : "up"} style={{ width: `${w}%`, [v != null && v < 0 ? "right" : "left"]: "50%" } as React.CSSProperties} /></div>{pct(v)}</div>; })}
      </div></section>
      <section className="as-card"><h2>Supply</h2><dl className="as-dl">
        <div><dt>Circulating</dt><dd>{num(m.circulating_supply)} {cand.symbol}</dd></div><div><dt>Total</dt><dd>{num(m.total_supply)}</dd></div><div><dt>Max</dt><dd>{m.max_supply ? num(m.max_supply) : "Uncapped"}</dd></div>
      </dl>{m.circulating_supply && (m.max_supply || m.total_supply) ? <><div className="as-supply"><i style={{ width: `${Math.min(100, m.circulating_supply / (m.max_supply || m.total_supply) * 100)}%` }} /></div><small className="as-muted">{(m.circulating_supply / (m.max_supply || m.total_supply) * 100).toFixed(1)}% of {m.max_supply ? "max" : "total"} supply circulating</small></> : null}</section>
      <section className="as-card"><h2>Sentiment &amp; community</h2>
        {coin.data?.sentiment_votes_up_percentage != null && <><div className="as-sent"><i style={{ width: `${coin.data.sentiment_votes_up_percentage}%` }} /></div><div className="as-range-l"><span className="as-up">{coin.data.sentiment_votes_up_percentage.toFixed(0)}% bullish</span><span className="as-down">{(100 - coin.data.sentiment_votes_up_percentage).toFixed(0)}% bearish</span></div></>}
        <dl className="as-dl"><div><dt>CoinGecko watchlists</dt><dd>{num(coin.data?.watchlist_portfolio_users)}</dd></div><div><dt>Telegram members</dt><dd>{num(com.telegram_channel_user_count)}</dd></div><div><dt>Reddit subscribers</dt><dd>{num(com.reddit_subscribers || null)}</dd></div></dl></section>
    </div>

    <div className="as-grid2 wide">
      <section className="as-card"><h2>Latest Canton news</h2>
        {news.length ? <ul className="as-news">{news.map((n) => <li key={n.url}><Link to="/app/intelligence/$slug" params={{ slug: feedSlug(n.title) }}><b>{n.title}</b><small>{n.host} · {n.published_at ? new Date(n.published_at).toLocaleDateString("en-US", { dateStyle: "medium" }) : ""}</small></Link></li>)}</ul>
          : <p className="as-muted">{feed.isLoading ? "Loading stories…" : "No Signal Feed stories mention this project yet."}</p>}
      </section>
      <section className="as-card"><h2>About</h2>
        <p className="as-about">{snap?.desc || strip(coin.data?.description?.en || "").slice(0, 600) || cand.connection || "Public token of a Canton registry project."}</p>
        {cand.connection && <p className="as-muted">Canton link: {cand.connection}{cand.source && <> · <a href={cand.source} target="_blank" rel="noreferrer">source ↗</a></>}</p>}
        <div className="as-links">
          {cand.pid && <a className="primary" href={`/app/project/${cand.pid}`}>Registry profile</a>}
          {snap?.showcase && <a href={`/app/research/${snap.showcase}`}>Showcase</a>}
          {links.map((l) => <a key={l.u} href={l.u} target="_blank" rel="noreferrer">{l.l} ↗</a>)}
        </div></section>
    </div>

    <section className="as-card"><h2>GitHub</h2>
      <div className="as-gh-k"><div><small>Stars (CoinGecko)</small><b>{num(dev.stars)}</b></div><div><small>Forks</small><b>{num(dev.forks)}</b></div><div><small>Commits · 4 weeks</small><b>{num(dev.commit_count_4_weeks)}</b></div><div><small>Merged PRs</small><b>{num(dev.pull_requests_merged)}</b></div><div><small>Contributors</small><b>{num(dev.pull_request_contributors)}</b></div><div><small>Closed / total issues</small><b>{dev.total_issues ? `${num(dev.closed_issues)} / ${num(dev.total_issues)}` : "—"}</b></div></div>
      {snap?.github.length ? snap.github.map((o) => <div key={o.login} className="as-gh-o">
        <a className="as-gh-h" href={o.url} target="_blank" rel="noreferrer">{o.avatar && <ResponsiveImage src={o.avatar} alt="" width={36} height={36} />}<b>{o.name || o.login}</b><small>@{o.login} · {num(o.public_repos)} repos · ★ {num(o.stars)} · {num(o.followers)} followers</small></a>
        <div className="as-repos">{o.repos.map((r) => <a key={r.u} href={r.u} target="_blank" rel="noreferrer"><b>{r.n}</b><p>{r.d || "No description."}</p><small>{r.l && <>{r.l} · </>}★ {num(r.s)} · ⑂ {num(r.f)}{r.p && <> · pushed {r.p}</>}</small></a>)}</div>
      </div>) : <p className="as-muted">No GitHub organisation is linked to this project in the Registry snapshot.</p>}
    </section>
  </div>;
}
