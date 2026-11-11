import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = path.resolve(__dirname, "../..");
const run = (file: string, now?: string) => {
  try {
    execFileSync("node", ["scripts/check-embargo.mjs", file, ...(now ? [`--now=${now}`] : [])], {
      cwd: ROOT,
      stdio: "pipe",
    });
    return 0;
  } catch (e) {
    return (e as { status: number }).status;
  }
};

describe("embargo guard (prebuild)", () => {
  it("passes the bundled snapshot and both examples", () => {
    for (const f of [
      "src/dashboard.data.json",
      "examples/example/dashboard.data.json",
      "examples/copr/dashboard.data.json",
    ])
      expect([f, run(f)]).toEqual([f, 0]);
  });

  it("fails on release text in the bundle before the embargo, and passes once it lifts", () => {
    const f = path.join(mkdtempSync(path.join(tmpdir(), "emb-")), "d.json");
    writeFileSync(
      f,
      JSON.stringify({
        campaigns: [{ id: "q3", name: "Q3", embargo: "2026-10-15T08:00:00-04:00", body: ["text"] }],
      }),
    );
    expect(run(f, "2026-10-15T07:00:00-04:00")).toBe(1);
    expect(run(f, "2026-10-15T08:00:00-04:00")).toBe(0);
  });
});
