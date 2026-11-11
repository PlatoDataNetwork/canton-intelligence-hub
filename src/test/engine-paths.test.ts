// @vitest-environment node
/**
 * The engine list in template.json decides what template-sync overwrites in every dashboard. Company-owned
 * paths must stay out of it (Lovable's src/start.ts, each dashboard's docs/screenshots/), and every doc the
 * template ships outside docs/screenshots/ must be in it, or the rollout silently skips it.
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = path.resolve(__dirname, "../..");
const engine: string[] = JSON.parse(readFileSync(path.join(ROOT, "template.json"), "utf8")).engine;
const inEngine = (f: string) => engine.some((p) => f === p || f.startsWith(p.replace(/\/?$/, "/")));
const tracked = execFileSync("git", ["ls-files", "docs"], { cwd: ROOT, encoding: "utf8" })
  .split("\n")
  .filter(Boolean);

describe("template.json engine paths", () => {
  it.each([
    "src/start.ts",
    "docs/screenshots/campaign-dark.webp",
    "docs/layout-baseline.json",
    "src/dashboard.config.ts",
    "src/dashboard.content.ts",
    "src/dashboard.data.json",
    "src/dashboard.gaps.json",
    "README.md",
    "AGENTS.md",
    "package.json",
    "supabase/seed/99-verify.sql",
    "public/favicon.ico",
  ])("leave the company file %s alone", (f) => expect(inEngine(f)).toBe(false));

  // Company-owned docs: each dashboard's own pictures and its own layout baseline.
  const companyDoc = (f: string) =>
    f.startsWith("docs/screenshots/") || f === "docs/layout-baseline.json";

  // Only in the template itself (template.json records no commit there): a dashboard keeps docs of its own
  // (research notes, a build report), which belong to the company, not the engine.
  const isTemplate =
    JSON.parse(readFileSync(path.join(ROOT, "template.json"), "utf8")).commit == null;

  it.runIf(isTemplate)("include every template doc outside the company-owned ones", () => {
    expect(tracked.filter((f) => !companyDoc(f) && !inEngine(f))).toEqual([]);
  });
});
