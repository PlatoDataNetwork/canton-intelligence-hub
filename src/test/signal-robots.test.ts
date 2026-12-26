import { describe, expect, it } from "vitest";
import { Route } from "../routes/_dashboard.signals.$slug";

type Head = { meta?: ({ name?: string; content?: string } | undefined)[] };
const robots = (sourceType: string | null) => {
  const head = Route.options.head as unknown as (c: unknown) => Head;
  const share = sourceType ? { title: "Watch started", summary: "Repo activity", image: null, sourceType } : null;
  return head({ params: { slug: "watch-started" }, loaderData: { share } }).meta?.find((m) => m?.name === "robots")?.content;
};

describe("signal pages in search", () => {
  it("keeps automated GitHub activity out of the index but lets links be followed", () => {
    expect(robots("github")).toBe("noindex, follow");
  });
  it("leaves editorial stories, and stories whose lookup failed, indexable", () => {
    expect(robots("web")).toBeUndefined();
    expect(robots("muse")).toBeUndefined();
    expect(robots(null)).toBeUndefined();
  });
});
