import { reliability, type Validator } from './validator-math';
export type SvConfig = { name: string; hosted_on: string; weight: number; is_escrow: boolean; removed_at?: string | null; join_at_round: number };
export type SvRewards = { status: string; incomplete_reason?: string; window: string; from_round?: number; to_round?: number; total_issued_sv_reward: string; nodes?: { name: string; issued_sv_reward: string; share_percent: string }[]; escrow?: { total_issued_sv_reward: string } };
export function operatorSummary(rows: SvConfig[]) {
  const current = rows.filter(r => !r.removed_at);
  return { nodes: current.filter(r => !r.hosted_on && !r.is_escrow), hosted: current.filter(r => r.hosted_on && !r.is_escrow).length, escrow: current.filter(r => r.is_escrow).length };
}
export function activitySummary(validators: Validator[]) {
  const months = new Map<string, number>();
  for (const v of validators) if (/^\d{4}-\d{2}-\d{2}/.test(v.created)) { const m = v.created.slice(0, 7); months.set(m, (months.get(m) ?? 0) + 1); }
  return { missed: validators.reduce((s,v) => s + v.miss, 0), perfect: validators.filter(v => reliability(v) === 1).length, cohorts: [...months].sort((a,b) => a[0].localeCompare(b[0])).slice(-12) };
}