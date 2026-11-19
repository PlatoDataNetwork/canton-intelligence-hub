import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { TAChart, type Tick } from "@/cip-compare/TAChart";
import { allocatePurePlay, CC_ID } from "@/cip-compare/compare-math";

const T = "Canton Pure Play Index — CantonSignals";
const D = "Canton Pure Play index: 50% Canton Coin, 40% criteria-met Canton tokens, 10% equal weight across every listed pure play, with eligibility breakdown and methodology.";
export const Route = createFileRoute("/app/index-compare")({
  head: () => ({ meta: [{ title: T }, { name: "description", content: D }, { property: "og:title", content: T }, { property: "og:description", content: D }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: ComparePage,
});

type Row = { id: string; symbol: string; name: string; pid: string | null; weight: number; price: number | null; change24h: number | null; marketCap: number | null; volume: number | null };
type Variant = { series: { d: string; v: number }[]; level: number | null; rows: Row[]; excluded: { symbol: string; name: string; reason: string }[]; stats: { count: number; change24h: number; sinceBase: number | null; effectiveN: number; topNonCc: number; liquidity: number; annualVol: number | null } };
type Data = { generated: string; live: boolean; pure: Variant; extended: Variant; ticks?: Tick[] };

const pct = (v: number | null | undefined, d = 2) => (v == null || !Number.isFinite(v) ? "—" : `${v >= 0 ? "+" : ""}${v.toFixed(d)}%`);
const usd = (v: number | null) => (v == null ? "—" : v >= 1e9 ? `$${(v / 1e9).toFixed(2)}B` : v >= 1e6 ? `$${(v / 1e6).toFixed(1)}M` : v >= 1 ? `$${v.toLocaleString("en-US", { maximumFractionDigits: 2 })}` : `$${v.toPrecision(3)}`);
const tone = (v: number | null | undefined) => ((v ?? 0) >= 0 ? "text-[#22c55e]" : "text-[#ef4444]");

function ComparePage() {
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    let alive = true;
    const load = () => fetch("/api/public/cip-compare").then((r) => (r.ok ? r.json() : Promise.reject())).then((d) => alive && (setData(d), setErr(false))).catch(() => alive && setErr(true));
    load();
    const t = setInterval(load, 30_000);
    return () => { alive = false; clearInterval(t); };
  }, []);

  return (
    <div className="mx-auto max-w-6xl space-y-6 text-[var(--ink)] p-4 sm:p-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-widest text-[var(--blue)]">Canton Index family</p>
        <h1 className="mt-2 text-3xl! font-bold sm:text-4xl!">Canton Pure Play</h1>
        <p className="mt-2 max-w-3xl text-sm text-[var(--ink3)]">Canton tokens only: 50% Canton Coin, 40% split among tokens that meet the constituent criteria, 10% split equally across every listed Canton pure play. Prices refresh every 30 seconds. Modeled index, not holdings.</p>
      </header>
      {err && !data && <p className="text-sm text-[var(--ink3)]">Index prices could not be loaded. Retrying…</p>}
      {!data && !err && <div className="h-64 animate-pulse rounded-xl bg-[var(--panel2)]" />}
      {data && <>
        <IndexCard title="Canton Pure Play" sub="Canton tokens only" v={data.pure} />
        <Methodology />
        <Eligibility v={data.pure} />
        <section className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-5"><h2 className="mb-3 text-lg font-semibold">Technical chart</h2><TAChart series={{ pure: data.pure.series, extended: [] }} ticks={data.ticks ?? []} live={{ pure: data.pure.level, extended: null }} assets={data.pure.rows.map((r) => ({ id: r.id, symbol: r.symbol, name: r.name }))} /></section>
        <p className="text-xs text-[var(--ink3)]">Updated {new Date(data.generated).toLocaleTimeString()} {data.live ? "· live prices" : "· last daily close (live prices unavailable)"}</p>
      </>}
    </div>
  );
}

function IndexCard({ title, sub, v }: { title: string; sub: string; v: Variant }) {
  const prev = useRef<number | null>(null);
  const [dir, setDir] = useState<"up" | "down" | null>(null);
  useEffect(() => {
    if (v.level != null && prev.current != null && v.level !== prev.current) { setDir(v.level > prev.current ? "up" : "down"); const t = setTimeout(() => setDir(null), 1500); prev.current = v.level; return () => clearTimeout(t); }
    prev.current = v.level;
    return undefined;
  }, [v.level]);
  const color = dir ? (dir === "up" ? "text-[#22c55e]" : "text-[#ef4444]") : tone(v.stats.change24h);
  return (
    <section className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-5">
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="text-xs text-[var(--ink3)]">{sub}</p>
      <div className="mt-4 flex items-end gap-3">
        <span className={`text-4xl font-bold tabular-nums transition-colors duration-500 ${color}`}>{v.level?.toFixed(2) ?? "—"}</span>{dir && <span className={`pb-1 text-lg ${color}`}>{dir === "up" ? "▲" : "▼"}</span>}
        <span className={`pb-1 text-sm font-semibold tabular-nums ${tone(v.stats.change24h)}`}>{pct(v.stats.change24h)} 24H</span>
      </div>
      <p className="mt-1 text-xs text-[var(--ink3)]">{v.stats.count} constituents · {pct(v.stats.sinceBase)} since base</p>
    </section>
  );
}

function Methodology() {
  const parts: [string, string, string][] = [
    ["50%", "Canton Coin", "Fixed anchor weight, reset to 50% at every daily rebalance."],
    ["40%", "Criteria-met constituents", "Split equally among listed pure plays that pass the screen: reliable price, over $100K daily volume and over $1M market cap (Canton-native tokens are exempt from the market-cap test)."],
    ["10%", "Equal weight, every pure play", "Split equally across every listed Canton pure play, whether or not it passes the screen, so the whole Canton set is always represented."],
  ];
  return (
    <section className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-5">
      <h2 className="text-lg font-semibold">Methodology</h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">{parts.map(([w, t, d]) => <div key={t} className="rounded-lg border border-[var(--line)] p-4"><div className="text-3xl font-bold text-[var(--blue)] tabular-nums">{w}</div><div className="mt-1 font-semibold">{t}</div><p className="mt-1 text-xs text-[var(--ink3)]">{d}</p></div>)}</div>
      <div className="mt-4 space-y-2 text-sm text-[var(--ink3)]">
        <p><b className="text-[var(--ink)]">Rebalance.</b> Eligibility and weights are set once a day at midnight UTC; unit holdings then stay fixed until the next rebalance, so intraday weights drift with prices. If no token meets the criteria, the 40% sleeve joins the equal-weight sleeve.</p>
        <p><b className="text-[var(--ink)]">TTR follow model.</b> Between real price checks the displayed level moves with a small simulated tick that stays close to the last real value, then snaps back to the real calculated price every 15 seconds. Simulated ticks are display only; the chart and history store observed prices only.</p>
      </div>
    </section>
  );
}

function Eligibility({ v }: { v: Variant }) {
  const info = new Map<string, { symbol: string; name: string; reason?: string; change24h: number | null }>();
  v.rows.forEach((r) => info.set(r.id, { symbol: r.symbol, name: r.name, change24h: r.change24h }));
  v.excluded.forEach((e) => info.set(e.symbol, { symbol: e.symbol, name: e.name, reason: e.reason, change24h: null }));
  const eligible = new Set(v.rows.map((r) => r.id));
  const alloc = allocatePurePlay([CC_ID, ...[...info.keys()].filter((id) => id !== CC_ID)], eligible);
  const f = (x: number) => (x ? `${(x * 100).toFixed(2)}%` : "—");
  const met = alloc.filter((a) => a.id !== CC_ID && a.eligible).length;
  return (
    <section className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2"><h2 className="text-lg font-semibold">Eligibility breakdown</h2><span className="text-sm text-[var(--ink3)]">{met} of {alloc.length - 1} pure plays meet the criteria</span></div>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-xs uppercase text-[var(--ink3)]"><tr><th className="py-2 text-left!">Token</th><th className="text-left!">Criteria</th><th className="text-right!">CC 50%</th><th className="text-right!">Criteria 40%</th><th className="text-right!">Equal 10%</th><th className="text-right!">Target weight</th><th className="hidden text-right! sm:table-cell">24H</th></tr></thead>
          <tbody>{alloc.map((a) => { const i = info.get(a.id); return (
            <tr key={a.id} className="border-t border-[var(--line)]">
              <td className="py-2"><b>{i?.symbol ?? "CC"}</b> <span className="hidden text-xs text-[var(--ink3)] sm:inline">{i?.name ?? "Canton Coin"}</span></td>
              <td>{a.id === CC_ID ? <span className="text-xs text-[var(--ink3)]">Anchor</span> : a.eligible ? <span className="text-xs font-semibold text-[#22c55e]">✓ Met</span> : <span className="text-xs text-[#ef4444]" title={i?.reason}>✕ {i?.reason ?? "Not met"}</span>}</td>
              <td className="text-right tabular-nums">{f(a.cc)}</td><td className="text-right tabular-nums">{f(a.criteria)}</td><td className="text-right tabular-nums">{f(a.equal)}</td>
              <td className="text-right font-semibold tabular-nums">{f(a.total)}</td>
              <td className={`hidden text-right tabular-nums sm:table-cell ${tone(i?.change24h)}`}>{pct(i?.change24h)}</td>
            </tr>); })}</tbody>
        </table>
      </div>
    </section>
  );
}
