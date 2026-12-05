// Run with Bun after contract edits; generated types come from the exact shared spec.
import { mkdirSync, mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { OPENAPI, OPENAPI_V2 } from "../src/lib/public-api/openapi.ts";
const tmp = mkdtempSync(join(tmpdir(), "canton-openapi-"));
mkdirSync("src/lib/public-api/generated", { recursive: true });
try {
  for (const [version, spec] of [["v1", OPENAPI], ["v2", OPENAPI_V2]]) {
    const input = join(tmp, `${version}.json`);
    writeFileSync(input, JSON.stringify(spec));
    const result = spawnSync("bunx", ["openapi-typescript@7.13.0", input, "-o", `src/lib/public-api/generated/${version}.d.ts`], { stdio: "inherit" });
    if (result.status !== 0) throw new Error(`Failed to generate ${version} API types`);
  }
} finally { rmSync(tmp, { recursive: true, force: true }); }
