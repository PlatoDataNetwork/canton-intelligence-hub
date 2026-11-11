// Compares the live Lovable Cloud rows with src/dashboard.data.json, document by document, and exits 1 on
// any difference. Counts cannot show a stale or wrong document; this can (QUCY had five wrong documents
// that every count-based check passed). From SNES's scripts/snes-cloud-diff.mjs.
//
// Values are compared parsed, never as text: Postgres JSONB stores numbers canonically, so 31.0 comes back
// as 31, and a text diff reports drift on every price that lands on a whole number (Martı). Key order does
// not matter either. Never "fix" a difference by rewriting the snapshot to match the database: decide which
// side is right, then change that one.
//
// Read-only. It uses the publishable key and the table's public select policy, and never prints the key.
// The URL and key come from the environment (VITE_SUPABASE_URL / SUPABASE_URL and
// VITE_SUPABASE_PUBLISHABLE_KEY / SUPABASE_PUBLISHABLE_KEY), else from a local .env.
//
// Usage: node scripts/cloud-diff.mjs [data.json]
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { isDeepStrictEqual } from "node:util";

/** The diff itself, pure, so it can be tested without a database. */
export function diffDocs(data, rows) {
  const strip = ({ id: _id, ...rest }) => rest;
  const want = new Map(),
    have = new Map();
  for (const [c, docs] of Object.entries(data))
    if (Array.isArray(docs)) for (const d of docs) want.set(`${c}|${d.id}`, strip(d));
  for (const r of rows) have.set(`${r.collection}|${r.id}`, strip(r.data || {}));
  const out = { same: [], different: [], missing: [], extra: [] };
  for (const [k, w] of want)
    (!have.has(k)
      ? out.missing
      : isDeepStrictEqual(w, have.get(k))
        ? out.same
        : out.different
    ).push(k);
  for (const k of have.keys()) if (!want.has(k)) out.extra.push(k);
  /** Top-level keys that differ in one document, for the report. */
  out.keysOf = (k) => {
    const w = want.get(k) || {},
      h = have.get(k) || {};
    return [...new Set([...Object.keys(w), ...Object.keys(h)])]
      .filter((x) => !isDeepStrictEqual(w[x], h[x]))
      .sort();
  };
  return out;
}

function env(root) {
  const file = path.join(root, ".env");
  const local = existsSync(file)
    ? Object.fromEntries(
        readFileSync(file, "utf8")
          .split("\n")
          .filter((l) => l.includes("=") && !l.trimStart().startsWith("#"))
          .map((l) => [
            l.slice(0, l.indexOf("=")).trim(),
            l
              .slice(l.indexOf("=") + 1)
              .trim()
              .replace(/^"|"$/g, ""),
          ]),
      )
    : {};
  const get = (...k) => k.map((x) => process.env[x] || local[x]).find(Boolean);
  return {
    url: get("VITE_SUPABASE_URL", "SUPABASE_URL")?.replace(/\/+$/, ""),
    key: get("VITE_SUPABASE_PUBLISHABLE_KEY", "SUPABASE_PUBLISHABLE_KEY"),
  };
}

async function main() {
  const root = path.resolve(import.meta.dirname, "..");
  const file = process.argv[2]
    ? path.resolve(process.argv[2])
    : path.join(root, "src/dashboard.data.json");
  const { url, key } = env(root);
  if (!url || !key)
    throw new Error(
      "No Cloud URL or publishable key: set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY",
    );
  const rows = [];
  for (let off = 0; ; off += 1000) {
    const r = await fetch(
      `${url}/rest/v1/dashboard_docs?select=collection,id,data&order=collection,id&limit=1000&offset=${off}`,
      { headers: { apikey: key, Authorization: `Bearer ${key}` } },
    );
    if (!r.ok) throw new Error(`HTTP ${r.status} ${(await r.text()).slice(0, 200)}`);
    const page = await r.json();
    rows.push(...page);
    if (page.length < 1000) break;
  }
  const d = diffDocs(JSON.parse(readFileSync(file, "utf8")), rows);
  console.log(
    `Cloud rows ${rows.length}: identical ${d.same.length}, different ${d.different.length}, ` +
      `missing from Cloud ${d.missing.length}, only in Cloud ${d.extra.length}`,
  );
  const by = {};
  for (const k of d.different) (by[k.split("|")[0]] ??= []).push(k);
  for (const [c, ks] of Object.entries(by).sort())
    console.log(
      `  ${c}: ${ks.length} differ, e.g. ${ks[0].split("|")[1]} (keys ${d.keysOf(ks[0]).slice(0, 8).join(", ")})`,
    );
  if (d.missing.length) console.log(`  missing from Cloud: ${d.missing.slice(0, 8).join(" ")}`);
  if (d.extra.length) console.log(`  only in Cloud: ${d.extra.slice(0, 8).join(" ")}`);
  if (d.different.length || d.missing.length || d.extra.length) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
