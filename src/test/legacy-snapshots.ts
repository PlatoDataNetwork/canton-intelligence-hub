/* The real datasets of the dashboards that predate the template, pinned to the pushed commits their
   migrations start from. Read with `git show <rev>:<path>` from the sibling checkout, so a repo that is
   mid-migration (files moved, branch switched) still yields the same bytes. Missing checkout or commit →
   null, and the tests that use it skip. Nothing here is copied into this repo. */
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";

const SIB = path.resolve(__dirname, "../../..");

export type LegacySnapshot = {
  name: string;
  repo: string;
  rev: string;
  file: string;
  /** The company's ticker (fromLegacy puts the live quote on that series). */
  self: string;
  /** market[] id of the event-study benchmark. */
  bench: string;
};

export const LEGACY: LegacySnapshot[] = [
  {
    name: "copr",
    repo: "copr",
    rev: "ab5e9c7",
    file: "src/copr/data.json",
    self: "COPR",
    bench: "copx",
  },
  {
    name: "snes",
    repo: "snes-2b5826a2",
    rev: "a9d701d",
    file: "src/dash/data.json",
    self: "SNES",
    bench: "iwm",
  },
  {
    name: "qucy",
    repo: "qucy",
    rev: "aae0240",
    file: "src/data/qucy-snapshot.json",
    self: "QUCY",
    bench: "iwm",
  },
];

/**
 * "absent": the sibling checkout is not on this machine (another machine, Lovable's CI): the fixture skips.
 * "unreadable": the checkout exists but the pinned commit or file cannot be read: a failure, never a skip.
 */
export function legacyStatus(s: LegacySnapshot): "ok" | "absent" | "unreadable" {
  if (!existsSync(path.join(SIB, s.repo, ".git"))) return "absent";
  return readLegacy(s) ? "ok" : "unreadable";
}

export function readLegacy(s: LegacySnapshot): Record<string, unknown> | null {
  try {
    const out = execFileSync("git", ["-C", path.join(SIB, s.repo), "show", `${s.rev}:${s.file}`], {
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
      stdio: ["ignore", "pipe", "ignore"],
    });
    return JSON.parse(out) as Record<string, unknown>;
  } catch {
    return null;
  }
}
