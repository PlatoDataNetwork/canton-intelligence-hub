import { describe, expect, it } from "vitest";
import { validProxyToken } from "./proxy.server";

describe("AI proxy authorization", () => {
  it("rejects missing credentials", () => {
    expect(validProxyToken(null, "test-only-token")).toBe(false);
    expect(validProxyToken("test-only-token", undefined)).toBe(false);
  });
  it("rejects incorrect credentials", () => {
    expect(validProxyToken("wrong-token", "test-only-token")).toBe(false);
    expect(validProxyToken("test-only-tokem", "test-only-token")).toBe(false);
  });
  it("accepts the matching shared credential", () => {
    expect(validProxyToken("test-only-token", "test-only-token")).toBe(true);
  });
});