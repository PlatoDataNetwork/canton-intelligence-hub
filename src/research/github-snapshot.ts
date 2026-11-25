export type GithubSnapshot = {
  repos: Record<string, [number, number, string]>;
  details?: Record<string, { d: string | null; l: string | null; p: string; at: string }>;
  latest?: string;
};

export async function loadGithubSnapshot(): Promise<GithubSnapshot> {
  const response = await fetch(`/api/public/github-snapshots?refresh=${Date.now()}`, { cache: "no-store", signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error("Could not refresh GitHub stats. Previous stats are still shown.");
  return response.json() as Promise<GithubSnapshot>;
}

/** Update observed metadata only; pushes are not reconstructed commit history. */
export function isNewerGithubMetadata(currentAt?: string, incomingAt?: string) {
  if (!currentAt || !Number.isFinite(Date.parse(currentAt))) return true;
  return !!incomingAt && Number.isFinite(Date.parse(incomingAt)) && Date.parse(incomingAt) > Date.parse(currentAt);
}
/** Sum only intersecting observed UTC days; older histories never shift to today. */
export function aggregateGithubDays(repos: { day: number[]; dayEnd?: string }[], fallbackEnd: string) {
  const ms = 86_400_000;
  const rows = repos.map(r => ({ day: r.day, end: Date.parse((r.dayEnd ?? fallbackEnd) + "T00:00:00Z") }));
  if (!rows.length) return { days: [] as number[], end: fallbackEnd };
  const end = Math.min(...rows.map(r => r.end));
  const start = Math.max(...rows.map(r => r.end - (r.day.length - 1) * ms));
  const days: number[] = [];
  for (let date = start; date <= end; date += ms) {
    days.push(rows.reduce((sum, r) => sum + (r.day[r.day.length - 1 - Math.round((r.end - date) / ms)] ?? 0), 0));
  }
  return { days, end: new Date(end).toISOString().slice(0, 10) };
}
export function applyGithubSnapshot<T extends { full_name: string; stars?: number; forks?: number; pushed_at?: string; description?: string; language?: string; metadata_observed_at?: string }>(repos: T[], snapshot: GithubSnapshot) {
  for (const repo of repos) {
    const key = repo.full_name.toLowerCase(), values = snapshot.repos[key], details = snapshot.details?.[key];
    if (!isNewerGithubMetadata(repo.metadata_observed_at, details?.at)) continue;
    if (values) { repo.stars = values[0]; repo.forks = values[1]; repo.pushed_at = values[2]; }
    if (details) { repo.description = details.d ?? ""; repo.language = details.l ?? ""; repo.pushed_at = details.p; repo.metadata_observed_at = details.at; }
  }
}