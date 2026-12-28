import { describe, expect, it } from "vitest";
import { dashboardHref, dashboardKey, dashboardLocationHref, dashboardRedirect } from "@/lib/dashboard-path";
import { hitHref } from "@/lib/algolia";

describe("prefix-free dashboard addresses", () => {
  it("moves dashboard Research to /research", () => {
    expect(dashboardHref("/app/research")).toBe("/research");
    expect(dashboardHref("#/research/hypernative-deep-dive")).toBe("/research/hypernative-deep-dive");
  });
  it("moves dashboard Community to /social, retaining its original renderer", () => {
    expect(dashboardHref("/app/community")).toBe("/social");
    expect(dashboardKey("/social")).toBe("community");
    expect(hitHref({ objectID: "community", href: "/community" }).to).toBe("/community");
  });
  it("moves dashboard Rewards to /rewards", () => {
    expect(dashboardHref("/app/rewards")).toBe("/rewards");
  });
  it("keeps the website home separate from dashboard Overview", () => {
    expect(dashboardHref("/app")).toBe("/overview");
    expect(dashboardKey("/overview")).toBe("");
    expect(hitHref({ objectID: "home", href: "/" }).to).toBe("/");
  });
  it("preserves article slugs and query strings on plural Signal URLs", () => {
    expect(dashboardHref("/app/feed/example?source=infiniti")).toBe("/signals/example?source=infiniti");
    expect(dashboardHref("/app/signal/example")).toBe("/signals/example");
    expect(dashboardHref("signal/example")).toBe("/signals/example");
    expect(dashboardKey("/signals/example")).toBe("feed/example");
    expect(dashboardKey("/signal/example")).toBe("feed/example");
    expect(dashboardLocationHref("feed/example", "?source=infiniti", "#story")).toBe("/signals/example?source=infiniti#story");
  });
  it("moves dashboard Analytics into the administrator area", () => {
    expect(dashboardHref("/app/seo")).toBe("/admin/analytics");
    expect(dashboardHref("#/seo")).toBe("/admin/analytics");
    expect(dashboardRedirect("seo")).toBe("/admin/analytics");
    expect(dashboardRedirect("network/analytics")).toBe("/admin/analytics");
    expect(dashboardRedirect("admin/analytics")).toBeNull();
    expect(dashboardHref("/app/network/analytics?view=video#results")).toBe("/admin/analytics?view=video#results");
    expect(dashboardLocationHref("network/analytics/", "?view=video", "#results")).toBe("/admin/analytics?view=video#results");
  });
  it("uses the shared slug map for permanent catch-all redirects", () => {
    expect(dashboardRedirect("signal/example")).toBe("/signals/example");
    expect(dashboardRedirect("feed?source=infiniti")).toBe("/signals?source=infiniti");
    expect(dashboardRedirect("signals/example")).toBeNull();
    expect(dashboardRedirect("project/1a1z")).toBe("/registry/1a1z");
  });
  it("leaves public article share URLs unchanged", () => {
    expect(hitHref({ objectID: "article", href: "/feed/example" }).to).toBe("/feed/example");
  });
  it("maps cached search links and legacy menu links without /app", () => {
    expect(hitHref({ objectID: "registry", href: "/app/registry" }).to).toBe("/registry");
    expect(hitHref({ objectID: "social", href: "#/community" }).to).toBe("/social");
    expect(dashboardHref("#/whitepapers/paper")).toBe("/whitepapers/paper");
    expect(dashboardHref("/app/index-compare")).toBe("/index");
  });
});

import { dashboardHref as _h, dashboardKey as _k } from "@/lib/dashboard-path";
describe("registry company addresses", () => {
  it("links company pages under /registry", () => { expect(_h("#/project/1a1z?tab=github")).toBe("/registry/1a1z?tab=github"); });
  it("renders /registry/{id} as the company page", () => { expect(_k("/registry/1a1z")).toBe("project/1a1z"); expect(_k("/registry")).toBe("registry"); });
});
