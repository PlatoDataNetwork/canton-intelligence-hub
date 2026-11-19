import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";

const T = "Canton Pure Play vs Extended Play Index — CantonSignals";
const D = "Compare the Canton Pure Play index (Canton-built tokens only) with the Canton Extended Play index (every identified CIP token): levels, weights, concentration and liquidity.";
export const Route = createFileRoute("/app/index-compare")({
  head: () => ({ meta: [{ title: T }, { name: "description", content: D }, { property: "og:title", content: T }, { property: "og:description", content: D }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: ComparePage,
});

type Row = { id: string; symbol: string; name: string; pid: string | null; weight: number; price: number | null; change24h: number | null; marketCap: number | null; volume: number | null };
type Variant = { series: { d: string; v: number }[]; level: number | null; rows: Row[]; excluded: { symbol: string; name: string; reason: string }[]; stats: { count: number; change24h: number; sinceBase: number | null; effectiveN: number; topNonCc: number; liquidity: number; annualVol: number | null } };
type Data = { generated: string; live: boolean; pure: Variant; extended: Variant };

const pct = (v: number | null | undefined, d = 2) => (v == null || !Number.isFinite(v) ? "—" : `${v >= 0 ? "+" : ""}${v.toFixed(d)}%`);
const usd = (v: number | null) => (v == null ? "—" : v >= 1e9 ? `$${(v / 1e9).toFixed(2)}B` : v >= 1e6 ? `$${(v / 1e6).toFixed(1)}M` : v >= 1 ? `$${v.toLocaleString("en-US", { maximumFractionDigits: 2 })}` : `$${v.toPrecision(3)}`);
const tone = (v: number | null | undefined) => ((v ?? 0) >= 0 ? "text-emerald-500" : "text-[var(--blue)]");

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
        <h1 className="mt-2 text-3xl! font-bold sm:text-4xl!">Pure Play vs Extended Play</h1>
        <p className="mt-2 max-w-3xl text-sm text-[var(--ink3)]">Two indexes on the same rules as the <Link to="/app/index" className="underline">Canton Index</Link>: Canton Coin fixed at 50%, the rest split equally among tokens with a reliable price, over $100K daily volume and (for non-Canton tokens) over $1M market cap. Rebalanced daily at midnight UTC, base 1,000. Prices refresh every 30 seconds. Modeled indexes, not holdings.</p>
      </header>
      {err && !data && <p className="text-sm text-[var(--ink3)]">Index prices could not be loaded. Retrying…</p>}
      {!data && !err && <div className="h-64 animate-pulse rounded-xl bg-[var(--panel2)]" />}
      {data && <>
        <div className="grid gap-4 md:grid-cols-2">
          <IndexCard title="Canton Pure Play" sub="Only Canton-built tokens" v={data.pure} />
          <IndexCard title="Canton Extended Play" sub="All identified tokens in the Canton Index" v={data.extended} />
        </div>
        <Analytics a={data.pure} b={data.extended} />
        <Chart a={data.pure} b={data.extended} />
        <div className="grid gap-4 lg:grid-cols-2">
          <Holdings title="Pure Play constituents" v={data.pure} />
          <Holdings title="Extended Play constituents" v={data.extended} />
        </div>
        <p className="text-xs text-[var(--ink3)]">Updated {new Date(data.generated).toLocaleTimeString()} {data.live ? "· live prices" : "· last daily close (live prices unavailable)"}</p>
      </>}
    </div>
  );
}

function IndexCard({ title, sub, v }: { title: string; sub: string; v: Variant }) {
  return (
    <section className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-5">
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="text-xs text-[var(--ink3)]">{sub}</p>
      <div className="mt-4 flex items-end gap-3">
        <span className="text-4xl font-bold tabular-nums">{v.level?.toFixed(2) ?? "—"}</span>
        <span className={`pb-1 text-sm font-semibold tabular-nums ${tone(v.stats.change24h)}`}>{pct(v.stats.change24h)} 24H</span>
      </div>
      <p className="mt-1 text-xs text-[var(--ink3)]">{v.stats.count} constituents · {pct(v.stats.sinceBase)} since base</p>
    </section>
  );
}

function Analytics({ a, b }: { a: Variant; b: Variant }) {
  const rows: [string, string, string, string][] = [
    ["Index level", a.level?.toFixed(2) ?? "—", b.level?.toFixed(2) ?? "—", "Base 1,000 on the first daily rebalance"],
    ["24H change (weighted)", pct(a.stats.change24h), pct(b.stats.change24h), "Sum of each weight × that token's 24H move"],
    ["Since base", pct(a.stats.sinceBase), pct(b.stats.sinceBase), "Observed since the first stored daily snapshot"],
    ["Constituents", String(a.stats.count), String(b.stats.count), "Tokens passing the rules at the last rebalance"],
    ["Effective holdings", a.stats.effectiveN.toFixed(1), b.stats.effectiveN.toFixed(1), "1 ÷ sum of squared weights — higher means more diversified"],
    ["Largest non-CC weight", pct(a.stats.topNonCc * 100).replace("+", ""), pct(b.stats.topNonCc * 100).replace("+", ""), "Single-token concentration outside Canton Coin"],
    ["Constituent 24H volume", usd(a.stats.liquidity), usd(b.stats.liquidity), "Combined trading volume of the basket"],
    ["Annualised volatility", a.stats.annualVol == null ? "Needs more days" : `${a.stats.annualVol.toFixed(1)}%`, b.stats.annualVol == null ? "Needs more days" : `${b.stats.annualVol.toFixed(1)}%`, "From daily closes; meaningful after a few weeks"],
  ];
  const spread = a.level && b.level ? (a.level / b.level - 1) * 100 : null;
  return (
    <section className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold">Comparison analytics</h2>
        <span className="text-sm">Pure vs Extended spread: <b className={`tabular-nums ${tone(spread)}`}>{pct(spread)}</b></span>
      </div>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-xs uppercase text-[var(--ink3)]"><tr><th className="py-2">Metric</th><th>Pure Play</th><th>Extended Play</th><th className="hidden sm:table-cell">What it means</th></tr></thead>
          <tbody>{rows.map(([k, x, y, n]) => <tr key={k} className="border-t border-[var(--line)]"><td className="py-2 font-medium">{k}</td><td className="tabular-nums">{x}</td><td className="tabular-nums">{y}</td><td className="hidden text-xs text-[var(--ink3)] sm:table-cell">{n}</td></tr>)}</tbody>
        </table>
      </div>
    </section>
  );
}

function Chart({ a, b }: { a: Variant; b: Variant }) {
  const pts = (v: Variant) => [...v.series, ...(v.level ? [{ d: "now", v: v.level }] : [])];
  const A = pts(a), B = pts(b), all = [...A, ...B].map((p) => p.v);
  const lo = Math.min(...all) * 0.995, hi = Math.max(...all) * 1.005, n = Math.max(A.length, B.length) - 1 || 1;
  const path = (s: { v: number }[]) => s.map((p, i) => `${i ? "L" : "M"}${(i / n) * 600},${200 - ((p.v - lo) / (hi - lo || 1)) * 190}`).join(" ");
  return (
    <section className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-5">
      <h2 className="text-lg font-semibold">Index levels</h2>
      <p className="text-xs text-[var(--ink3)]">Daily rebalance closes plus the current live mark. History grows by one point each midnight UTC.</p>
      <svg viewBox="0 0 600 210" className="mt-3 h-52 w-full" preserveAspectRatio="none">
        <path d={path(B)} fill="none" stroke="currentColor" strokeWidth="2" className="text-[var(--ink3)]" vectorEffect="non-scaling-stroke" />
        <path d={path(A)} fill="none" stroke="currentColor" strokeWidth="2.5" className="text-[var(--blue)]" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="flex gap-4 text-xs"><span className="text-[var(--blue)]">● Pure Play</span><span className="text-[var(--ink3)]">● Extended Play</span></div>
    </section>
  );
}

function Holdings({ title, v }: { title: string; v: Variant }) {
  return (
    <section className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-5">
      <h2 className="text-lg font-semibold">{title}</h2>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-xs uppercase text-[var(--ink3)]"><tr><th className="py-2">Token</th><th className="text-right">Weight</th><th className="text-right">Price</th><th className="text-right">24H</th></tr></thead>
          <tbody>{v.rows.map((r) => <tr key={r.id} className="border-t border-[var(--line)]"><td className="py-2"><b>{r.symbol}</b> <span className="text-xs text-[var(--ink3)]">{r.name}</span></td><td className="text-right tabular-nums">{(r.weight * 100).toFixed(2)}%</td><td className="text-right tabular-nums">{usd(r.price)}</td><td className={`text-right tabular-nums ${tone(r.change24h)}`}>{pct(r.change24h)}</td></tr>)}</tbody>
        </table>
      </div>
      {v.excluded.length > 0 && <details className="mt-3 text-xs text-[var(--ink3)]"><summary className="cursor-pointer">{v.excluded.length} screened out</summary><ul className="mt-2 space-y-1">{v.excluded.map((e) => <li key={e.symbol}><b>{e.symbol}</b> — {e.reason}</li>)}</ul></details>}
    </section>
  );
}
