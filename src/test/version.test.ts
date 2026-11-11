/**
 * The version is recorded in three places and nothing checked that they agreed, so they drifted:
 * 1.5.0 and 1.5.1 shipped and were tagged while `template.json` and `package.json` still said 1.4.0,
 * which is the version every dashboard synced in that window wrote down as its origin.
 *
 * The expectation is the newest changelog heading in the README — the thing a person actually edits
 * when they ship — not either of the files being checked.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = path.resolve(__dirname, "../..");
const read = (f: string) => readFileSync(path.join(ROOT, f), "utf8");

/*
 * This runs in the TEMPLATE only. A dashboard built from it replaces README.md with its own, which has
 * no changelog to check against, and its `version` is whatever it last synced — not something it edits.
 * The discriminator is `template.json.commit`: the template records none, every dashboard records the
 * commit it was built from. Without this the test would fail on every real company while passing here,
 * which is the trap CLAUDE.md "Tests pass on every company, not just the example" names.
 */
const inTemplate = JSON.parse(read("template.json")).commit == null;

describe.skipIf(!inTemplate)("the version is the same everywhere", () => {
  const newest = /^### (\d+\.\d+\.\d+)/m.exec(read("README.md").split("## Changelog")[1] || "");

  it("the README changelog names a newest version", () => {
    expect(newest?.[1]).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it.each(["template.json", "package.json"])("%s records it", (f) => {
    expect([f, JSON.parse(read(f)).version]).toEqual([f, newest?.[1]]);
  });
});
