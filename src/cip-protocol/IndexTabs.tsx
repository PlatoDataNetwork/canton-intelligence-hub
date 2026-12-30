import { startedOn } from "./start-date";
import type React from "react";
import { Link } from "@tanstack/react-router";
import { CANDIDATES } from "@/research/cip-basket";
import type { LiveConstituent } from "./useLiveCip";

const UP = "var(--chart-up, #e6ff6a)", DOWN = "var(--chart-down, #ef4444)";
const pct = (n?: number | null, signed = true) => (n == null || !Number.isFinite(n) ? "—" : `${signed && n >= 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toFixed(2)}%`);
const tone = (n?: number | null) => (n == null || !Number.isFinite(n) ? undefined : n >= 0 ? UP : DOWN);
const price = (p?: number | null) => (p == null ? "—" : `$${p.toLocaleString("en-US", { maximumSignificantDigits: p < 1 ? 4 : 6 })}`);
const held = (cs: LiveConstituent[]) => cs.filter((c) => !c.excluded && (c.weight ?? c.target ?? 0) > 0);

function Stat({ label, value, color, sub }: { label: string; value: string; color?: string | undefined; sub?: string | undefined }) {
  return <div className="rounded-xl border border-border/60 bg-card p-4"><p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p><p className="mt-2 text-2xl font-bold tabular-nums" style={color ? { color } : undefined}>{value}</p>{sub && <p className="mt-1 text-xs text-muted-foreground">{sub}</p>}</div>;
}
function Head({ kicker, title, text }: { kicker: string; title: string; text: string }) {
  return <div className="mb-6 max-w-3xl"><p className="text-xs font-semibold text-primary">{kicker}</p><h2 className="mt-2 text-2xl font-bold sm:text-3xl">{title}</h2><p className="mt-3 text-sm text-muted-foreground">{text}</p></div>;
}
const Empty = () => <div className="h-40 animate-pulse rounded-xl border border-border/60 bg-muted/30" />;

const assetId = (sym: string) => CANDIDATES.find((c) => c.symbol === sym)?.id;
function assetLink(sym: string, label: React.ReactNode, cls = "hover:underline") { const id = assetId(sym); return id ? <Link to="/asset/$id" params={{ id }} className={cls}>{label}</Link> : label; }

export function FundamentalsTab({ constituents }: { constituents: LiveConstituent[] }) {
  const h = held(constituents);
  const out = constituents.filter((c) => c.excluded);
  if (!h.length) return <Empty />;
  const cc = h.find((c) => c.symbol === "CC");
  const native = h.filter((c) => c.native).length;
  const drift = h.map((c) => Math.abs((c.weight ?? 0) - (c.target ?? 0)));
  const maxDrift = Math.max(...drift);
  const hhi = h.reduce((s, c) => s + (c.weight ?? 0) ** 2, 0);
  return <section>
    <Head kicker="Fundamentals" title="What the basket is made of." text="Structure of the live basket: classes, target versus live weights, drift since the last reset and screening status. Weights are reference weights, not verified custody." />
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Stat label="Held constituents" value={String(h.length)} sub={`${out.length} screened out`} />
      <Stat label="Canton-native" value={`${native} / ${h.length}`} sub="Rest from the Project Registry" />
      <Stat label="CC live weight" value={pct((cc?.weight ?? 0) * 100, false)} sub="Target 50.00%" />
      <Stat label="Concentration (HHI)" value={hhi.toFixed(3)} sub={`Effective holdings ≈ ${(1 / hhi).toFixed(1)} · max drift ${pct(maxDrift * 100, false)}`} />
    </div>
    <div className="mt-6 overflow-x-auto rounded-xl border border-border/60">
      <table className="w-full min-w-[720px] text-sm">
        <thead className="bg-muted/40 text-[11px] uppercase tracking-wide text-muted-foreground"><tr><th className="px-4 py-3 text-left!">Name</th><th className="px-4 py-3 text-left!">Symbol</th><th className="px-4 py-3 text-left!">Class</th><th className="px-4 py-3 text-right!">Price</th><th className="px-4 py-3 text-right!">Units</th><th className="px-4 py-3 text-right!">Target</th><th className="px-4 py-3 text-right!">Live</th><th className="px-4 py-3 text-right!">Drift</th></tr></thead>
        <tbody>{h.map((c) => { const d = ((c.weight ?? 0) - (c.target ?? 0)) * 100; return <tr key={c.symbol} className="border-t border-border/60"><td className="px-4 py-2.5">{assetLink(c.symbol, c.name ?? c.symbol)}</td><td className="px-4 py-2.5 font-semibold text-primary">{c.symbol}</td><td className="px-4 py-2.5 text-muted-foreground">{c.native ? "Canton native" : "Registry"}</td><td className="px-4 py-2.5 text-right tabular-nums">{price(c.price)}</td><td className="px-4 py-2.5 text-right tabular-nums">{c.units != null ? c.units.toLocaleString("en-US", { maximumSignificantDigits: 6 }) : "—"}</td><td className="px-4 py-2.5 text-right tabular-nums">{pct((c.target ?? 0) * 100, false)}</td><td className="px-4 py-2.5 text-right tabular-nums">{pct((c.weight ?? 0) * 100, false)}</td><td className="px-4 py-2.5 text-right tabular-nums" style={{ color: tone(d) }}>{pct(d)}</td></tr>; })}</tbody>
      </table>
    </div>
    {out.length > 0 && <div className="mt-6 rounded-xl border border-border/60 bg-card p-4"><p className="text-sm font-semibold">Screened out</p><ul className="mt-3 grid gap-2 text-sm sm:grid-cols-2">{out.map((c) => <li key={c.symbol} className="flex justify-between gap-3"><span className="font-semibold">{c.symbol}</span><span className="text-right text-muted-foreground">{c.excluded}</span></li>)}</ul></div>}
  </section>;
}

