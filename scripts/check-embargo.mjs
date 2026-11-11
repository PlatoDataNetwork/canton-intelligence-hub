// Embargo guard. The bundled snapshot (src/dashboard.data.json) ships inside the public site, so a release's
// text must not be in it before its embargo lifts. Fails when a campaign whose `embargo` is still in the
// future carries release content. Runs before every build (npm "prebuild") and in the tests.
// Usage: node scripts/check-embargo.mjs [data.json] [--now=ISO]
import { readFileSync } from "node:fs";

const args = process.argv.slice(2);
const file =
  args.find((a) => !a.startsWith("--")) || new URL("../src/dashboard.data.json", import.meta.url);
const nowArg = args.find((a) => a.startsWith("--now="));
const now = nowArg ? Date.parse(nowArg.slice(6)) : Date.now();
const CONTENT = ["releaseHeadline", "subhead", "body", "facts", "quotes", "review"];

const data = JSON.parse(readFileSync(file, "utf8"));
const bad = (data.campaigns || []).flatMap((c) => {
  const t = c.embargo ? Date.parse(c.embargo) : NaN;
  if (isNaN(t) || t <= now) return [];
  const held = CONTENT.filter((k) => c[k] !== undefined && !(Array.isArray(c[k]) && !c[k].length));
  return held.length
    ? [`${c.id}: embargoed until ${c.embargo}, but the snapshot holds ${held.join(", ")}`]
    : [];
});
if (bad.length) {
  console.error(
    "Embargo guard: release content is in the public bundle before its embargo.\n  " +
      bad.join("\n  "),
  );
  console.error(
    "Keep it in Lovable Cloud (not the snapshot) until the embargo lifts, or remove it.",
  );
  process.exit(1);
}
console.log("Embargo guard: nothing embargoed in the snapshot.");
