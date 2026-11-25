import { queryOptions } from "@tanstack/react-query";
import { isNewerGithubMetadata, loadGithubSnapshot } from "@/research/github-snapshot";

/** [repo full name, commits, commits in last 365d, first commit, last commit] */
export type DevRepo = [string, number, number, string, string];
export type Developer = { id: string; name: string; aka: string[]; commits: number; c365: number; first: string; last: string; months: number; repos: DevRepo[] };
export type Repo = { n: string; d: string; l: string; s: number; f: number; o: string; u: string; st: string; m: number | null; day: number[]; c: number; k: number; at?: string; dayEnd?: string };
export type DevData = { generated: string; pulled?: string; dailyEnd: string; developers: Developer[]; repos: Record<string, Repo> };

export const developersQuery = queryOptions({
  queryKey: ["developers"],
  queryFn: async (): Promise<DevData> => {
    const r = await fetch("/canton/data/developers.json", { cache: "no-store" });
    if (!r.ok) throw new Error("Could not load developers.");
    const data = await r.json() as DevData;
    // Overlay the daily-refreshed GitHub snapshots (stars/forks/last push) so the
    // directory reflects pulls that happen at least once a day, not just the last
    // full offline rebuild. Falls back to the static numbers when unavailable.
    try {
      const fresh = await loadGithubSnapshot();
      {
        if (fresh.latest) data.pulled = fresh.latest;
        for (const repo of Object.values(data.repos)) {
          const live = fresh.repos[repo.n.toLowerCase()];
          const det = fresh.details?.[repo.n.toLowerCase()];
          if (!isNewerGithubMetadata(repo.at, det?.at)) continue;
          if (live) { repo.s = live[0]; repo.f = live[1]; }
          if (det) { repo.d = det.d ?? ""; repo.l = det.l ?? ""; repo.at = det.at; }
        }
      }
    } catch { /* static snapshot numbers remain; absence of pulled marks the failed supplemental read */ }
    return data;
  },
  staleTime: 60 * 60_000,
});

/** Developer names that look like GitHub logins (no spaces) get a direct profile link; others a user search. */
export const githubLink = (name: string) => /^[A-Za-z0-9-]{1,39}$/.test(name) ? `https://github.com/${name}` : `https://github.com/search?q=${encodeURIComponent(name)}&type=users`;
export const isLogin = (name: string) => /^[A-Za-z0-9-]{1,39}$/.test(name);
export const initials = (name: string) => name.split(/[\s_.-]+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";
export const hue = (s: string) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };

/** Active = committed within 90 days of the snapshot date. */
export const isActive = (d: Developer, end: string) => (Date.parse(end) - Date.parse(d.last)) / 86_400_000 <= 90;

export const LANG_COLORS: Record<string, string> = { TypeScript: "#3178c6", JavaScript: "#f1e05a", Scala: "#c22d40", Haskell: "#5e5086", Rust: "#dea584", Go: "#00ADD8", Python: "#3572A5", Java: "#b07219", Kotlin: "#A97BFF", Solidity: "#AA6746", Shell: "#89e051", Daml: "#5b8def", "C++": "#f34b7d", HTML: "#e34c26", CSS: "#563d7c", Nix: "#7e7eff", Dart: "#00B4AB", Swift: "#F05138", Ruby: "#701516", "C#": "#178600", PHP: "#4F5D95", Vue: "#41b883", Svelte: "#ff3e00" };