export function PerformanceTab({ constituents, level }: { constituents: LiveConstituent[]; level: number | null }) {
  const h = held(constituents);
  if (!h.length) return <Empty />;
  const cip = level != null ? (level / 1000 - 1) * 100 : null;
  const cc = h.find((c) => c.symbol === "CC")?.changeSinceInception ?? null;
  const up = h.filter((c) => (c.change24h ?? 0) > 0).length;
  const ranked = [...h].sort((a, b) => (b.changeSinceInception ?? -1e9) - (a.changeSinceInception ?? -1e9));
  const best = ranked.slice(0, 5), worst = ranked.slice(-5).reverse();
  const contrib = (c: LiveConstituent) => (c.changeSinceInception == null ? null : (c.target ?? 0) * c.changeSinceInception);
  const List = ({ title, rows }: { title: string; rows: LiveConstituent[] }) => <div className="rounded-xl border border-border/60 bg-card p-4"><p className="text-sm font-semibold">{title}</p><ul className="mt-3 space-y-2 text-sm">{rows.map((c) => <li key={c.symbol} className="flex justify-between"><span><span className="font-semibold">{c.symbol}</span> <span className="text-muted-foreground">{c.name}</span></span><span className="tabular-nums" style={{ color: tone(c.changeSinceInception) }}>{pct(c.changeSinceInception)}</span></li>)}</ul></div>;
  return <section>
    <Head kicker="Performance" title="How the index and its holdings are doing." text={`Returns since the ${startedOn()} inception and over the last 24 hours, from live prices. Constituent returns are each token's own price change, not reconstructed CIPX history.`} />
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Stat label="CIPX since inception" value={pct(cip)} color={tone(cip)} sub={level != null ? `Level ${level.toFixed(2)} · base 1,000` : undefined} />
      <Stat label="CC since inception" value={pct(cc)} color={tone(cc)} sub="Holding only Canton Coin" />
      <Stat label="CIPX vs CC only" value={cip != null && cc != null ? pct(cip - cc) : "—"} color={cip != null && cc != null ? tone(cip - cc) : undefined} sub="Diversification effect" />
      <Stat label="Breadth 24h" value={`${up} ▲ / ${h.length - up} ▼`} sub={`${((up / h.length) * 100).toFixed(0)}% of holdings up`} />
    </div>
    <div className="mt-6 grid gap-4 md:grid-cols-2"><List title="Best since inception" rows={best} /><List title="Worst since inception" rows={worst} /></div>
    <div className="mt-6 overflow-x-auto rounded-xl border border-border/60">
      <table className="w-full min-w-[640px] text-sm">
        <thead className="bg-muted/40 text-[11px] uppercase tracking-wide text-muted-foreground"><tr><th className="px-4 py-3 text-left!">Token</th><th className="px-4 py-3 text-right!">Price</th><th className="px-4 py-3 text-right!">24h</th><th className="px-4 py-3 text-right!">Since inception</th><th className="px-4 py-3 text-right!">Index contribution</th></tr></thead>
        <tbody>{ranked.map((c) => { const k = contrib(c); return <tr key={c.symbol} className="border-t border-border/60"><td className="px-4 py-2.5">{assetLink(c.symbol, <><span className="font-semibold text-primary">{c.symbol}</span> <span className="text-muted-foreground">{c.name}</span></>)}</td><td className="px-4 py-2.5 text-right tabular-nums">{price(c.price)}</td><td className="px-4 py-2.5 text-right tabular-nums" style={{ color: tone(c.change24h) }}>{pct(c.change24h)}</td><td className="px-4 py-2.5 text-right tabular-nums" style={{ color: tone(c.changeSinceInception) }}>{pct(c.changeSinceInception)}</td><td className="px-4 py-2.5 text-right tabular-nums" style={{ color: tone(k) }}>{k == null ? "—" : `${k >= 0 ? "+" : "−"}${Math.abs(k * 10).toFixed(2)} pts`}</td></tr>; })}</tbody>
      </table>
    </div>
    <p className="mt-3 text-[11px] text-muted-foreground">Index contribution ≈ target weight × token return × 1,000 base points; daily resets make this an approximation.</p>
  </section>;
}
