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
export function applyGithubSnapshot<T extends { full_name: string; stars?: number; forks?: number; pushed_at?: string; description?: string; language?: string }>(repos: T[], snapshot: GithubSnapshot) {
  for (const repo of repos) {
    const key = repo.full_name.toLowerCase(), values = snapshot.repos[key], details = snapshot.details?.[key];
    if (values) { repo.stars = values[0]; repo.forks = values[1]; repo.pushed_at = values[2]; }
    if (details) { repo.description = details.d ?? ""; repo.language = details.l ?? ""; repo.pushed_at = details.p; }
  }
}