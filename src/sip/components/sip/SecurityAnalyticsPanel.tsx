// @ts-nocheck — imported CIP code, kept close to the source project.
// Security-specific analytics for the CIP Stack tabs. Each mode renders a
// different lens (Valuation / Income / Capital Structure / Risk) and branches
// its content by instrument type — BTC, MSTR common, or a preferred series.
//
// All numbers are model-derived from canonical May-1-2026 baselines plus
// live prices and clearly labelled as illustrative.
import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  Cell,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent } from "@/sip/components/ui/card";
import { Slider } from "@/sip/components/ui/slider";
import { Input } from "@/sip/components/ui/input";
import { Badge } from "@/sip/components/ui/badge";
import {
  SIP_INDEX_INCEPTION_BASELINE,
  SIP_INDEX_INCEPTION_LABEL,
} from "@/sip/lib/sipIndex";
import { SIP_ANNUAL_YIELDS } from "@/sip/lib/sipYields";
import { chartTooltipText } from "@/cip-protocol/chartTheme";

export type SecurityAnalyticsMode = "valuation" | "income" | "capital" | "risk";

type InstrumentKind = "btc" | "common" | "preferred";

const TICKER_COLORS: Record<string, string> = {
  BTC: "#f7931a",
  MSTR: "#3b82f6",
  STRC: "#e6ff6a",
  STRD: "#a855f7",
  STRK: "#ec4899",
  STRF: "#f59e0b",
};

interface PreferredMeta {
  par: number;
  coupon: number;     // stated annual rate (0.10 = 10%)
  variable: boolean;  // STRC has a variable reset
  series: string;
  callable: boolean;
}

const PREFERRED_META: Record<string, PreferredMeta> = {
  STRC: { par: 100, coupon: 0.1159, variable: true, series: "Variable-rate Stretch", callable: true },
  STRD: { par: 100, coupon: 0.1000, variable: false, series: "10% Perpetual Stride", callable: true },
  STRK: { par: 100, coupon: 0.0800, variable: false, series: "8% Perpetual Strike", callable: true },
  STRF: { par: 100, coupon: 0.1000, variable: false, series: "10% Perpetual Strife", callable: true },
};

// Rough MSTR balance-sheet snapshot (model anchor — adjustable via sliders).
const MSTR_DEFAULTS = {
  btcHoldings: 632_457,        // BTC on balance sheet (model)
  dilutedShares: 295_000_000,  // diluted common
  convertibleDebt: 8_200_000_000,
  prefOutstanding: 5_400_000_000,
};

const BTC_DEFAULTS = {
  circulatingSupply: 19_900_000,
  cap: 21_000_000,
  nextHalving: "2028-04",
  blockReward: 3.125,
};

function kindOf(ticker: string): InstrumentKind {
  if (ticker === "BTC") return "btc";
  if (ticker === "MSTR") return "common";
  return "preferred";
}

const fmtUsd = (v: number, d = 2) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  }).format(v);
const fmtNum = (v: number, d = 2) =>
  v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
const fmtPct = (v: number, d = 2) =>
  `${v >= 0 ? "+" : ""}${v.toFixed(d)}%`;

interface Props {
  mode: SecurityAnalyticsMode;
  ticker: string;
  livePrice: number | null;
  liveBtcPrice: number | null;
}

export default function SecurityAnalyticsPanel({
  mode, ticker, livePrice, liveBtcPrice,
}: Props) {
  const kind = kindOf(ticker);
  const color = TICKER_COLORS[ticker] ?? "var(--primary)";
  const base = SIP_INDEX_INCEPTION_BASELINE[ticker] ?? livePrice ?? 1;
  const price = typeof livePrice === "number" && livePrice > 0 ? livePrice : base;
  const btcPrice = typeof liveBtcPrice === "number" && liveBtcPrice > 0
    ? liveBtcPrice
    : SIP_INDEX_INCEPTION_BASELINE.BTC;

  if (mode === "valuation")
    return <Valuation {...{ ticker, kind, color, price, base, btcPrice }} />;
  if (mode === "income")
    return <Income {...{ ticker, kind, color, price, base }} />;
  if (mode === "capital")
    return <Capital {...{ ticker, kind, color, price, base, btcPrice }} />;
  return <Risk {...{ ticker, kind, color, price, base }} />;
}

// ============================ Shell ============================

