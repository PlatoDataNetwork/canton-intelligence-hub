import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

// Regression: saved index price readings (cip_index_ticks) are public only as complete rows,
// and the Index charts' reader still requests the columns those rows carry.
const dir = join(process.cwd(), "drizzle/migrations");
const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
const latestPolicy = (() => {
  let found = "";
  for (const f of files) {
    const sql = readFileSync(join(dir, f), "utf8");
    const m = sql.match(/CREATE POLICY "Public read index ticks"[\s\S]*?;/i);
    if (m) found = m[0];
  }
  return found;
})();

describe("saved index price readings", () => {
  it("public read rule only lets complete readings through", () => {
    expect(latestPolicy).toMatch(/TO anon, authenticated/i);
    expect(latestPolicy).toMatch(/USING \(ts IS NOT NULL AND \(pure IS NOT NULL OR extended IS NOT NULL\)\)/i);
    expect(latestPolicy).not.toMatch(/USING \(true\)/i);
  });

  it("Index charts still read time and both index levels", () => {
    const route = readFileSync(join(process.cwd(), "src/routes/api/public/cip-compare.ts"), "utf8");
    expect(route).toMatch(/from\("cip_index_ticks"\)\.select\("ts,pure,extended"\)/);
    expect(route).toMatch(/ticks: \(ticks \?\? \[\]\)/);
  });
});
