// @vitest-environment node
/**
 * Docs cite CLAUDE.md rules by title, never by number: inserting a rule renumbers the rest, and three
 * numbered references silently pointed at the wrong rule after 1.3.2 added rule 7. Every cited title must
 * be a rule heading in CLAUDE.md, and no doc may cite a rule by number.
 * In the template every doc is checked. In a dashboard only the files the template manages (the engine
 * paths in template.json): a dashboard's own build report is a dated record, and its rule numbers were right
 * on the day it was written (Martı's are).
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = path.resolve(__dirname, "../..");
const files = execFileSync("git", ["ls-files", "*.md", "*.ts", "*.tsx", "*.mjs"], {
  cwd: ROOT,
  encoding: "utf8",
})
  .split("\n")
  .filter(Boolean)
  .filter((f) => {
    const meta = JSON.parse(readFileSync(path.join(ROOT, "template.json"), "utf8"));
    if (meta.commit == null) return true;
    return (meta.engine as string[]).some((p) => f === p || f.startsWith(p.replace(/\/?$/, "/")));
  });
const titles = [
  ...readFileSync(path.join(ROOT, "CLAUDE.md"), "utf8").matchAll(/^\d+\. \*\*(.+?)\.?\*\*/gm),
].map((m) => m[1]!.replace(/\.$/, ""));

describe("references to CLAUDE.md rules", () => {
  it("finds the rules", () => expect(titles.length).toBeGreaterThan(5));
  it("cite a rule by its title, and the title exists", () => {
    const bad: string[] = [];
    for (const f of files) {
      const s = readFileSync(path.join(ROOT, f), "utf8");
      for (const m of s.matchAll(/CLAUDE\.md,? rule (\d+)/g))
        bad.push(`${f}: cites rule ${m[1]} by number`);
      for (const m of s.matchAll(/CLAUDE\.md rule “([^”]+)”/g))
        if (!titles.includes(m[1]!)) bad.push(`${f}: no CLAUDE.md rule titled “${m[1]}”`);
    }
    expect(bad).toEqual([]);
  });
});
