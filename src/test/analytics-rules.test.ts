import { describe, expect, it } from "vitest";
import { divergenceRows, githubModel } from "@/components/redesign/analytics-data";

const NOW = 1_800_000_000, DAY = 86400_000;
const news = (n: number, daysAgo: number) => Array.from({ length: n }, () => ({ published: new Date(NOW * 1000 - daysAgo * DAY).toISOString() }));
const repo = (c90: number, prev: number) => ({ full_name: "o/r", projects: ["p"], analysis: { windows: { "90d": { commits: c90 } }, commits_prev_90d: prev } });
const reg = (items: { published: string }[], recentIdx: number[]) => ({ generated_at: NOW, news: items, projects: [{ id: "p", name: "P", news: recentIdx }] }) as never;

describe("divergence rules (unchanged from the static dashboard)", () => {
  it("flags announcements up, engineering down at ≥2 recent news and commits down ≥40% from ≥15", () => {
    const items = [...news(2, 10)];
    expect(divergenceRows(reg(items, [0, 1]), { p: [repo(9, 15)] } as never)[0]?.sig?.[2]).toBe("up-down");
    expect(divergenceRows(reg(items, [0, 1]), { p: [repo(9, 14)] } as never)).toHaveLength(0);
  });
  it("flags engineering strong with no recent news at ≥40 commits", () => {
    expect(divergenceRows(reg([], []), { p: [repo(40, 40)] } as never)[0]?.sig?.[2]).toBe("quiet-build");
    expect(divergenceRows(reg([], []), { p: [repo(39, 39)] } as never)).toHaveLength(0);
  });
  it("flags announcements with no public code at ≥3 recent news", () => {
    expect(divergenceRows(reg(news(3, 5), [0, 1, 2]), {} as never)[0]?.sig?.[2]).toBe("no-code");
    expect(divergenceRows(reg(news(2, 5), [0, 1]), {} as never)).toHaveLength(0);
  });
});

describe("GitHub momentum alerts", () => {
  const mk = (c: number, p: number) => ({ full_name: `r${c}-${p}`, org: "o", projects: [], seed: true, momentum: { score: null }, analysis: { windows: { "90d": { commits: c, contributors: 1 } }, commits_prev_90d: p, monthly: [], daily_371: Array(371).fill(0), contributors: [], tags: { recent: [], last_365d: 0 }, commits_total: 0, commits_bot: 0 } });
  const G = (rs: unknown[]) => ({ generated_at: NOW, orgs: {}, repos: rs }) as never;
  it("alerts on drops of ≥60% from at least 15 and rises to ≥30 at +100%", () => {
    const m = githubModel(G([mk(6, 15), mk(7, 15), mk(30, 15), mk(29, 0)]), {}, "canton", "90d");
    expect(m.alerts.map((a: { r: { full_name: string } }) => a.r.full_name).sort()).toEqual(["r30-15", "r6-15"]);
  });
});
