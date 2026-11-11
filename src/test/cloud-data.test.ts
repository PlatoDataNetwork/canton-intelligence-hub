import { describe, expect, it } from "vitest";

import { rowsToData, type Row } from "@/dash/cloud";

import { DATASETS } from "./datasets";

// The seed script stores each document as (collection, id, data without id); reading it back must give
// the dashboard exactly the snapshot it was made from.
describe.each(Object.entries(DATASETS))("Lovable Cloud rows, dataset %s", (_name, set) => {
  it("round-trip to the bundled snapshot", () => {
    const raw = set.data as unknown as Record<string, { id: string }[]>;
    const rows: Row[] = Object.entries(raw).flatMap(([collection, docs]) =>
      docs.map(({ id, ...data }) => ({ collection, id, data })),
    );
    // Not a magic floor. A dashboard may legitimately be small: Kool & The Gang has 83 documents,
    // because it has no security and nine collections are empty by design. What this guards against is
    // an EMPTY snapshot, which would make the per-collection loop below pass without comparing
    // anything (CLAUDE.md "Tests pass on every company, not just the example").
    const total = Object.values(raw).reduce((a, d) => a + d.length, 0);
    expect(rows.length).toBe(total);
    expect(total).toBeGreaterThan(0);
    const back = rowsToData(rows) as unknown as Record<string, { id: string }[]>;
    for (const [c, docs] of Object.entries(raw)) {
      const byId = (a: { id: string }[]) => [...a].sort((x, y) => x.id.localeCompare(y.id));
      expect(byId(back[c] ?? [])).toEqual(byId(docs));
    }
  });
});
