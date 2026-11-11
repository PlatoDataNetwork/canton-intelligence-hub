// Writes the SQL that loads a dataset into Lovable Cloud's dashboard_docs table, as a set of small
// standalone files rather than one statement. Rows are data, not schema: Lovable's migrations (drizzle) do
// not load them, Lovable Cloud gives no database password (so no `supabase db push`), and a seed of a few
// hundred KB is too big for one paste. So the seed is split (tested on SNES, 2026-10-17):
//
//   00-table.sql          the table, RLS policy, grants and realtime (the table migration, unchanged)
//   upsert/NN-rows.sql    `on conflict … do update`. For the Cloud SQL editor, run by Amjad. The only form
//                         that refreshes existing rows, so the only one for a RE-seed.
//   insert/NN-rows.sql    `on conflict … do nothing`. For Lovable's agent, whose connection (sandbox_exec)
//                         may insert but not update. Right for a first load into an empty table; wrong for a
//                         re-seed, because it skips rows that already exist.
//   99-verify.sql         row counts per collection against the dataset, and the table's policies.
//
// Every file is one complete statement with the same header and tail, at most --max-kb (default 50) unless
// a single document is bigger. A truncated paste fails loudly instead of landing half a dataset, and any
// file can be run again. Rows not in the dataset are left alone (delete them by hand).
//
// Usage: node scripts/cloud-seed-sql.mjs [data.json] [--out supabase/seed] [--max-kb 50]
//   data.json defaults to src/dashboard.data.json (the active company).
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const args = process.argv.slice(2);
const opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const pos = args.filter((a, i) => !a.startsWith("--") && !args[i - 1]?.startsWith("--"));
const file = pos[0] ? path.resolve(pos[0]) : path.join(root, "src/dashboard.data.json");
const out = path.resolve(opt("--out", path.join(root, "supabase/seed")));
const max = Number(opt("--max-kb", 50)) * 1024;
if (!(max > 0)) throw new Error("--max-kb must be a positive number");

const data = JSON.parse(readFileSync(file, "utf8"));
const q = (s) => "'" + String(s).replace(/'/g, "''") + "'";
const rows = [];
const counts = {};
for (const [collection, docs] of Object.entries(data)) {
  if (!Array.isArray(docs)) continue;
  for (const { id, ...doc } of docs) {
    const json = JSON.stringify(doc);
    if (json.includes("$doc$"))
      throw new Error(`${collection}/${id} contains the dollar-quote tag`);
    rows.push(`  (${q(collection)}, ${q(id)}, $doc$${json}$doc$::jsonb)`);
    counts[collection] = (counts[collection] || 0) + 1;
  }
}

const src = path.basename(file);
const head = (form, n, of) =>
  `-- Seed ${form} ${n} of ${of}: documents from ${src} (scripts/cloud-seed-sql.mjs).\n` +
  "insert into public.dashboard_docs (collection, id, data) values\n";
const TAIL = {
  upsert:
    "\non conflict (collection, id) do update set data = excluded.data, updated_at = now();\n",
  insert: "\non conflict (collection, id) do nothing;\n",
};

// Chunks by size, measured on the larger (upsert) form so both forms split identically.
const budget = max - Buffer.byteLength(head("upsert", 999, 999) + TAIL.upsert);
const chunks = [];
let cur = [],
  size = 0;
for (const r of rows) {
  const b = Buffer.byteLength(r) + 2;
  if (cur.length && size + b > budget) {
    chunks.push(cur);
    cur = [];
    size = 0;
  }
  cur.push(r);
  size += b;
}
if (cur.length) chunks.push(cur);

rmSync(out, { recursive: true, force: true });
for (const form of ["upsert", "insert"]) mkdirSync(path.join(out, form), { recursive: true });
writeFileSync(
  path.join(out, "00-table.sql"),
  readFileSync(path.join(root, "supabase/migrations/20261016000000_dashboard_docs.sql"), "utf8"),
);
const pad = Math.max(2, String(chunks.length).length);
chunks.forEach((c, i) => {
  const name = `${String(i + 1).padStart(pad, "0")}-rows.sql`;
  for (const form of ["upsert", "insert"])
    writeFileSync(
      path.join(out, form, name),
      head(form, i + 1, chunks.length) + c.join(",\n") + TAIL[form],
    );
});

const expected = Object.entries(counts)
  .map(([c, n]) => `  (${q(c)}, ${n})`)
  .join(",\n");
writeFileSync(
  path.join(out, "99-verify.sql"),
  `-- Verify the seed of ${src}: ${rows.length} documents in ${Object.keys(counts).length} collections.
-- Every row must say ok. A Lovable commit saying the seed was applied is not evidence; this query is.
with expected(collection, n) as (values
${expected}
), actual as (
  select collection, count(*)::int as n from public.dashboard_docs group by collection
)
select * from (
  select coalesce(e.collection, a.collection) as collection, e.n as expected, a.n as actual,
    case when e.n is null then 'extra (not in the dataset)'
         when a.n is null then 'MISSING'
         when a.n < e.n then 'SHORT'
         when a.n > e.n then 'extra rows'
         else 'ok' end as status
  from expected e full join actual a on a.collection = e.collection
) v
order by v.status <> 'ok' desc, v.collection;

-- Policies: exactly one, SELECT, for anon and authenticated. Policies say what RLS enforces now.
select policyname, cmd, roles from pg_policies where schemaname = 'public' and tablename = 'dashboard_docs';

-- Grants: what anon and authenticated keep if RLS is ever switched off or a permissive policy is added.
-- Every row must say ok: SELECT and nothing else. A write grant here is the public key one switch away
-- from emptying the table. (Run as the table owner or in the SQL editor; Lovable's agent sees only its
-- own grants, which is not the same as there being none.)
select grantee, privilege_type,
  case when privilege_type = 'SELECT' then 'ok' else 'REVOKE: public key can ' || lower(privilege_type) end as status
from information_schema.role_table_grants
where table_schema = 'public' and table_name = 'dashboard_docs' and grantee in ('anon', 'authenticated')
order by privilege_type <> 'SELECT' desc, grantee, privilege_type;
`,
);

const kb = (n) => (n / 1024).toFixed(0) + " KB";
console.log(
  `${rows.length} documents in ${Object.keys(counts).length} collections → ${chunks.length} chunk(s) of ≤ ${kb(max)} in ${path.relative(process.cwd(), out) || "."}/`,
);
console.log(
  "Run 00-table.sql, then every file of ONE form in order, then 99-verify.sql:\n" +
    "  upsert/  in the Cloud SQL editor (Amjad). Use this for any re-seed.\n" +
    "  insert/  through Lovable's agent, first load into an empty table only.",
);
