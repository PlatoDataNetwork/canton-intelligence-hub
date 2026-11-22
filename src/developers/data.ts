import { queryOptions } from "@tanstack/react-query";

/** [repo full name, commits, commits in last 365d, first commit, last commit] */
export type DevRepo = [string, number, number, string, string];
export type Developer = { id: string; name: string; aka: string[]; commits: number; c365: number; first: string; last: string; months: number; repos: DevRepo[] };
export type Repo = { n: string; d: string; l: string; s: number; f: number; o: string; u: string; st: string; m: number | null; day: number[]; c: number; k: number };
export type DevData = { generated: string; pulled?: string; dailyEnd: string; developers: Developer[]; repos: Record<string, Repo> };

export const developersQuery = queryOptions({
  queryKey: ["developers"],
  queryFn: async (): Promise<DevData> => {
    const r = await fetch("/canton/data/developers.json");
    if (!r.ok) throw new Error("Could not load developers.");
    const data = await r.json() as DevData;
    // Overlay the daily-refreshed GitHub snapshots (stars/forks/last push) so the
    // directory reflects pulls that happen at least once a day, not just the last
    // full offline rebuild. Falls back to the static numbers when unavailable.
    try {
      const s = await fetch("/api/public/github-snapshots");
      if (s.ok) {
        const fresh = await s.json() as { repos: Record<string, [number, number, string]>; details?: Record<string, { d: string | null; l: string | null; p: string }>; latest?: string };
        if (fresh.latest) data.pulled = fresh.latest.slice(0, 10);
        for (const repo of Object.values(data.repos)) {
          const live = fresh.repos[repo.n.toLowerCase()];
          if (live) { repo.s = live[0]; repo.f = live[1]; }
          const det = fresh.details?.[repo.n.toLowerCase()];
          if (det) { if (det.d) repo.d = det.d; if (det.l) repo.l = det.l; }
        }
      }
    } catch { /* static snapshot numbers remain */ }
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
