import { describe, expect, it } from "vitest";
import { webQuestion } from "./web-question";

describe("webQuestion", () => {
  it("drops the feed time stamp and a cut-off ending", () => {
    expect(webQuestion("Canton Activates Post-Quantum Signatures on Mainnet · Dec 24, 2026 07:35 AM EST")).toBe("Canton Activates Post-Quantum Signatures on Mainnet");
    expect(webQuestion("21Shares announces the closure of six U.S. ETFs, ...")).toBe("21Shares announces the closure of six U.S. ETFs");
  });
  it("keeps an ordinary headline and fits the search limit", () => {
    expect(webQuestion("SBI to Open Ethereum Transfers")).toBe("SBI to Open Ethereum Transfers");
    expect(webQuestion("a".repeat(900)).length).toBe(300);
  });
});
