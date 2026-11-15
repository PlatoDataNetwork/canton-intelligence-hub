import { describe, expect, it } from "vitest";
import { isNativePath } from "@/components/dashboard/AppShell";

describe("native vs legacy dashboard pages", () => {
  it("renders the Overview natively", () => expect(isNativePath("/app")).toBe(true));
  it("renders project profiles natively", () => expect(isNativePath("/app/project/1kx")).toBe(true));
  it("keeps live workspace tabs on the existing workspace", () => expect(isNativePath("/app/project/1kx", "?tab=market")).toBe(false));
  it("renders research articles natively", () => expect(isNativePath("/app/research/canton-security-model")).toBe(true));
  it("renders spotlight readers natively", () => expect(isNativePath("/app/research/spotlight-1kx")).toBe(true));
  it("renders Infiniti white-paper readers natively", () => expect(isNativePath("/app/whitepapers/canton-index-protocol")).toBe(true));
  it("keeps white-paper slide decks on the legacy view", () => expect(isNativePath("/app/whitepapers/canton-index-protocol/deck")).toBe(false));
  it("renders analytics pages natively", () => { for (const p of ["github", "graph", "adoption", "divergence", "community", "coverage", "method", "repo/canton-network/wallet"]) expect(isNativePath("/app/" + p)).toBe(true); });
  it("renders Explorer and Index natively", () => { expect(isNativePath("/app/explorer")).toBe(true); expect(isNativePath("/app/index")).toBe(true); });
});
