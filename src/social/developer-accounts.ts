import { queryOptions } from "@tanstack/react-query";
import { parseIndex, type DevRow, type Scope } from "@/developers/data";
import { OWNED_HANDLES, xHandle, type BrandAccount } from "./social-pulse";

export type SocialDeveloper = { id: string; name: string; login: string | null; scope: Scope; organizations: string[]; handle: string };
type Profile = [company: string, location: string, blog: string, x: string];

/** Only explicit X fields or an X profile URL in the directory's website field qualify. */
export function developerAccounts(rows: DevRow[], profiles: Record<string, Profile>): SocialDeveloper[] {
  const out: SocialDeveloper[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    if (seen.has(row.id)) continue;
    seen.add(row.id);
    const profile = profiles[row.id];
    if (!profile) continue;
    const recorded = profile[3].trim();
    const handle = (recorded ? xHandle(/^https?:\/\//i.test(recorded) ? recorded : `https://x.com/${recorded}`) : null) || xHandle(profile[2]);
    if (!handle) continue;
    const organizations = [...new Set([profile[0].trim(), ...row.orgs].filter(Boolean))];
    out.push({ id: row.id, name: row.name, login: row.login, scope: row.scope, organizations, handle });
  }
  return out;
}

/** Preserve company scores; developers lack comparable company news/relationship evidence. */
export function mergeDeveloperAccounts(accounts: BrandAccount[], developers: SocialDeveloper[]): BrandAccount[] {
  const byHandle = new Map(accounts.map((a) => [a.handle, { ...a, developers: [...(a.developers ?? [])] }]));
  for (const developer of developers) {
    let account = byHandle.get(developer.handle);
    if (!account) {
      account = { handle: developer.handle, companies: [], developers: [], channels: ["x"], posture: developer.login ? "amplified" : "broadcast", code: !!developer.login,
        news: 0, relationships: 0, owned: OWNED_HANDLES.has(developer.handle), pulse: 0 };
      byHandle.set(developer.handle, account);
    }
    if (!account.developers.some((d) => d.id === developer.id)) account.developers.push(developer);
  }
  return [...byHandle.values()];
}

export const socialDevelopersQuery = queryOptions({
  queryKey: ["social", "developer-accounts"], staleTime: 60 * 60_000,
  queryFn: async () => {
    const get = async <T,>(file: string): Promise<T> => {
      const response = await fetch(`/canton/data/developers/${file}`);
      if (!response.ok) throw new Error("The developer X directory could not be loaded.");
      return await response.json() as T;
    };
    const [main, feed, profiles] = await Promise.all([
      get<Parameters<typeof parseIndex>[0]>("index.json"), get<Parameters<typeof parseIndex>[0]>("index-feed.json"), get<Record<string, Profile>>("profiles.json"),
    ]);
    return developerAccounts([...parseIndex(main).rows, ...parseIndex(feed).rows], profiles);
  },
});