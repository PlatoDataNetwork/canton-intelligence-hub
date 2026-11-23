import accounts from "./github-accounts.json";
import sources from "./feed-sources.json";
import cantonRepos from "./github-canton-repos.json";

const CANTON_REPOS = new Set<string>(cantonRepos);
/** Only repositories with Canton evidence (scripts/github-canton-repos.py) may become GitHub Signals. */
export function isCantonRepo(name: string | undefined | null) {
  return !!name && CANTON_REPOS.has(name.toLowerCase());
}

export const DAILY_GITHUB_MS = 23 * 60 * 60_000;
export const GITHUB_RETRY_MS = 60 * 60_000;
export const GITHUB_JOB_BUDGET_MS = 3_200;

/** Registry mappings plus every known developer/repository owner; never infer a login from a name. */
export function githubOwners() {
  const owners = new Map<string, { login: string; projectIds: string[] }>();
  for (const owner of sources.github) {
    const login = owner.login.toLowerCase();
    const old = owners.get(login);
    owners.set(login, { login, projectIds: [...new Set([...(old?.projectIds ?? []), ...owner.projectIds])] });
  }
  for (const account of accounts) {
    const login = account.toLowerCase();
    if (!owners.has(login)) owners.set(login, { login, projectIds: [] });
  }
  return [...owners.values()];
}

export function selectGithubDue(names: string[], successful: Record<string, string>, attempted: Record<string, string>, now: number, freshness: number | ((name: string) => number), limit: number) {
  return [...new Set(names.map((n) => n.toLowerCase()))]
    .filter((n) => now - (Date.parse(successful[n] ?? "") || 0) >= (typeof freshness === "number" ? freshness : freshness(n)))
    .filter((n) => now - (Date.parse(attempted[n] ?? "") || 0) >= GITHUB_RETRY_MS)
    .sort((a, b) => (Date.parse(successful[a] ?? "") || 0) - (Date.parse(successful[b] ?? "") || 0))
    .slice(0, limit);
}

/** No more than six requests can await headers at once in the hosted runtime. */
export async function githubPool<T, R>(items: T[], task: (item: T) => Promise<R>, deadline = Infinity): Promise<R[]> {
  const results: R[] = [];
  let cursor = 0;
  await Promise.all(Array.from({ length: Math.min(6, items.length) }, async () => {
    while (Date.now() < deadline - 200) {
      const item = items[cursor++];
      if (item === undefined) break;
      results.push(await task(item));
    }
  }));
  return results;
}