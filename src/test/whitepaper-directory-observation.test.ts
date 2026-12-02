import { describe, it, expect } from "vitest";
import observed from "../../public/canton/data/whitepaper-directory-observation.json";
import registry from "../../public/canton/data/registry.json";

describe("White paper Adoption and Social Pulse chart parity", () => {
  it("assigns each of 764 profiles to exactly one highest adoption stage", () => {
    expect(observed.projectCount).toBe(764);
    expect(Object.values(observed.stages).reduce((a,b) => a+b,0)).toBe(764);
    for (const [stage, count] of Object.entries(observed.stages)) {
      expect(count).toBe(registry.projects.filter(p => p.adoption.stage === stage).length);
    }
  });
  it("reproduces the Adoption category counts without assuming disjoint sectors", () => {
    expect(observed.adoptionSectors).toHaveLength(10);
    for (const row of observed.adoptionSectors) {
      const members = registry.projects.filter(p => p.categories.includes(row.category));
      expect(row.total).toBe(members.length);
      expect(row.stages).toEqual(registry.stages.map(stage => members.filter(p => p.adoption.stage === stage).length));
    }
  });
  it("matches Social Pulse unique-profile platform presence and whole-percent rounding", () => {
    expect(observed.socialSectors).toHaveLength(14);
    for (const row of observed.socialSectors) {
      const members = registry.projects.filter(p => p.categories.includes(row.category));
      expect(row.total).toBe(members.length);
      expect(row.total).toBeGreaterThanOrEqual(3);
      for (const [platform, percentage] of Object.entries(row.percent)) {
        const linked = members.filter(p => p.links.some(l => l.type === platform)).length;
        expect(percentage).toBe(Math.round(100*linked/members.length));
      }
    }
    expect(observed.socialPresent).toBe(516);
    expect(observed.platforms).toEqual({x:468,linkedin:244,github:320,docs:207});
    expect(observed.registryGenerated).toBe("2026-11-10");
  });
});