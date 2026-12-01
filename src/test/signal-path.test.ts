import { describe, expect, it } from "vitest";
import { signalPath } from "@/lib/signal-path";

describe("dashboard Signal paths", () => {
  it("renames the feed archive and preserves queries", () => {
    expect(signalPath("feed")).toBe("signals");
    expect(signalPath("feed?source=infiniti")).toBe("signals?source=infiniti");
    expect(signalPath("signal")).toBe("signals");
  });
  it("retains the complete article slug", () => {
    expect(signalPath("feed/securitize-supports-xrp-ledger")).toBe("signals/securitize-supports-xrp-ledger");
    expect(signalPath("signal/securitize-supports-xrp-ledger")).toBe("signals/securitize-supports-xrp-ledger");
  });
  it("leaves public articles and unrelated routes unchanged", () => {
    expect(signalPath("/feed/example")).toBe("/feed/example");
    expect(signalPath("feedback")).toBe("feedback");
    expect(signalPath("research/example")).toBe("research/example");
  });
});
