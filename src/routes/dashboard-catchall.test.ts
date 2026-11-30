import { describe, expect, it } from "vitest";
import { Route } from "./_dashboard.$";

const run = (splat: string) => (Route.options.beforeLoad as unknown as (a: { params: { _splat: string } }) => void)({ params: { _splat: splat } });

describe("dashboard catch-all", () => {
  it("answers not found for unknown addresses", () => {
    expect(() => run("botric-audit-probe-does-not-exist-9931")).toThrow();
  });
  it("still opens legacy dashboard pages", () => {
    expect(() => run("explorer")).not.toThrow();
    expect(() => run("research/some-report")).not.toThrow();
  });
});
