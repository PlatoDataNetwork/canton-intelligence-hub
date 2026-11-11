// @vitest-environment node
/**
 * The split seed (scripts/cloud-seed-sql.mjs): small standalone files that a person can paste into the
 * Cloud SQL editor (upsert/) or Lovable's agent can run without UPDATE rights (insert/). Reading the rows
 * back out of the SQL must give exactly the dataset, every file must fit the size limit, and the verify
 * query must expect the dataset's own counts. Each dashboard runs this against its own data.
 * (Executed against a real Postgres for the 1.3.2 release; this test needs none.)
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";

import { DATASETS } from "./datasets";

const ROOT = path.resolve(__dirname, "../..");
const dirs: string[] = [];
afterAll(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })));

const gen = (data: unknown, maxKb: number) => {
  const dir = mkdtempSync(path.join(tmpdir(), "seed-"));
  dirs.push(dir);
  writeFileSync(path.join(dir, "data.json"), JSON.stringify(data));
  execFileSync(
    "node",
    [
      "scripts/cloud-seed-sql.mjs",
      path.join(dir, "data.json"),
      "--out",
      path.join(dir, "out"),
      "--max-kb",
      String(maxKb),
    ],
    { cwd: ROOT, stdio: "pipe" },
  );
  const out = path.join(dir, "out");
  const read = (form: string) =>
    readdirSync(path.join(out, form))
      .sort()
      .map((f) => readFileSync(path.join(out, form, f), "utf8"));
  return {
    upsert: read("upsert"),
    insert: read("insert"),
    verify: readFileSync(path.join(out, "99-verify.sql"), "utf8"),
    table: readFileSync(path.join(out, "00-table.sql"), "utf8"),
  };
};

const ROW = /^ {2}\('((?:[^']|'')*)', '((?:[^']|'')*)', \$doc\$(.*)\$doc\$::jsonb\),?$/;
const rowsOf = (files: string[]) =>
  files.flatMap((f) =>
    f
      .split("\n")
      .filter((l) => l.startsWith("  ("))
      .map((l) => {
        const m = ROW.exec(l);
        if (!m) throw new Error(`unparsed row: ${l.slice(0, 80)}`);
        return {
          collection: m[1]!.replace(/''/g, "'"),
          id: m[2]!.replace(/''/g, "'"),
          data: JSON.parse(m[3]!),
        };
      }),
  );

describe.each(Object.entries(DATASETS))("split seed, dataset %s", (_name, set) => {
  const raw = set.data as unknown as Record<string, { id: string }[]>;
  const docs = Object.entries(raw).flatMap(([c, d]) =>
    Array.isArray(d) ? d.map((x) => ({ c, x })) : [],
  );

  it.each([50, 8])("round-trips every document at ≤ %i KB per file", (kb) => {
    const s = gen(raw, kb);
    expect(s.upsert.length).toBe(s.insert.length);
    if (kb === 8) expect(s.upsert.length).toBeGreaterThan(1);
    for (const [form, files] of [
      ["upsert", s.upsert],
      ["insert", s.insert],
    ] as const)
      files.forEach((f) => {
        // One complete statement per file, so a truncated paste fails instead of landing half a dataset.
        expect(f.match(/^insert into public\.dashboard_docs /gm)?.length).toBe(1);
        expect(f.trimEnd().endsWith(";")).toBe(true);
        expect(f).toContain(
          form === "upsert" ? "do update set data = excluded.data" : "do nothing;",
        );
        const rows = f.split("\n").filter((l) => l.startsWith("  (")).length;
        if (rows > 1) expect(Buffer.byteLength(f)).toBeLessThanOrEqual(kb * 1024);
      });
    const back = rowsOf(s.upsert);
    expect(back).toEqual(rowsOf(s.insert));
    expect(back.length).toBe(docs.length);
    const byKey = new Map(back.map((r) => [`${r.collection}/${r.id}`, r.data]));
    expect(byKey.size).toBe(docs.length);
    for (const { c, x } of docs) {
      const { id, ...data } = x;
      expect(byKey.get(`${c}/${id}`), `${c}/${id}`).toEqual(JSON.parse(JSON.stringify(data)));
    }
  });

  it("verifies against the dataset's own counts and the policies", () => {
    const s = gen(raw, 50);
    for (const [c, d] of Object.entries(raw))
      if (Array.isArray(d) && d.length) expect(s.verify).toContain(`  ('${c}', ${d.length})`);
    expect(s.verify).toContain("from pg_policies");
    expect(s.table).toBe(
      readFileSync(
        path.join(ROOT, "supabase/migrations/20261016000000_dashboard_docs.sql"),
        "utf8",
      ),
    );
  });
});

// The committed seed is a second copy of the dataset, and the tests above only check it against itself.
// Martı's committed seed still carried an image the dataset had dropped: every check passed, because the
// snapshot was right, and the broken image would have shown only once Cloud data took over. So the
// committed supabase/seed/ must be byte-identical to a fresh run of the generator on the active data.
// (The template ships no seed of its own; a dashboard that has one is checked.)
// Expected right after a template sync that changes the table SQL or the generator (1.4.0 does): the seed
// was right for the old template, not for this one. Nothing is broken; regenerate and commit.
const STALE =
  "stale seed. Run node scripts/cloud-seed-sql.mjs and commit supabase/seed/. Expected right after a " +
  "template sync that changes the table SQL or the generator (1.4.0 does); otherwise the data changed " +
  "without the seed.";

describe("committed seed", () => {
  const SEED = path.join(ROOT, "supabase/seed");
  const has = (() => {
    try {
      return readdirSync(SEED).length > 0;
    } catch {
      return false;
    }
  })();
  const walk = (d: string, base = d): string[] =>
    readdirSync(d, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory()
        ? walk(path.join(d, e.name), base)
        : [path.relative(base, path.join(d, e.name))],
    );

  it.skipIf(!has)(
    "matches a fresh `node scripts/cloud-seed-sql.mjs` of src/dashboard.data.json",
    () => {
      const dir = mkdtempSync(path.join(tmpdir(), "seed-fresh-"));
      dirs.push(dir);
      execFileSync("node", ["scripts/cloud-seed-sql.mjs", "--out", dir], {
        cwd: ROOT,
        stdio: "pipe",
      });
      const want = walk(dir).sort(),
        got = walk(SEED).sort();
      expect(got, STALE).toEqual(want);
      for (const f of want)
        expect(
          readFileSync(path.join(SEED, f), "utf8") === readFileSync(path.join(dir, f), "utf8"),
          `${f}: ${STALE}`,
        ).toBe(true);
    },
  );
});

// The publishable key ships in every page bundle. Supabase's default privileges give a new table INSERT,
// UPDATE, DELETE, TRUNCATE, REFERENCES and TRIGGER for anon and authenticated; RLS alone stood between the
// public key and an empty table on COPR, SNES and Martı (found by Martı). The table SQL must revoke them,
// and the verify query must check grants as well as policies: a policy-only check passed on all four.
// (Both run on a real Postgres with Supabase's default privileges for the 1.4.0 release.)
describe("public key privileges", () => {
  const table = readFileSync(
    path.join(ROOT, "supabase/migrations/20261016000000_dashboard_docs.sql"),
    "utf8",
  ).toLowerCase();

  it("the table SQL revokes every write grant from anon and authenticated", () => {
    const m = /revoke ([a-z, ]+)\s+on public\.dashboard_docs from anon, authenticated;/.exec(
      table.replace(/\s+/g, " "),
    );
    expect(m, "revoke statement").not.toBeNull();
    for (const p of ["insert", "update", "delete", "truncate", "references", "trigger"])
      expect(m![1], p).toContain(p);
    expect(table.indexOf("revoke ")).toBeGreaterThan(table.indexOf("grant select"));
  });

  it("the verify query checks grants, not only policies", () => {
    const s = gen(DATASETS.example.data, 50).verify;
    expect(s).toContain("from pg_policies");
    expect(s).toContain("information_schema.role_table_grants");
    expect(s).toMatch(/grantee in \('anon', 'authenticated'\)/);
  });
});

// supabase/migrations/ holds schema only. A seed filed there is an upsert, so applying the repo's
// migrations is not a no-op but a revert: QUCY's 20261017150000_dashboard_seed.sql would have put back
// five pre-1.4.0 documents, and SNES's old seed migration would have dropped Amjad's editorial risk flags.
// The freshness test above looked only at supabase/seed/; this looks at where else a seed can hide.
describe("no data in migrations", () => {
  const dir = path.join(ROOT, "supabase/migrations");
  const sql = (() => {
    try {
      return readdirSync(dir).filter((f) => f.endsWith(".sql"));
    } catch {
      return [];
    }
  })();

  it("no migration inserts rows into dashboard_docs", () => {
    const seeds = sql.filter((f) =>
      /insert\s+into\s+(public\.)?dashboard_docs\b/i.test(readFileSync(path.join(dir, f), "utf8")),
    );
    expect(
      seeds,
      "seed rows in supabase/migrations/: delete these files (the table migration stays); rows live in " +
        "supabase/seed/ only. Applying them would revert Cloud to the data they were made from.",
    ).toEqual([]);
  });
});
