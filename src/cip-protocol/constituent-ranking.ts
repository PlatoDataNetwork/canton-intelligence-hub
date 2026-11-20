export type RankedMember = { id: string; marketCap?: number | null; target?: number; units?: number };

/** Ordinal ranks within the held CIPX basket, not CoinGecko's global rankings. */
export function constituentRanks(members: RankedMember[]): Map<string, number> {
  const eligible = members.filter((m) => ((m.target ?? 0) > 0 || (m.units ?? 0) > 0) && m.marketCap != null && Number.isFinite(m.marketCap) && m.marketCap > 0);
  eligible.sort((a, b) => (b.marketCap ?? 0) - (a.marketCap ?? 0) || a.id.localeCompare(b.id));
  return new Map(eligible.map((m, i) => [m.id, i + 1]));
}

export function constituentPrice(value?: number | null): string {
  return value == null || !Number.isFinite(value) ? "—" : value.toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 3, maximumFractionDigits: 3 });
}