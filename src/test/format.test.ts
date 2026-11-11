import { describe, expect, it } from "vitest";

import { usd } from "@/dash/lib";

describe("usd", () => {
  it("abbreviates positive amounts as before", () => {
    expect([usd(2.5e9), usd(6.997e6), usd(48_200), usd(12.5)]).toEqual([
      "$2.50B",
      "$7.0M",
      "$48K",
      "$12.50",
    ]);
  });

  it("puts a true minus sign in front of a negative amount, with the same abbreviation", () => {
    // A net loss printed "$-6997000.00": every branch tested n >= …, so negatives fell through.
    expect([usd(-6_997_000), usd(-2.5e9), usd(-48_200), usd(-12.5)]).toEqual([
      "−$7.0M",
      "−$2.50B",
      "−$48K",
      "−$12.50",
    ]);
  });

  it("shows a dash for nothing", () => {
    expect([usd(null), usd(undefined), usd(NaN)]).toEqual(["—", "—", "—"]);
  });
});
