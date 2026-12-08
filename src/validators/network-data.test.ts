import { describe, expect, it } from "vitest";
import { parseVersions, versionSummary, type NetworkObservation } from "./network-data";

describe("official Super Validator data", () => {
  it("reads official CSV nodes, excludes unsafe scan URLs and deduplicates identities", () => {
    expect(parseVersions('SV Name, Scan URL, Version\nCumberland-1, https://scan.example.com, 0.10.5\nCumberland-1, https://scan.example.com, 0.10.5\nBad, javascript:alert(1), 0.10.5')).toEqual([{ name: "Cumberland-1", scanUrl: "https://scan.example.com", version: "0.10.5" }]);
  });
  it("measures deployment version alignment, not uptime", () => {
    const o: NetworkObservation = { network: "testnet", capturedAt: "2026-12-08T06:18:00Z", stale: false, deployment: { sv: { version: "0.10.5" } }, nodes: [{ name: "A", scanUrl: "https://a.example", version: "0.10.5" }, { name: "B", scanUrl: "https://b.example", version: "0.10.2" }] };
    expect(versionSummary(o)).toMatchObject({ total: 2, aligned: 1, different: 1, alignment: 50 });
  });
  it("does not invent alignment without a target deployment version", () => {
    expect(versionSummary({ network: "devnet", capturedAt: "", stale: true, deployment: {}, nodes: [] })).toMatchObject({ alignment: null, unknown: true });
  });
});