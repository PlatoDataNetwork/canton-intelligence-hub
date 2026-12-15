/** Registry + GitHub snapshot, shaped for the native Registry page. */
export type Project = {
  id: string; name: string; logo?: string; website?: string; verification: string; roles: string[]; utilities: string[]; categories: string[];
  tagline?: { text: string }; descriptions: { text: string }[]; facts: Record<string, { value?: string }>; aliases?: { name: string }[];
  links: { type: string; url: string }[]; adoption: { stage: string; stage_index: number; news_mentions: number }; completeness: number; relationship_count: number;
  /** One-word industry focus from scripts/focus-classify.py (public/canton/data/focus.json). */
  focus?: string | undefined;
  /** Two-line card blurb + 3 focus tags from scripts/card-copy.py. */
  card?: { blurb: string; tags: string[] } | undefined;
};
export type Gh = { repos: number; score: number | null; commits?: number; contributors?: number; last?: string | null };
export type RegistryData = { projects: Project[]; stages: string[]; schemaFields: number; gh: Record<string, Gh> };


export const STAGE_LABEL: Record<string, string> = { listed: "Listed", announced: "Announced", pilot: "Pilot claimed", production: "Production claimed", measurable: "Measurable volume claimed", recurring: "Recurring volume claimed" };
export const VERIF: Record<string, [string, string]> = { listed_by_both: ["Official + independent", "good"], official_only: ["Official directory", "blue"], independent_only: ["Independent directory only", "warn"] };

export async function loadRegistryData(): Promise<RegistryData> {
  const extraP = fetch("/api/public/registry-additions", { signal: AbortSignal.timeout(2500) }).then((x) => (x.ok ? x.json() : null)).catch(() => null);
  const [r, g, fx, cc] = await Promise.all(["/canton/data/registry.json", "/canton/data/registry-gh.json", "/canton/data/focus.json", "/canton/data/card-copy.json"].map(async (u) => {
    const res = await fetch(u);
    if (!res.ok) throw new Error("Could not load the registry.");
    return res.json();
  }));
  // Companies found by the daily directory check; optional, so a slow or failed read never blocks the Registry.
  const extra = await extraP;
  const seenIds = new Set((r.projects as Project[]).map((p) => p.id));
  for (const p of ((extra?.projects ?? []) as Project[])) if (p?.id && !seenIds.has(p.id)) { (r.projects as Project[]).push(p); seenIds.add(p.id); }
  const gh = (g as { gh: Record<string, Gh> }).gh;
  const focus = fx as Record<string, string>;
  return { projects: (r.projects as Project[]).map((p) => ({ ...p, focus: focus[p.id], card: (cc as Record<string, { blurb: string; tags: string[] }>)[p.id] })), stages: r.stages, schemaFields: r.schema_fields.length, gh };
}
