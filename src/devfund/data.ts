export type FundSummary = { total_dev_fund_amount: string; total_allocated_amount: string; total_minted_amount: string; total_beneficiaries: number };
export type Grant = { event_id: number; amount: string; event_type: string; status: string; event_time: string; reason: string; party_address: string };
export type GrantPage = { events: Grant[]; pagination: { has_next: boolean; next_cursor_id?: number } };
export type Beneficiary = { party_address: string; grant_count: number; total_amount: string; minted_amount: string };
export type Topic = { id: number; title: string; sig: string; url: string; summary: string; replies: number; views: number; likes: number; updatedAt: string | null; createdAt: string; closed: boolean; github: string[]; canton: string[]; links: string[] };
export function filterTopics(topics: Topic[], query: string, sig: string, links: string) {
  const needle = query.trim().toLowerCase();
  return topics.filter(t => (!sig || t.sig === sig) && (links !== 'github' || t.github.length > 0) && (links !== 'canton' || t.canton.length > 0) && `${t.title} ${t.summary} ${t.sig}`.toLowerCase().includes(needle));
}
export function githubLinks(text: string) {
  return [...new Set(text.match(/https:\/\/github\.com\/[\w./#?=&%-]+/g) ?? [])];
}
export const amount = (n: string | number) => Number(n).toLocaleString('en-US', { maximumFractionDigits: 0 });
export const compactAmount = (n: string | number) => Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 }).format(Number(n));