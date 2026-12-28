import { describe, expect, it } from "vitest";
import { Route } from "./_dashboard.$";

const run = (splat: string) => (Route.options.beforeLoad as unknown as (a: { params: { _splat: string }; location: { searchStr: string; hash: string } }) => void)({ params: { _splat: splat }, location: { searchStr: "", hash: "" } });

describe("dashboard catch-all", () => {
  it("answers not found for unknown addresses", () => {
    expect(() => run("botric-audit-probe-does-not-exist-9931")).toThrow();
  });
  it("still opens legacy dashboard pages", () => {
    expect(() => run("explorer")).not.toThrow();
    expect(() => run("research/some-report")).not.toThrow();
  });
  it("redirects the old Analytics address to its new home", () => {
    expect(() => run("seo")).toThrow();
    expect(() => run("network/analytics")).toThrow();
    expect(() => run("analytics")).not.toThrow();
  });
  it("redirects singular feed addresses but accepts the canonical plural reader", () => {
    expect(() => run("signal/example")).toThrow();
    expect(() => run("feed/example")).toThrow();
    expect(() => run("signals/example")).not.toThrow();
  });
});
