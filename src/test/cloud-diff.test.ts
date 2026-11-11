// @vitest-environment node
/**
 * scripts/cloud-diff.mjs: the live rows against the snapshot, document by document. It must not report
 * JSONB's canonical numbers as drift (31.0 comes back as 31), must not care about key order, must catch a
 * real change, and must exit 1 when anything differs, so a stale document cannot pass quietly.
 */
import { execFile } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";

// @ts-expect-error plain .mjs script, no types
import { diffDocs } from "../../scripts/cloud-diff.mjs";

import { DATASETS } from "./datasets";

const ROOT = path.resolve(__dirname, "../..");
type Row = { collection: string; id: string; data: Record<string, unknown> };
const rowsOf = (data: Record<string, unknown>): Row[] =>
  Object.entries(data).flatMap(([collection, docs]) =>
    Array.isArray(docs)
      ? docs.map(({ id, ...data }: { id: string }) => ({ collection, id, data }))
      : [],
  );

describe("cloud-diff", () => {
  it("finds no drift when Cloud returns 31 for the snapshot's 31.0, or keys in another order", () => {
    const snapshot = JSON.parse(
      '{"market":[{"id":"m","bars":[["2023-07-13",30.84,31.0,30.73]],"a":1,"b":2}]}',
    );
    const cloud = JSON.parse(
      '[{"collection":"market","id":"m","data":{"b":2,"bars":[["2023-07-13",30.84,31,30.73]],"a":1}}]',
    );
    const d = diffDocs(snapshot, cloud);
    expect([d.same.length, d.different, d.missing, d.extra]).toEqual([1, [], [], []]);
  });

  it("catches a changed value, a missing document and an extra one", () => {
    const snapshot = {
      metrics: [
        { id: "a", value: 256000, platform: "Instagram" },
        { id: "b", value: 1 },
      ],
    };
    const cloud = [
      { collection: "metrics", id: "a", data: { value: 256000, platform: "TikTok" } },
      { collection: "metrics", id: "z", data: { value: 2 } },
    ];
    const d = diffDocs(snapshot, cloud);
    expect(d.different).toEqual(["metrics|a"]);
    expect(d.keysOf("metrics|a")).toEqual(["platform"]);
    expect(d.missing).toEqual(["metrics|b"]);
    expect(d.extra).toEqual(["metrics|z"]);
  });

  it.each(Object.entries(DATASETS))("round-trips dataset %s with no difference", (_n, set) => {
    const data = set.data as unknown as Record<string, unknown>;
    const d = diffDocs(data, JSON.parse(JSON.stringify(rowsOf(data))));
    expect([d.different.length, d.missing.length, d.extra.length]).toEqual([0, 0, 0]);
    // Every document round-trips, counted against this dataset's own size rather than a fixed floor a
    // small dashboard could not clear. Stronger than the "> 100" it replaces: it says all of them.
    const total = Object.values(data as Record<string, unknown[]>).reduce(
      (a, docs) => a + (Array.isArray(docs) ? docs.length : 0),
      0,
    );
    expect([d.same.length, total > 0]).toEqual([total, true]);
  });

  describe("exit code, against a stand-in for the Cloud REST API", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "cloud-diff-"));
    let server: Server;
    let rows: Row[] = [];
    afterAll(() => {
      server?.close();
      rmSync(dir, { recursive: true, force: true });
    });
    const run = async (data: unknown) => {
      server ??= await new Promise<Server>((ok) => {
        const s = createServer((req, res) => {
          const off = Number(new URL(req.url!, "http://x").searchParams.get("offset") || 0);
          res.writeHead(req.headers["apikey"] === "pk-test" ? 200 : 401, {
            "content-type": "application/json",
          });
          res.end(JSON.stringify(rows.slice(off, off + 1000)));
        }).listen(0, () => ok(s));
      });
      const port = (server.address() as { port: number }).port;
      writeFileSync(path.join(dir, "data.json"), JSON.stringify(data));
      return new Promise<{ code: number; out: string }>((ok) =>
        execFile(
          "node",
          ["scripts/cloud-diff.mjs", path.join(dir, "data.json")],
          {
            cwd: ROOT,
            env: {
              ...process.env,
              VITE_SUPABASE_URL: `http://127.0.0.1:${port}`,
              VITE_SUPABASE_PUBLISHABLE_KEY: "pk-test",
            },
          },
          (err, stdout, stderr) =>
            ok({ code: err ? Number(err.code ?? 1) : 0, out: stdout + stderr }),
        ),
      );
    };

    it("exits 0 when Cloud matches, paging past 1000 rows, and never prints the key", async () => {
      const data = {
        market: Array.from({ length: 1500 }, (_, i) => ({ id: `m${i}`, close: 31.0 })),
      };
      rows = rowsOf(data);
      const r = await run(data);
      expect(r.out).toContain("identical 1500, different 0");
      expect(r.out).not.toContain("pk-test");
      expect(r.code).toBe(0);
    });

    it("exits 1 when one document differs", async () => {
      const data = { metrics: [{ id: "a", value: 1 }] };
      rows = [{ collection: "metrics", id: "a", data: { value: 2 } }];
      const r = await run(data);
      expect(r.out).toContain("different 1");
      expect(r.code).toBe(1);
    });
  });
});
