import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { isRedirect } from "@tanstack/react-router";
import { Route as CatchAll } from "@/routes/_dashboard.$";
import { navGroupsFor, NATIVE_PAGES, NAV_GROUPS } from "@/components/dashboard/nav";
import { PAGES } from "@/components/dashboard/search-data";
import { MENU_LINKS } from "@/components/site/menu-navigation";
import { SITE_PAGE_PATHS } from "@/site/site.config";
import { publicXBundle } from "@/social/x-social";
import type { XDataView } from "@/xdata/x-history";

const old = (splat: string, searchStr = "") => {
  try { (CatchAll.options.beforeLoad as unknown as (a: unknown) => void)({ params: { _splat: splat }, location: { searchStr, hash: "" } }); }
  catch (e) { if (isRedirect(e)) return (e as unknown as { options: { href: string } }).options.href; throw e; }
  return null;
};
it.each([["analytics", "/admin/analytics"], ["network/analytics", "/admin/analytics"], ["seo", "/admin/analytics"], ["x-data", "/admin/x-data"]])("sends /%s to the administrator page with its query string", (from, to) => {
  expect(old(from)).toBe(to);
  expect(old(from, "?tab=geo&utm=a")).toBe(`${to}?tab=geo&utm=a`);
});

it("lists the pages nowhere public, and Admin only for an administrator", () => {
  const moved = /^(?:\/)?(?:admin|analytics|x-data|network\/analytics|seo)(?:\/|$)/;
  const keys = [...NAV_GROUPS.flatMap(([, i]) => i.map(([k]) => k)), ...PAGES.map((p) => p.k), ...NATIVE_PAGES, ...MENU_LINKS.map((l) => l.to), ...SITE_PAGE_PATHS];
  expect(keys.filter((k) => moved.test(k))).toEqual([]);
  expect(navGroupsFor(false)).toEqual(NAV_GROUPS);
  expect(navGroupsFor(true).at(-1)).toEqual(["Admin", [["admin", "Admin"]]]);
  for (const f of ["public/llms.txt", "public/llms-full.txt", "public/robots.txt", "public/ai/summary.json", "public/ai/service.json", "public/canton/deck.js", "public/canton/data/whitepaper.md"])
    expect(readFileSync(f, "utf8"), f).not.toMatch(/(?:canton\.w3ai\.io|["(\s])\/(?:admin|analytics|x-data|network\/analytics|seo)(?=["')\s/?]|$)/m);
});

it("lets no edge rule answer for a protected address", () => {
  const { rewrites } = JSON.parse(readFileSync("vercel.json", "utf8")) as { rewrites: Array<{ source: string }> };
  for (const p of ["x-data", "x-video-results", "crawler-visits", "botric-proxy"]) expect(rewrites.some((r) => r.source.startsWith(`/api/public/${p}`)), p).toBe(false);
});

it("keeps the audit report out of the browser code", () => {
  for (const f of ["src/seo/web-audit-data.ts", "src/seo/WebAudit.tsx", "src/seo/botric.functions.ts"]) expect(readFileSync(f, "utf8")).not.toMatch(/^import (?!type).*web-audit(?:-geo)?\.json/m);
});

it("gives public Social the profile and public post counts, and nothing private", () => {
  const view = {
    generatedAt: "2026-12-28T00:00:00Z", handle: "CantonSignals", audience: [{ day: "2026-12-27", followers: 5 }], daily: [{ day: "2026-12-27" }], nextBefore: "1",
    account: { id: "1", handle: "CantonSignals", name: "Canton Signals", followers: 10, following: 2, postCount: 3, listed: 1, avatar: null, description: null, fetchedAt: "x" },
    status: { readToday: 9, stopped: { reason: "X API credits are used up", until: "x" } },
    posts: [{ id: "7", kind: "post", text: "Hello", createdAt: "x", likes: 4, reposts: 1, replies: 0, quotes: 0, bookmarks: 0, impressions: 50, linkClicks: 8, profileClicks: 9, engagements: 77 }],
  } as unknown as XDataView;
  const out = publicXBundle(view);
  expect(out.accounts[0]).toMatchObject({ handle: "CantonSignals", followers: 10 });
  expect(out.accounts[0]!.posts![0]).toMatchObject({ id: "7", likes: 4, impressions: 50, linkClicks: null, profileClicks: null });
  expect(JSON.stringify(out)).not.toMatch(/credits|audience|daily|readToday|77|nextBefore/);
});