function PanelShell({
  title, subtitle, badge, children, footnote,
}: {
  title: string;
  subtitle: string;
  badge?: string;
  children: React.ReactNode;
  footnote?: string;
}) {
  return (
    <Card className="border-border/60">
      <CardContent className="space-y-5 p-5 sm:p-6">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-foreground">{title}</h3>
            <p className="mt-1 text-xs text-muted-foreground">{subtitle}</p>
          </div>
          {badge && (
            <Badge variant="outline" className="border-primary/40 text-[10px] uppercase tracking-wider text-primary">
              {badge}
            </Badge>
          )}
        </header>
        {children}
        {footnote && (
          <p className="border-t border-border pt-3 text-[11px] italic text-muted-foreground">
            {footnote}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function Stat({
  label, value, sub, tone,
}: {
  label: string; value: string; sub?: string; tone?: "pos" | "neg" | "muted";
}) {
  const t =
    tone === "pos" ? "text-emerald-500"
      : tone === "neg" ? "text-red-500"
      : tone === "muted" ? "text-muted-foreground" : "text-foreground";
  return (
    <div className="rounded-md border border-border bg-background/40 p-3">
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className={`mt-0.5 text-base font-semibold tabular-nums notranslate ${t}`}>{value}</div>
      {sub && <div className="mt-0.5 text-[10px] text-muted-foreground tabular-nums">{sub}</div>}
    </div>
  );
}

function Slim({
  label, value, hint, onChange, min, max, step,
}: {
  label: string; value: number; hint?: string;
  onChange: (v: number) => void; min: number; max: number; step: number;
}) {
  return (
    <div className="space-y-2 rounded-lg border border-border bg-muted/20 p-3">
      <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-muted-foreground">
        <span>{label}</span>
        <span className="tabular-nums text-foreground">{value.toLocaleString()}</span>
      </div>
      <Slider value={[value]} min={min} max={max} step={step} onValueChange={(v) => onChange(v[0])} />
      <Input
        type="number"
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value) || 0)}
        className="h-7 text-xs tabular-nums"
      />
      {hint && <p className="text-[10px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

// ============================ Valuation ============================

function Valuation({ ticker, kind, color, price, base, btcPrice }: any) {
  if (kind === "btc") {
    const [supply, setSupply] = useState(BTC_DEFAULTS.circulatingSupply);
    const cap = price * supply;
    const fdv = price * BTC_DEFAULTS.cap;
    const sinceBase = (price / base - 1) * 100;
    return (
      <PanelShell
        title="BTC · Network Valuation"
        subtitle={`Spot-driven valuation of the Bitcoin network. Inception ${SIP_INDEX_INCEPTION_LABEL} baseline = ${fmtUsd(base, 0)}.`}
        badge="Reserve Asset"
        footnote="Realized-cap, MVRV and NVT proxies require historical chain data — shown here as model-derived placeholders relative to spot."
      >
        <div className="grid gap-2 sm:grid-cols-4">
          <Stat label="Spot" value={fmtUsd(price, 0)} sub={`vs base ${fmtPct(sinceBase)}`} tone={sinceBase >= 0 ? "pos" : "neg"} />
          <Stat label="Market Cap" value={fmtUsd(cap / 1e9, 1) + "B"} sub={`${(supply / 1e6).toFixed(2)}M circulating`} />
          <Stat label="FDV @ 21M" value={fmtUsd(fdv / 1e9, 1) + "B"} sub="Hard-cap valuation" />
          <Stat label="Scarcity" value={`${((supply / BTC_DEFAULTS.cap) * 100).toFixed(2)}%`} sub="of 21M mined" />
        </div>
        <Slim label="Circulating supply" value={supply} min={19_500_000} max={20_500_000} step={50_000} onChange={setSupply} hint="Model input — actual minted supply." />
        <ValuationLadder ticker={ticker} color={color} price={price} base={base} />
      </PanelShell>
    );
  }

  if (kind === "common") {
    const [btcHoldings, setBtcHoldings] = useState(MSTR_DEFAULTS.btcHoldings);
    const [shares, setShares] = useState(MSTR_DEFAULTS.dilutedShares);
    const navUsd = btcHoldings * btcPrice;
    const navPerShare = navUsd / shares;
    const mcap = price * shares;
    const mNav = price / navPerShare;
    const premiumPct = (mNav - 1) * 100;
    const btcPerShare = btcHoldings / shares;
    return (
      <PanelShell
        title="MSTR · NAV & mNAV Premium"
        subtitle="Strategy Inc. valued as a Bitcoin-treasury vehicle: market cap vs the dollar value of BTC on the balance sheet."
        badge="Bitcoin Treasury Equity"
        footnote="mNAV (multiple of NAV) is the canonical premium framework — values >1.0 mean the equity trades above the underlying BTC, <1.0 means a discount."
      >
        <div className="grid gap-2 sm:grid-cols-4">
          <Stat label="MSTR Price" value={fmtUsd(price)} />
          <Stat label="NAV / Share" value={fmtUsd(navPerShare)} sub={`${fmtNum(btcPerShare * 1000, 4)} BTC / 1K sh`} />
          <Stat label="mNAV" value={mNav.toFixed(2) + "x"} tone={mNav >= 1 ? "pos" : "neg"} sub={`premium ${fmtPct(premiumPct)}`} />
          <Stat label="Market Cap" value={fmtUsd(mcap / 1e9, 2) + "B"} sub={`NAV ${fmtUsd(navUsd / 1e9, 2)}B`} />
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <Slim label="BTC holdings" value={btcHoldings} min={400_000} max={1_000_000} step={1_000} onChange={setBtcHoldings} hint="BTC on balance sheet (model)" />
          <Slim label="Diluted shares" value={shares} min={200_000_000} max={400_000_000} step={1_000_000} onChange={setShares} hint="Diluted share count (model)" />
        </div>
        <PremiumCurve color={color} price={price} navPerShare={navPerShare} />
      </PanelShell>
    );
  }

  // preferred
  const meta = PREFERRED_META[ticker];
  const par = meta?.par ?? 100;
  const coupon = SIP_ANNUAL_YIELDS[ticker] ?? meta?.coupon ?? 0;
  const annualCash = par * coupon;
  const currentYield = annualCash / price;
  const parPremium = (price / par - 1) * 100;
  return (
    <PanelShell
      title={`${ticker} · Preferred Valuation`}
      subtitle={`${meta?.series ?? "Series A Preferred"} · par ${fmtUsd(par)} · stated coupon ${(coupon * 100).toFixed(2)}%${meta?.variable ? " (variable)" : ""}.`}
      badge={meta?.variable ? "Variable Rate" : "Fixed Rate"}
      footnote="Preferreds are valued primarily on the current yield vs comparable senior debt; capital appreciation is bounded by the call price."
    >
      <div className="grid gap-2 sm:grid-cols-4">
        <Stat label="Last Price" value={fmtUsd(price)} sub={`par ${fmtUsd(par)}`} />
        <Stat label="Annual Cash" value={fmtUsd(annualCash)} sub={`per ${fmtUsd(par)} par`} />
        <Stat label="Current Yield" value={`${(currentYield * 100).toFixed(2)}%`} tone="pos" />
        <Stat label="Premium to Par" value={fmtPct(parPremium)} tone={parPremium >= 0 ? "pos" : "neg"} sub={meta?.callable ? "callable" : "non-callable"} />
      </div>
      <YieldVsPriceCurve coupon={coupon} par={par} price={price} color={color} />
    </PanelShell>
  );
}

function ValuationLadder({ ticker, color, price, base }: any) {
  const rows = useMemo(() => {
    const mults = [0.5, 0.75, 1.0, 1.25, 1.5, 2.0, 3.0];
    return mults.map((m) => ({
      label: `${m.toFixed(2)}x base`,
      value: base * m,
      delta: ((base * m) / price - 1) * 100,
    }));
  }, [price, base]);
  return (
    <div className="h-[240px] w-full overflow-hidden rounded-xl border border-border bg-gradient-to-br from-card via-card to-primary/5 p-3">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} opacity={0.4} />
          <XAxis dataKey="label" tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} tickFormatter={(v: number) => `$${(v / 1000).toFixed(0)}K`} axisLine={false} tickLine={false} width={56} />
          <Tooltip itemStyle={chartTooltipText} labelStyle={chartTooltipText}  contentStyle={{ backgroundColor: "var(--popover)", border: "1px solid var(--border)", borderRadius: "0.5rem", fontSize: 12 }} formatter={(v: number, _n, p: any) => [`${fmtUsd(v, 0)} (${fmtPct(p.payload.delta)})`, "Level"]} />
          <ReferenceLine y={price} stroke={color} strokeDasharray="4 4" label={{ value: "Spot", fill: color, fontSize: 10, position: "right" }} />
          <Bar dataKey="value" radius={[6, 6, 0, 0]} fill={color} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function PremiumCurve({ color, price, navPerShare }: { color: string; price: number; navPerShare: number }) {
  const data = useMemo(() => {
    const out: Array<{ nav: number; mnav: number; price: number }> = [];
    for (let nav = navPerShare * 0.5; nav <= navPerShare * 2; nav += navPerShare * 0.05) {
      out.push({
        nav: Number(nav.toFixed(2)),
        mnav: Number((price / nav).toFixed(3)),
        price,
      });
    }
    return out;
  }, [navPerShare, price]);
  return (
    <div className="h-[240px] w-full overflow-hidden rounded-xl border border-border bg-gradient-to-br from-card via-card to-primary/5 p-3">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} opacity={0.4} />
          <XAxis dataKey="nav" tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} tickFormatter={(v: number) => `$${v.toFixed(0)}`} />
          <YAxis tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} tickFormatter={(v: number) => `${v.toFixed(2)}x`} />
          <Tooltip itemStyle={chartTooltipText} labelStyle={chartTooltipText}  contentStyle={{ backgroundColor: "var(--popover)", border: "1px solid var(--border)", borderRadius: "0.5rem", fontSize: 12 }} labelFormatter={(v: number) => `NAV/sh ${fmtUsd(v)}`} formatter={(v: number) => [`${v.toFixed(2)}x`, "mNAV"]} />
          <ReferenceLine y={1} stroke="var(--muted-foreground)" strokeDasharray="2 4" />
          <ReferenceLine x={navPerShare} stroke={color} strokeDasharray="4 4" />
          <Line type="monotone" dataKey="mnav" stroke={color} strokeWidth={2} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

function YieldVsPriceCurve({ coupon, par, price, color }: { coupon: number; par: number; price: number; color: string }) {
  const data = useMemo(() => {
    const out: Array<{ p: number; y: number }> = [];
    for (let p = par * 0.5; p <= par * 1.4; p += par * 0.02) {
      out.push({ p: Number(p.toFixed(2)), y: Number((((coupon * par) / p) * 100).toFixed(3)) });
    }
    return out;
  }, [coupon, par]);
  return (
    <div className="h-[260px] w-full overflow-hidden rounded-xl border border-border bg-gradient-to-br from-card via-card to-primary/5 p-3">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} opacity={0.4} />
          <XAxis dataKey="p" tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} tickFormatter={(v: number) => `$${v.toFixed(0)}`} />
          <YAxis tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} tickFormatter={(v: number) => `${v.toFixed(1)}%`} />
          <Tooltip itemStyle={chartTooltipText} labelStyle={chartTooltipText}  contentStyle={{ backgroundColor: "var(--popover)", border: "1px solid var(--border)", borderRadius: "0.5rem", fontSize: 12 }} labelFormatter={(v: number) => `Price ${fmtUsd(v)}`} formatter={(v: number) => [`${v.toFixed(2)}%`, "Current Yield"]} />
          <ReferenceLine x={par} stroke="var(--muted-foreground)" strokeDasharray="2 4" label={{ value: "Par", fill: "var(--muted-foreground)", fontSize: 10, position: "top" }} />
          <ReferenceLine x={price} stroke={color} strokeDasharray="4 4" label={{ value: "Live", fill: color, fontSize: 10, position: "top" }} />
          <Line type="monotone" dataKey="y" stroke={color} strokeWidth={2} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

// ============================ Income ============================

function Income({ ticker, kind, color, price, base }: any) {
  if (kind === "preferred") {
    const meta = PREFERRED_META[ticker];
    const par = meta?.par ?? 100;
    const coupon = SIP_ANNUAL_YIELDS[ticker] ?? meta?.coupon ?? 0;
    const [shares, setShares] = useState(1000);
    const annualCash = par * coupon * shares;
    const quarterly = annualCash / 4;
    const currentYield = (coupon * par) / price;
    return (
      <PanelShell
        title={`${ticker} · Income & Coupon`}
        subtitle={`Stated coupon ${(coupon * 100).toFixed(2)}% on ${fmtUsd(par)} par${meta?.variable ? " · resets periodically" : " · perpetual"}.`}
        badge="Yield Vehicle"
        footnote="Coupon coverage depends on issuer cash flow; preferreds are senior to common but junior to debt."
      >
        <div className="grid gap-2 sm:grid-cols-4">
          <Stat label="Stated Coupon" value={`${(coupon * 100).toFixed(2)}%`} sub={`on ${fmtUsd(par)} par`} />
          <Stat label="Current Yield" value={`${(currentYield * 100).toFixed(2)}%`} tone={currentYield >= coupon ? "pos" : "neg"} sub={currentYield >= coupon ? "trading at/below par" : "premium to par"} />
          <Stat label="Annual Cash" value={fmtUsd(annualCash)} sub={`${shares.toLocaleString()} shares`} />
          <Stat label="Quarterly Pay" value={fmtUsd(quarterly)} sub="4× / year (model)" />
        </div>
        <Slim label="Position size (shares)" value={shares} min={1} max={100_000} step={100} onChange={setShares} hint="Model the dollar income on your position." />
        <CashflowLadder annualCash={annualCash} color={color} />
      </PanelShell>
    );
  }

  if (kind === "common") {
    // MSTR doesn't pay a dividend — frame "BTC yield" (treasury accretion).
    const [btcYield, setBtcYield] = useState(20); // %/yr of BTC NAV growth assumed
    const [holdings, setHoldings] = useState(MSTR_DEFAULTS.btcHoldings);
    const [shares, setShares] = useState(MSTR_DEFAULTS.dilutedShares);
    const accretion = (holdings * (btcYield / 100)) / shares; // BTC added per share / yr
    return (
      <PanelShell
        title="MSTR · BTC Yield (Treasury Accretion)"
        subtitle='Strategy pays no cash dividend; the "BTC Yield" KPI tracks the % growth of BTC-per-share from disciplined ATM + convertible issuance.'
        badge="Treasury Accretion"
        footnote="BTC Yield is a non-GAAP KPI defined by Strategy Inc.; positive values mean BTC-per-share is growing faster than share count."
      >
        <div className="grid gap-2 sm:grid-cols-3">
          <Stat label="BTC Yield (model)" value={`${btcYield.toFixed(1)}%`} tone={btcYield >= 0 ? "pos" : "neg"} />
          <Stat label="BTC added / 1K sh / yr" value={fmtNum(accretion * 1000, 4)} sub="treasury accretion rate" />
          <Stat label="Cash dividend" value="$0.00" sub="MSTR does not pay" tone="muted" />
        </div>
        <div className="grid gap-2 sm:grid-cols-3">
          <Slim label="Assumed BTC Yield %" value={btcYield} min={-10} max={100} step={0.5} onChange={setBtcYield} />
          <Slim label="BTC holdings" value={holdings} min={400_000} max={1_000_000} step={1_000} onChange={setHoldings} />
          <Slim label="Diluted shares" value={shares} min={200_000_000} max={400_000_000} step={1_000_000} onChange={setShares} />
        </div>
        <CashflowLadder annualCash={0} color={color} />
      </PanelShell>
    );
  }

  // BTC — issuance / supply schedule
  return (
    <PanelShell
      title="BTC · Issuance Schedule"
      subtitle={`Block reward ${BTC_DEFAULTS.blockReward} BTC · next halving ${BTC_DEFAULTS.nextHalving}. Bitcoin produces no cash flow — its "yield" is monetary scarcity.`}
      badge="No Coupon"
      footnote="The supply curve is fixed by protocol; the next halving cuts issuance from 3.125 to 1.5625 BTC/block."
    >
      <div className="grid gap-2 sm:grid-cols-4">
        <Stat label="Block Reward" value={`${BTC_DEFAULTS.blockReward} BTC`} />
        <Stat label="Daily Issuance" value={`${(BTC_DEFAULTS.blockReward * 144).toFixed(0)} BTC`} sub="~144 blocks / day" />
        <Stat label="Annual Issuance" value={`${(BTC_DEFAULTS.blockReward * 144 * 365).toLocaleString()} BTC`} sub={fmtUsd((BTC_DEFAULTS.blockReward * 144 * 365 * price) / 1e9, 2) + "B"} />
        <Stat label="Inflation %" value={`${((BTC_DEFAULTS.blockReward * 144 * 365) / BTC_DEFAULTS.circulatingSupply * 100).toFixed(2)}%`} />
      </div>
      <HalvingChart color={color} price={price} />
    </PanelShell>
  );
}

function CashflowLadder({ annualCash, color }: { annualCash: number; color: string }) {
  const rows = useMemo(
    () =>
      Array.from({ length: 10 }).map((_, i) => ({
        year: `Y${i + 1}`,
        cash: Number(annualCash.toFixed(2)),
        cumulative: Number((annualCash * (i + 1)).toFixed(2)),
      })),
    [annualCash],
  );
  return (
    <div className="h-[260px] w-full overflow-hidden rounded-xl border border-border bg-gradient-to-br from-card via-card to-primary/5 p-3">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} opacity={0.4} />
          <XAxis dataKey="year" tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} tickFormatter={(v: number) => `$${(v / 1000).toFixed(0)}K`} />
          <Tooltip itemStyle={chartTooltipText} labelStyle={chartTooltipText}  contentStyle={{ backgroundColor: "var(--popover)", border: "1px solid var(--border)", borderRadius: "0.5rem", fontSize: 12 }} formatter={(v: number) => [fmtUsd(v), "Annual"]} />
          <Bar dataKey="cash" radius={[6, 6, 0, 0]} fill={color} />
          <Line type="monotone" dataKey="cumulative" stroke="var(--foreground)" strokeWidth={1.5} dot={false} />
          <Legend wrapperStyle={{ fontSize: 11, color: "var(--muted-foreground)" }} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function HalvingChart({ color, price }: { color: string; price: number }) {
  const events = [
    { era: "2020–24", reward: 6.25 },
    { era: "2024–28", reward: 3.125 },
    { era: "2028–32", reward: 1.5625 },
    { era: "2032–36", reward: 0.78125 },
    { era: "2036–40", reward: 0.39 },
  ];
  const data = events.map((e) => ({
    era: e.era,
    annualBtc: e.reward * 144 * 365,
    annualUsd: Number((e.reward * 144 * 365 * price).toFixed(0)),
  }));
  return (
    <div className="h-[260px] w-full overflow-hidden rounded-xl border border-border bg-gradient-to-br from-card via-card to-primary/5 p-3">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} opacity={0.4} />
          <XAxis dataKey="era" tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} tickFormatter={(v: number) => `${(v / 1000).toFixed(0)}K`} />
          <Tooltip itemStyle={chartTooltipText} labelStyle={chartTooltipText}  contentStyle={{ backgroundColor: "var(--popover)", border: "1px solid var(--border)", borderRadius: "0.5rem", fontSize: 12 }} formatter={(v: number, _n, p: any) => [`${v.toLocaleString()} BTC  ·  ${fmtUsd(p.payload.annualUsd / 1e9, 2)}B`, "New BTC / yr"]} />
          <Bar dataKey="annualBtc" radius={[6, 6, 0, 0]} fill={color} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// ============================ Capital Structure ============================

function Capital({ ticker, kind, color, price, base, btcPrice }: any) {
  if (kind === "common") {
    const [convertibleDebt, setDebt] = useState(MSTR_DEFAULTS.convertibleDebt);
    const [prefOutstanding, setPref] = useState(MSTR_DEFAULTS.prefOutstanding);
    const [shares, setShares] = useState(MSTR_DEFAULTS.dilutedShares);
    const [btcHoldings, setBtc] = useState(MSTR_DEFAULTS.btcHoldings);
    const equityMcap = price * shares;
    const navUsd = btcHoldings * btcPrice;
    const stack = [
      { layer: "Common Equity", value: equityMcap, fill: TICKER_COLORS.MSTR },
      { layer: "Preferred Stack", value: prefOutstanding, fill: TICKER_COLORS.STRD },
      { layer: "Convertible Debt", value: convertibleDebt, fill: "#64748b" },
    ];
    const total = stack.reduce((a, s) => a + s.value, 0);
    const leverage = (convertibleDebt + prefOutstanding) / navUsd;
    return (
      <PanelShell
        title="MSTR · Capital Stack"
        subtitle="The dollar value of each layer in Strategy's capital structure relative to the BTC NAV that ultimately backs all of it."
        badge="Layered Structure"
        footnote="Convertibles and preferreds rank ahead of common equity in liquidation; the BTC NAV is the asset against which the whole stack is measured."
      >
        <div className="grid gap-2 sm:grid-cols-4">
          <Stat label="Common Mcap" value={fmtUsd(equityMcap / 1e9, 2) + "B"} />
          <Stat label="Preferred OS" value={fmtUsd(prefOutstanding / 1e9, 2) + "B"} sub="STRC+STRD+STRK+STRF" />
          <Stat label="Convertible Debt" value={fmtUsd(convertibleDebt / 1e9, 2) + "B"} />
          <Stat label="Leverage / NAV" value={`${(leverage * 100).toFixed(1)}%`} tone={leverage < 0.4 ? "pos" : leverage > 0.8 ? "neg" : undefined} sub={`vs NAV ${fmtUsd(navUsd / 1e9, 1)}B`} />
        </div>
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          <Slim label="BTC holdings" value={btcHoldings} min={400_000} max={1_000_000} step={1_000} onChange={setBtc} />
          <Slim label="Diluted shares" value={shares} min={200_000_000} max={400_000_000} step={1_000_000} onChange={setShares} />
          <Slim label="Convertible debt ($)" value={convertibleDebt} min={0} max={20_000_000_000} step={100_000_000} onChange={setDebt} />
          <Slim label="Preferred OS ($)" value={prefOutstanding} min={0} max={20_000_000_000} step={100_000_000} onChange={setPref} />
        </div>
        <StackBar data={stack} total={total} />
      </PanelShell>
    );
  }

  if (kind === "preferred") {
    const meta = PREFERRED_META[ticker];
    const rank = ticker === "STRC" ? 1 : ticker === "STRD" || ticker === "STRF" ? 2 : 3;
    const layers = [
      { layer: "Convertible Debt", weight: 100, you: false, fill: "#64748b" },
      { layer: "STRC (var-rate)", weight: 80, you: ticker === "STRC", fill: TICKER_COLORS.STRC },
      { layer: "STRD / STRF (10%)", weight: 60, you: ticker === "STRD" || ticker === "STRF", fill: TICKER_COLORS.STRD },
      { layer: "STRK (8%)", weight: 50, you: ticker === "STRK", fill: TICKER_COLORS.STRK },
      { layer: "MSTR Common", weight: 30, you: false, fill: TICKER_COLORS.MSTR },
    ];
    return (
      <PanelShell
        title={`${ticker} · Seniority & Call Structure`}
        subtitle={`Where ${ticker} sits in Strategy's capital stack. ${meta?.callable ? "Callable at issuer's option." : "Non-callable."} ${meta?.variable ? "Coupon resets periodically." : "Fixed perpetual coupon."}`}
        badge={`Seniority rank ${rank}`}
        footnote="Lower rank = more junior. In a wind-down preferreds are paid in seniority order after debt, before common equity."
      >
        <div className="grid gap-2 sm:grid-cols-3">
          <Stat label="Series" value={meta?.series ?? ticker} />
          <Stat label="Coupon" value={`${((meta?.coupon ?? 0) * 100).toFixed(2)}%`} sub={meta?.variable ? "variable" : "fixed"} />
          <Stat label="Callable" value={meta?.callable ? "Yes" : "No"} tone={meta?.callable ? "neg" : "pos"} sub={meta?.callable ? "caps upside at call price" : "no early redemption"} />
        </div>
        <div className="h-[280px] w-full overflow-hidden rounded-xl border border-border bg-gradient-to-br from-card via-card to-primary/5 p-3">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={layers} layout="vertical" margin={{ top: 10, right: 16, left: 24, bottom: 0 }}>
              <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" horizontal={false} opacity={0.4} />
              <XAxis type="number" hide />
              <YAxis dataKey="layer" type="category" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} width={140} />
              <Tooltip itemStyle={chartTooltipText} labelStyle={chartTooltipText}  contentStyle={{ backgroundColor: "var(--popover)", border: "1px solid var(--border)", borderRadius: "0.5rem", fontSize: 12 }} formatter={(v: number, _n, p: any) => [`${v}% seniority weight`, p.payload.you ? `${ticker} (you)` : p.payload.layer]} />
              <Bar dataKey="weight" radius={[0, 6, 6, 0]}>
                {layers.map((l, i) => (
                  <Cell key={i} fill={l.fill} fillOpacity={l.you ? 1 : 0.55} stroke={l.you ? color : undefined} strokeWidth={l.you ? 2 : 0} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </PanelShell>
    );
  }

  // BTC
  return (
    <PanelShell
      title="BTC · Protocol Structure"
      subtitle="Bitcoin has no capital structure — it's bearer money issued on a fixed schedule. The relevant 'layers' are issuance vs custody concentration."
      badge="No Issuer"
      footnote="Treasury concentration is approximate; sources vary across providers."
    >
      <div className="grid gap-2 sm:grid-cols-4">
        <Stat label="Hard Cap" value="21,000,000" sub="protocol max" />
        <Stat label="Mined" value={`${(BTC_DEFAULTS.circulatingSupply / 1e6).toFixed(2)}M`} sub={`${((BTC_DEFAULTS.circulatingSupply / BTC_DEFAULTS.cap) * 100).toFixed(2)}% of cap`} />
        <Stat label="Block Reward" value={`${BTC_DEFAULTS.blockReward} BTC`} sub={`next halving ${BTC_DEFAULTS.nextHalving}`} />
        <Stat label="Spot" value={fmtUsd(price, 0)} />
      </div>
      <div className="rounded-xl border border-border bg-muted/20 p-4 text-sm text-muted-foreground">
        <p className="text-foreground"><strong>Treasury concentration (model):</strong></p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Strategy Inc. — ~3.0% of circulating supply</li>
          <li>Other public treasuries — ~2.5%</li>
          <li>ETFs (US spot) — ~5.5%</li>
          <li>Lost / dormant — est. 15–20%</li>
          <li>Free float — remaining ~70%</li>
        </ul>
      </div>
    </PanelShell>
  );
}

function StackBar({ data, total }: { data: Array<{ layer: string; value: number; fill: string }>; total: number }) {
  return (
    <div className="space-y-2">
      <div className="flex h-8 w-full overflow-hidden rounded-lg border border-border">
        {data.map((d) => (
          <div
            key={d.layer}
            className="flex items-center justify-center text-[10px] font-semibold text-background"
            style={{ width: `${(d.value / total) * 100}%`, backgroundColor: d.fill }}
            title={`${d.layer}: ${fmtUsd(d.value / 1e9, 2)}B`}
          >
            {((d.value / total) * 100) >= 8 ? `${((d.value / total) * 100).toFixed(0)}%` : ""}
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-3 text-[11px] text-muted-foreground">
        {data.map((d) => (
          <div key={d.layer} className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: d.fill }} />
            <span>{d.layer}</span>
            <span className="tabular-nums text-foreground">{fmtUsd(d.value / 1e9, 2)}B</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ============================ Risk ============================

function Risk({ ticker, kind, color, price, base }: any) {
  // Per-instrument-type qualitative scoring (0–100, higher = MORE of that risk).
  const profile = useMemo(() => {
    if (kind === "btc") {
      return {
        scores: [
          { dim: "Price Vol", v: 78 },
          { dim: "Liquidity", v: 5 },
          { dim: "Credit", v: 0 },
          { dim: "Dilution", v: 0 },
          { dim: "Regulatory", v: 55 },
          { dim: "Custody", v: 35 },
        ],
        notes: [
          "No issuer credit risk — protocol-native bearer asset.",
          "High historic realized volatility (~60–80% annualized).",
          "Regulatory regime continues to evolve across jurisdictions.",
          "Self-custody mitigates counterparty risk but introduces operational risk.",
        ],
      };
    }
    if (kind === "common") {
      return {
        scores: [
          { dim: "Price Vol", v: 88 },
          { dim: "Liquidity", v: 18 },
          { dim: "Credit", v: 35 },
          { dim: "Dilution", v: 70 },
          { dim: "Regulatory", v: 30 },
          { dim: "Custody", v: 15 },
        ],
        notes: [
          "Levered beta to BTC via convertibles + preferred stack — vol typically 1.5–2.5× BTC.",
          "Active ATM and convertible issuance program — ongoing dilution risk.",
          "Convertibles and preferreds rank ahead of common in any wind-down.",
          "Equity premium to NAV can compress or expand sharply.",
        ],
      };
    }
    const isVar = PREFERRED_META[ticker]?.variable;
    return {
      scores: [
        { dim: "Price Vol", v: 35 },
        { dim: "Liquidity", v: 55 },
        { dim: "Credit", v: 45 },
        { dim: "Call Risk", v: 65 },
        { dim: "Rate Risk", v: isVar ? 30 : 70 },
        { dim: "BTC Beta", v: 28 },
      ],
      notes: [
        "Bond-like price behavior; bounded upside near call price.",
        isVar ? "Variable coupon dampens duration risk." : "Fixed perpetual coupon — high duration, sensitive to rates.",
        "Coupon coverage relies on Strategy's BTC NAV and capital-markets access.",
        "Junior to convertibles, senior to common equity.",
      ],
    };
  }, [kind, ticker]);

  // Synthetic drawdown path anchored to live since-inception return.
  const draw = useMemo(() => {
    const realRet = price / base - 1;
    const seed = ticker.split("").reduce((a, c) => a + c.charCodeAt(0), 0);
    const rand = (i: number) => {
      const s = Math.sin((seed + i) * 12.9898) * 43758.5453;
      return s - Math.floor(s);
    };
    const out: Array<{ d: number; value: number; dd: number }> = [];
    let v = 1;
    let peak = 1;
    const vol = kind === "btc" ? 0.045 : kind === "common" ? 0.06 : 0.012;
    for (let i = 0; i < 60; i++) {
      const drift = realRet / 60;
      const shock = (rand(i) - 0.5) * vol * 2;
      v = v * (1 + drift + shock);
      peak = Math.max(peak, v);
      const dd = (v / peak - 1) * 100;
      out.push({ d: i, value: Number(((v - 1) * 100).toFixed(2)), dd: Number(dd.toFixed(2)) });
    }
    return out;
  }, [price, base, ticker, kind]);

  const maxDD = Math.min(...draw.map((d) => d.dd));

  return (
    <PanelShell
      title={`${ticker} · Risk Profile`}
      subtitle="Multi-axis risk view tailored to the instrument type, plus a synthetic drawdown path anchored to the live since-inception return."
      badge={kind === "btc" ? "Reserve Asset" : kind === "common" ? "Levered Equity" : "Preferred"}
      footnote="Risk scores are categorical and editorial — not a statistical estimate."
    >
      <div className="grid gap-2 sm:grid-cols-3">
        <Stat label="Max Drawdown (model)" value={`${maxDD.toFixed(1)}%`} tone="neg" />
        <Stat label="Realized Path Vol" value={`${(Math.sqrt(draw.reduce((a, d, i, arr) => i === 0 ? 0 : a + (d.value - arr[i - 1].value) ** 2, 0) / draw.length)).toFixed(2)}%`} sub="per period" />
        <Stat label="Since Inception" value={`${((price / base - 1) * 100).toFixed(2)}%`} tone={price >= base ? "pos" : "neg"} />
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <div className="h-[280px] w-full overflow-hidden rounded-xl border border-border bg-gradient-to-br from-card via-card to-primary/5 p-3">
          <ResponsiveContainer width="100%" height="100%">
            <RadarChart data={profile.scores} outerRadius="78%">
              <PolarGrid stroke="var(--border)" />
              <PolarAngleAxis dataKey="dim" tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} />
              <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fontSize: 9, fill: "var(--muted-foreground)" }} />
              <Radar dataKey="v" stroke={color} fill={color} fillOpacity={0.35} />
              <Tooltip itemStyle={chartTooltipText} labelStyle={chartTooltipText}  contentStyle={{ backgroundColor: "var(--popover)", border: "1px solid var(--border)", borderRadius: "0.5rem", fontSize: 12 }} formatter={(v: number) => [`${v}/100`, "Risk"]} />
            </RadarChart>
          </ResponsiveContainer>
        </div>
        <div className="h-[280px] w-full overflow-hidden rounded-xl border border-border bg-gradient-to-br from-card via-card to-primary/5 p-3">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={draw} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
              <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} opacity={0.4} />
              <XAxis dataKey="d" tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} tickFormatter={(v: number) => `${v.toFixed(0)}%`} />
              <Tooltip itemStyle={chartTooltipText} labelStyle={chartTooltipText}  contentStyle={{ backgroundColor: "var(--popover)", border: "1px solid var(--border)", borderRadius: "0.5rem", fontSize: 12 }} formatter={(v: number, n) => [`${v.toFixed(2)}%`, String(n)]} />
              <ReferenceLine y={0} stroke="var(--border)" />
              <Line type="monotone" dataKey="value" stroke={color} strokeWidth={2} dot={false} name="Cumulative" />
              <Line type="monotone" dataKey="dd" stroke="#ef4444" strokeWidth={1.5} dot={false} name="Drawdown" />
              <Legend wrapperStyle={{ fontSize: 11, color: "var(--muted-foreground)" }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
      <ul className="grid gap-2 text-sm text-muted-foreground sm:grid-cols-2">
        {profile.notes.map((n, i) => (
          <li key={i} className="rounded-md border border-border bg-muted/20 p-2.5">{n}</li>
        ))}
      </ul>
    </PanelShell>
  );
}
