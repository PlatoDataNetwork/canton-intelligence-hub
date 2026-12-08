import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import seed from '../../public/canton/data/devfund-startup.json';
import rewardsSeed from '../../public/canton/data/sv-rewards-startup.json';
import { activitySummary, operatorSummary, type SvConfig, type SvRewards } from './activity-data';
import { type Validator } from './validator-math';
import { useObservation } from './use-observation';
import { compactAmount, amount } from '@/devfund/data';

export function ValidatorActivity({ validators }: { validators: Validator[] }) {
  const stats = useMemo(() => activitySummary(validators), [validators]);
  const max = Math.max(1,...stats.cohorts.map(([,n])=>n));
  return <section className="vx-activity"><div><h2>License participation</h2><p className="vx-src">Observed license history, not a service uptime measurement.</p><div className="vx-activity-numbers"><div><b>{amount(stats.missed)}</b><span>Missed license rounds · cumulative</span></div><div><b>{amount(stats.perfect)}</b><span>Licenses with no missed rounds</span></div></div></div><div><h2>Validator onboarding</h2><p className="vx-src">Licenses created by month · latest 12 observed months.</p><div className="vx-cohorts">{stats.cohorts.map(([month,n])=><div key={month} title={`${month}: ${n} licenses`}><progress max={max} value={n} aria-label={`${month}: ${n} licenses`} /><b>{n}</b><span>{month}</span></div>)}</div></div></section>;
}

export function MainnetOperators() {
  const [q,setQ] = useState('');
  const config = useObservation<{super_validators:SvConfig[]}>('svs', seed.data.svs, seed.capturedAt);
  const rewards = useObservation<SvRewards>('svs/rewards&window=30d', rewardsSeed.data['svs/rewards'], rewardsSeed.capturedAt);
  const summary = operatorSummary(config.data.super_validators);
  const nodes = summary.nodes.filter(n=>n.name.toLowerCase().includes(q.toLowerCase())).sort((a,b)=>b.weight-a.weight);
  const weight = summary.nodes.reduce((s,n)=>s+n.weight,0);
  return <section className="vx-operator-section"><div className="sv-section-title"><h2>MainNet operator economics</h2><span>{config.stale ? 'Snapshot' : 'Observed'} · {new Date(config.at).toISOString().slice(0,16).replace('T',' ')} UTC</span></div>
    <p className="vx-src">Lighthouse configuration distinguishes operating nodes from hosted reward beneficiaries and escrow entries. Configured weights are not vote counts or uptime scores.</p>
    <div className="vx-activity-numbers"><div><b>{summary.nodes.length}</b><span>Current operating configurations</span></div><div><b>{summary.hosted}</b><span>Hosted beneficiaries · not nodes</span></div><div><b>{summary.escrow}</b><span>Escrow configurations · not nodes</span></div><div><b>{rewards.data.status === 'complete' ? `${compactAmount(rewards.data.total_issued_sv_reward)} CC` : 'Unavailable'}</b><span>SV reward coupons issued · 30d · excluding escrow</span></div></div>
    <p className="vx-src">Rewards: {rewards.data.status} · rounds {rewards.data.from_round ?? '—'}–{rewards.data.to_round ?? '—'} · {rewards.stale ? 'dated snapshot' : 'observed'} {new Date(rewards.at).toISOString().slice(0,16).replace('T',' ')} UTC. Coupon issuance is not beneficiary minting.{rewards.data.status !== 'complete' && ` ${rewards.data.incomplete_reason ?? 'Lighthouse cannot verify this projection.'}`}</p>
    <Input type="search" aria-label="Search MainNet operators" placeholder="Search MainNet operators…" value={q} onChange={e=>setQ(e.target.value)} />
    <div className="vx-scroll"><table className="vx-table"><thead><tr><th>Operating configuration</th><th>Configured weight</th><th>Node-weight share</th><th>Issued reward coupons · 30d</th><th>Join round</th></tr></thead><tbody>{nodes.map(n=><tr key={n.name}><td>{n.name}</td><td>{amount(n.weight)}</td><td><progress value={n.weight} max={Math.max(1,weight)} aria-label={`${n.name} configured weight share`} /> {((n.weight/Math.max(1,weight))*100).toFixed(1)}%</td><td>{rewards.data.status === 'complete' ? (()=>{const r=rewards.data.nodes?.find(r=>r.name===n.name); return r ? `${compactAmount(r.issued_sv_reward)} CC` : 'Not matched';})() : 'Unavailable'}</td><td>{amount(n.join_at_round)}</td></tr>)}{!nodes.length && <tr><td colSpan={5}>No operators match this search.</td></tr>}</tbody></table></div>
  </section>;
}