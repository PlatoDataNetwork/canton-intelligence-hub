import { describe, expect, it, vi } from "vitest";

vi.mock("@/site/signals-db", () => ({
  SIGNALS_SOURCE: { itemsTable: "feed_items", ready: { table: "ready" } },
  // Any database use fails the test: with activity unlisted nothing may be read.
  signalsDb: () => new Proxy({}, { get: () => () => { throw new Error("database read"); } }),
}));

import type { SupabaseClient } from "@supabase/supabase-js";
import { SITE_ACTIVITY_IN_SITEMAP } from "@/site/site.config";
import { activityFileDates, activityPage } from "@/lib/sitemap-signals.server";
import { sitemapIndexEntries, sitemapIndexXml } from "@/lib/sitemap-content";
import { Route } from "@/routes/sitemap-activity[.]xml";

const noDb = new Proxy({}, { get: () => () => { throw new Error("database read"); } }) as unknown as SupabaseClient;

describe("GitHub activity in the sitemap", () => {
  it("is switched off for this site", () => {
    expect(SITE_ACTIVITY_IN_SITEMAP).toBe(false);
  });
  it("lists no activity files and reads nothing when switched off", async () => {
    await expect(activityFileDates(noDb, false)).resolves.toEqual([]);
    await expect(activityPage(noDb, 1, false)).resolves.toEqual([]);
    await expect(activityPage(noDb, 7, false)).resolves.toEqual([]);
  });
  it("still reads the activity rows when a site switches it on", async () => {
    await expect(activityFileDates(noDb, true)).rejects.toThrow("database read");
  });
  it("leaves the index with pages, registry and news stories only", async () => {
    const xml = sitemapIndexXml(sitemapIndexEntries(["2026-12-25T00:00:00Z", null], await activityFileDates(noDb, false), []));
    expect(xml).not.toContain("sitemap-activity");
    expect(xml).toContain("/sitemap-pages.xml");
    expect(xml).toContain("/sitemap-registry.xml");
    expect(xml).toContain("/sitemap-signals.xml?page=2");
  });
  it("/sitemap-activity.xml answers 200 with a valid empty urlset", async () => {
    const get = (Route.options as unknown as { server: { handlers: { GET: (a: { request: Request }) => Promise<Response> } } }).server.handlers.GET;
    for (const address of ["https://canton.w3ai.io/sitemap-activity.xml", "https://canton.w3ai.io/sitemap-activity.xml?page=11"]) {
      const res = await get({ request: new Request(address) });
      expect(res.status).toBe(200);
      expect(res.headers.get("Content-Type")).toContain("application/xml");
      expect(await res.text()).toBe('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>');
    }
  });
});
