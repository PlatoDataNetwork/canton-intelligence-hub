import { describe, expect, it } from "vitest";
import catalog from "../../public/canton/data/canton-power-25.json";
import registry from "../../public/canton/data/registry.json";

describe("Canton Power 25 editorial roster", () => {
  it("contains exactly 25 distinct players", () => {
    expect(catalog.players).toHaveLength(25);
    expect(new Set(catalog.players.map(p => p.id)).size).toBe(25);
    expect(catalog.players.map(p => p.rank)).toEqual(Array.from({length:25}, (_,i) => i+1));
  });
  it("places Canton Network first", () => { expect(catalog.players[0]?.id).toBe("canton-network"); });
  it("places Canton Foundation second", () => { expect(catalog.players[1]?.id).toBe("canton-foundation"); });
  it("includes IntellectEU under its actual Registry identity", () => { expect(catalog.players.some(p => p.id === "catalyx-by-intellecteu")).toBe(true); });
  it("includes Hypernative", () => { expect(catalog.players.some(p => p.id === "hypernative")).toBe(true); });
  it("gives every player a sector, summary, website and resolvable Registry link", () => {
    for (const p of catalog.players) {
      expect(p.sector.length).toBeGreaterThan(0);
      expect(p.summary.length).toBeGreaterThan(50);
      expect(new URL(p.website).protocol).toBe("https:");
      expect(new URL(p.evidence).protocol).toBe("https:");
      expect(registry.projects.some(r => p.registry === `/registry/${r.id}`)).toBe(true);
    }
  });
});