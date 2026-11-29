export type ParamOption = string | { value: string; label: string };

export type NormalizedOption = { value: string; label: string };

/** Options whose name or value contains the typed text, case-insensitively; blank text keeps them all. */
export function filterOptions(options: ParamOption[], q: string): NormalizedOption[] {
  const norm = options.map((o) => (typeof o === "string" ? { value: o, label: o } : o));
  const t = q.trim().toLowerCase();
  if (!t) return norm;
  return norm.filter((o) => o.label.toLowerCase().includes(t) || o.value.toLowerCase().includes(t));
}
