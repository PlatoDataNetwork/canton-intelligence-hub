import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { isNotFound } from "@tanstack/react-router";
import { NAV_GROUPS, NAV_ICONS, NATIVE_PAGES } from "@/components/dashboard/nav";
import { dashboardRedirect } from "@/lib/dashboard-path";
import { Route as AppCatchAll } from "@/routes/app.$";
import { Route as CatchAll } from "@/routes/_dashboard.$";
import { SITE_PAGE_PATHS } from "@/site/site.config";

const REMOVED = ["analytics", "x-data", "network/analytics", "seo", "admin/analytics", "admin/x-data"];

/** What a catch-all throws for an address; undefined when it would open or forward nothing. */
const thrown = (route: { options: { beforeLoad?: unknown } }, splat: string): unknown => {
  try {
    (route.options.beforeLoad as (a: unknown) => void)({ params: { _splat: splat }, location: { searchStr: "?tab=video", hash: "" } });
  } catch (e) { return e; }
  return undefined;
};

describe("removed Analytics and X Data pages", () => {
  const tree = readFileSync("src/routeTree.gen.ts", "utf8");
  const menu = NAV_GROUPS.flatMap(([, items]) => items.map(([key]) => key));

  it.each(REMOVED)("/%s is not registered, forwarded, or listed", (path) => {
    expect(tree).not.toMatch(new RegExp(`["'](?:/_dashboard)?/${path}/?["']`));
    expect(dashboardRedirect(path)).toBeNull();
    for (const splat of [path, `${path}/`]) expect(isNotFound(thrown(CatchAll, splat)), splat).toBe(true);
    expect(menu).not.toContain(path);
    expect(NATIVE_PAGES.has(path)).toBe(false);
    expect(NAV_ICONS[path]).toBeUndefined();
    expect(SITE_PAGE_PATHS).not.toContain(`/${path}`);
  });

  it.each(["seo", "analytics", "x-data", "network/analytics"])("/app/%s is not forwarded to a removed page", (path) => {
    expect(isNotFound(thrown(AppCatchAll, path))).toBe(true);
  });
});
