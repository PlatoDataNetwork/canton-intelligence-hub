import { describe, expect, it } from "vitest";

import { DataSchema } from "@/dash/schema";

import { DATASETS } from "./datasets";

// Every dataset that ships must satisfy the data contract (src/dash/schema.ts). A missing collection is
// allowed (the loader fills it with an empty list); a malformed document is not.
describe.each(Object.entries(DATASETS))("dataset %s", (_name, set) => {
  it("matches the data contract", () => {
    const r = DataSchema.partial().safeParse(set.data);
    expect(r.success ? [] : r.error.issues.slice(0, 5)).toEqual([]);
  });

  it("names market series the config points at", () => {
    const ids = new Set(set.data.market.map((m) => m.id));
    const c = set.config.market;
    // An empty id points at nothing, which is what a non-issuer's market config says: there is no
    // series to name. A non-empty id that names no series is the bug this guards against.
    expect(
      [c.main, c.benchmark.id, ...c.extras.map((x) => x.id)].filter((id) => id && !ids.has(id)),
    ).toEqual([]);
    expect(
      (set.data.peers ?? []).filter((p) => p.market && !ids.has(p.market)).map((p) => p.id),
    ).toEqual([]);
  });

  it("has unique ids per collection", () => {
    for (const [c, docs] of Object.entries(set.data)) {
      const ids = (docs as { id: string }[]).map((d) => d.id);
      expect([c, ids.length]).toEqual([c, new Set(ids).size]);
    }
  });
});

/**
 * What each bundled example is expected to leave empty, declared here rather than read off the data.
 * Since 1.6.0 the template has two variants and no single example can fill every collection: a listed
 * issuer has no catalogue of works, and a brand has no security. Between them they must still cover
 * every collection, so a new one cannot be added without a fixture that fills it.
 */
const LEAVES_EMPTY: Record<"example" | "brand", string[]> = {
  example: ["catalogue", "samples", "partners", "sites"],
  brand: ["market", "intel_events", "social", "peers"],
};

describe("the example datasets", () => {
  for (const name of ["example", "brand"] as const) {
    it(`${name} fills every collection its variant renders`, () => {
      const d = DATASETS[name].data as unknown as Record<string, unknown[]>;
      const empty = Object.keys(DataSchema.shape).filter((c) => !d[c]?.length);
      expect(empty.sort()).toEqual([...LEAVES_EMPTY[name]].sort());
    });
    it(`${name} is fully valid, not just partially`, () => {
      expect(DataSchema.safeParse(DATASETS[name].data).success).toBe(true);
    });
  }

  it("between them, the examples fill every collection", () => {
    const covered = new Set(Object.keys(DataSchema.shape));
    for (const name of ["example", "brand"] as const) {
      const d = DATASETS[name].data as unknown as Record<string, unknown[]>;
      for (const c of Object.keys(DataSchema.shape)) if (d[c]?.length) covered.delete(c);
    }
    expect([...covered]).toEqual([]);
  });
});
