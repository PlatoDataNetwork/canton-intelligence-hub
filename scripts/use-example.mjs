// Makes one of the bundled datasets the active company: copies examples/<name>/dashboard.{config.ts,
// content.ts,data.json,gaps.json} into src/ and examples/<name>/public/* into public/.
// Usage: node scripts/use-example.mjs example|copr
import { cpSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const name = process.argv[2];
const dir = path.join(root, "examples", name || "");
if (!name || !existsSync(dir)) throw new Error("Usage: node scripts/use-example.mjs example|copr");
for (const f of [
  "dashboard.config.ts",
  "dashboard.content.ts",
  "dashboard.data.json",
  "dashboard.gaps.json",
]) {
  cpSync(path.join(dir, f), path.join(root, "src", f));
  // examples/brand inherits the Example Lithium copy and overrides only what the non-issuer variant
  // changes, so its two .ts files import a sibling example. That import is relative, and these files
  // move one directory deeper when they become the active company. Re-point it, or the copy does not
  // compile. Nothing else in examples/ imports across directories.
  const dest = path.join(root, "src", f);
  if (f.endsWith(".ts")) {
    const src = readFileSync(dest, "utf8");
    const fixed = src.replace(
      /from "\.\.\/([A-Za-z0-9_-]+)\/dashboard\./g,
      'from "../examples/$1/dashboard.',
    );
    if (fixed !== src) writeFileSync(dest, fixed);
  }
}
if (existsSync(path.join(dir, "public")))
  cpSync(path.join(dir, "public"), path.join(root, "public"), { recursive: true });
console.log(`Active company: examples/${name}. Run npm test and npm run dev.`);
