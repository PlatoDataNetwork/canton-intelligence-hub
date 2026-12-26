import { describe, expect, it } from "vitest";
import { ANALYTICS_TABS, analyticsSearchSchema, analyticsTabFromSlug, analyticsTabSlug } from "./analytics-tabs";

describe("shareable Analytics tabs", () => {
  it.each(ANALYTICS_TABS)("restores %s from its shareable URL", (tab) => {
    const url = new URL(`https://canton.w3ai.io/analytics?tab=${analyticsTabSlug(tab)}`);
    const search = analyticsSearchSchema.parse(Object.fromEntries(url.searchParams));
    expect(analyticsTabFromSlug(search.tab)).toBe(tab);
  });
  it("uses the GEO share link", () => expect(analyticsTabSlug("GEO")).toBe("geo"));
  it("uses a readable Brand Perception share link", () => expect(analyticsTabSlug("Brand Perception")).toBe("brand-perception"));
  it("defaults absent or unknown tabs to Overview", () => {
    expect(analyticsTabFromSlug(analyticsSearchSchema.parse({}).tab)).toBe("Overview");
    expect(analyticsTabFromSlug("unknown")).toBe("Overview");
  });
});
