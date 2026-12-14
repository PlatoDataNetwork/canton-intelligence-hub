import { useEffect, useMemo, useState } from "react";
import { Server, TrendingUp } from "lucide-react";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/site/PageHeader";

// Validator Economics, moved from the sandbox's /validator-economics page: an illustrative
// revenue model plus a snapshot of the top-ranked validators from the live roster. Shown as its own
// tab on /validators.

type Inputs = { dailyTransactions: number; avgFeeUsd: number; uptimePct: number; ccPriceUsd: number; monthlyInfraCostUsd: number; validatorSharePct: number };
export type EconomicsRow = { id: string; name: string; sponsor: string; rank: number; status: string };

export function modelValidatorEconomics(i: Inputs) {
  const tx = Math.max(0, i.dailyTransactions), fee = Math.max(0, i.avgFeeUsd);
  const uptime = Math.min(100, Math.max(0, i.uptimePct)) / 100, ccPrice = Math.max(0.0001, i.ccPriceUsd);
  const infra = Math.max(0, i.monthlyInfraCostUsd), share = Math.min(100, Math.max(0, i.validatorSharePct)) / 100;
  const revenue = tx * fee * 30 * share * uptime, net = revenue - infra;
  return { monthlyValidatorRevenueUsd: revenue, monthlyNetUsd: net, annualNetUsd: net * 12, estimatedMonthlyCc: revenue / ccPrice };
}

const usd = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const FIELDS: { key: keyof Inputs; label: string; step: number }[] = [
  { key: "dailyTransactions", label: "Daily synchronized transactions", step: 1000 },
  { key: "avgFeeUsd", label: "Avg traffic fee (USD)", step: 0.01 },
  { key: "uptimePct", label: "Validator uptime (%)", step: 0.1 },
  { key: "ccPriceUsd", label: "Assumed CC price (USD)", step: 0.01 },
  { key: "validatorSharePct", label: "Validator fee share (%)", step: 1 },
  { key: "monthlyInfraCostUsd", label: "Monthly infra cost (USD)", step: 100 },
];

export function ValidatorEconomics({ price, superValidators, rows, total }: { price: number; superValidators?: number | undefined; rows: EconomicsRow[]; total: number }) {
  const [v, setV] = useState<Inputs>({ dailyTransactions: 25000, avgFeeUsd: 0.08, uptimePct: 99.5, ccPriceUsd: 0.15, monthlyInfraCostUsd: 2400, validatorSharePct: 20 });
  const [priceSet, setPriceSet] = useState(false);
  // Start the CC price at the live price once it arrives, unless the reader already changed it.
  useEffect(() => { if (price > 0 && !priceSet) { setV((c) => ({ ...c, ccPriceUsd: Number(price.toFixed(4)) })); setPriceSet(true); } }, [price, priceSet]);
  const r = useMemo(() => modelValidatorEconomics(v), [v]);

  return <section className="vx-econ" aria-label="Validator economics">
    <header className="vx-head"><PageHeader as="div" className="page-head-inset" eyebrow="Canton Network · MainNet" primary="Validator Economics." secondary="Revenue and fees." lede="Model institutional validator revenue from traffic fees, uptime and infrastructure cost. The CC price starts at the live price." /><span className="vx-fresh">{total.toLocaleString("en-US")} validators tracked</span></header>
    <div className="vx-econ-grid">
      <article className="vx-card">
        <h2>Model assumptions</h2>
        <div className="vx-econ-fields">{FIELDS.map((f) => <label key={f.key}>
          <span>{f.label}</span>
          <Input type="number" inputMode="decimal" step={f.step} value={v[f.key]} onChange={(e) => { const n = Number(e.target.value) || 0; if (f.key === "ccPriceUsd") setPriceSet(true); setV((c) => ({ ...c, [f.key]: n })); }} />
        </label>)}</div>
        <p className="vx-src vx-econ-note">Illustrative model only. Not historical validator payouts or investment advice.</p>
      </article>
      <div className="vx-econ-side">
        <div className="vx-econ-kpis">
          <div className="vx-kpi"><span>Modeled monthly validator revenue</span><b>{usd(r.monthlyValidatorRevenueUsd)}</b><em>≈ {Math.round(r.estimatedMonthlyCc).toLocaleString("en-US")} CC / month</em></div>
          <div className="vx-kpi"><span>Modeled annual net (after infra)</span><b className="vx-econ-net"><TrendingUp size={18} aria-hidden />{usd(r.annualNetUsd)}</b><em>Monthly net: {usd(r.monthlyNetUsd)}</em></div>
        </div>
        <article className="vx-card">
          <div className="vx-econ-snaphead"><h2>Active validator snapshot</h2>{superValidators ? <span className="vx-src"><Server size={13} aria-hidden /> {superValidators.toLocaleString("en-US")} super validators</span> : null}</div>
          <div className="vx-scroll"><table className="vx-table">
            <thead><tr><th>Rank</th><th>Validator</th><th>Sponsor</th><th>Status</th></tr></thead>
            <tbody>{rows.map((x) => <tr key={x.id}><td className="vx-r">#{x.rank}</td><td>{x.name}</td><td>{x.sponsor}</td><td className="vx-econ-status">{x.status}</td></tr>)}
              {!rows.length && <tr><td colSpan={4} className="vx-empty">Loading validators…</td></tr>}</tbody>
          </table></div>
        </article>
      </div>
    </div>
  </section>;
}
