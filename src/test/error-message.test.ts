import { describe, expect, it } from "vitest";

import { errorMessage } from "@/lib/error-message";

describe("errorMessage", () => {
  const fallback = "The assistant is unavailable right now.";

  it("reads every error shape the sites send", () => {
    expect(errorMessage({ error: { code: "server_error", message: "The API could not complete this request." } }, fallback)).toBe(
      "The API could not complete this request.",
    );
    expect(errorMessage({ error: "Too many questions. Please wait a minute." }, fallback)).toBe("Too many questions. Please wait a minute.");
    expect(errorMessage({ message: "Not configured." }, fallback)).toBe("Not configured.");
    expect(errorMessage(new Error("Dropped."), fallback)).toBe("Dropped.");
    expect(errorMessage("Plain text.", fallback)).toBe("Plain text.");
  });

  it("always returns a string, never an object", () => {
    for (const v of [null, undefined, {}, { error: {} }, { error: { code: "x" } }, 42, [], { error: null }]) {
      expect(typeof errorMessage(v, fallback)).toBe("string");
      expect(errorMessage(v, fallback)).toBe(fallback);
    }
  });
});
