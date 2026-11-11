/**
 * Nothing gets thrown away. zod's z.object strips keys it does not know, silently, so a dataset loaded
 * through DataSchema can lose data without any error. This walks every document of every dataset against
 * the contract and fails on each key the schema would drop, and on each collection the contract lacks.
 *
 * Datasets: the examples in this repo, plus the real snapshots of the dashboards that predate the template
 * (read from sibling checkouts at pinned, pushed commits; a missing checkout is skipped, not failed). Legacy exports go through
 * fromLegacy (src/dash/legacy.ts), the same mapping the repo migrations use.
 *
 * Two gates:
 * 1. Key paths (primary): after the mapping, zod must not strip a single key from any document.
 * 2. Values (second net, per document): the mapping may rename and restructure, so each raw document's
 *    scalar values, counted with repeats, must all be present in the document it was mapped into.
 *    Counting repeats matters: a dataset full of 12s and 0s would hide a dropped 12 from a mere "it
 *    appears somewhere" check. Strings compare case-insensitively (impact "Critical" → "critical").
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { z } from "zod";

import { fromLegacy, fromLegacyTraced } from "@/dash/legacy";
import { DataSchema } from "@/dash/schema";

import activeConfig from "@/dashboard.config";

import { LEGACY, legacyStatus, readLegacy } from "./legacy-snapshots";

const ROOT = path.resolve(__dirname, "../..");

/** Datasets to audit: the examples (files in this repo) and the pinned legacy snapshots. */
const EXAMPLES = [
  {
    name: "examples/example",
    file: path.join(ROOT, "examples/example/dashboard.data.json"),
    self: "EXLI",
  },
  {
    name: "examples/copr",
    file: path.join(ROOT, "examples/copr/dashboard.data.json"),
    self: "COPR",
  },
];
/** The dashboard's own data: always audited, and a missing file is a failure (never a skip). */
const ACTIVE = {
  name: "active (src/dashboard.data.json)",
  file: path.join(ROOT, "src/dashboard.data.json"),
  self: activeConfig.company.ticker,
};
export const SNAPSHOTS: {
  name: string;
  self: string;
  load: () => Record<string, unknown> | null;
}[] = [
  {
    name: ACTIVE.name,
    self: ACTIVE.self,
    load: () => JSON.parse(readFileSync(ACTIVE.file, "utf8")) as Record<string, unknown>,
  },
  ...EXAMPLES.map((e) => ({
    name: e.name,
    self: e.self,
    load: () =>
      existsSync(e.file)
        ? (JSON.parse(readFileSync(e.file, "utf8")) as Record<string, unknown>)
        : null,
  })),
  ...LEGACY.map((l) => ({ name: `${l.name} @${l.rev}`, self: l.self, load: () => readLegacy(l) })),
];

type Any = z.ZodTypeAny;
const def = (s: Any) => s._def as Record<string, unknown> & { typeName: string };

/** Keys the schema would drop from `v`, as JSON-ish paths. Unions take the branch that parses and drops least. */
export function dropped(s: Any, v: unknown, at: string): string[] {
  const d = def(s);
  switch (d.typeName) {
    case "ZodOptional":
    case "ZodNullable":
    case "ZodDefault":
    case "ZodReadonly":
      return v == null ? [] : dropped(d["innerType"] as Any, v, at);
    case "ZodEffects":
      return dropped(d["schema"] as Any, v, at);
    case "ZodLazy":
      return dropped((d["getter"] as () => Any)(), v, at);
    case "ZodArray":
      return Array.isArray(v)
        ? v.flatMap((x, i) => dropped(d["type"] as Any, x, `${at}[${i}]`))
        : [];
    case "ZodTuple": {
      if (!Array.isArray(v)) return [];
      const items = d["items"] as Any[],
        rest = d["rest"] as Any | null;
      return v.flatMap((x, i) => {
        const t = items[i] ?? rest;
        return t ? dropped(t, x, `${at}[${i}]`) : [`${at}[${i}] (tuple has no slot)`];
      });
    }
    case "ZodRecord":
      return v && typeof v === "object"
        ? Object.entries(v).flatMap(([k, x]) => dropped(d["valueType"] as Any, x, `${at}.${k}`))
        : [];
    case "ZodUnion":
    case "ZodDiscriminatedUnion": {
      const opts =
        (d["options"] as Any[] | Map<unknown, Any>) instanceof Map
          ? [...(d["options"] as Map<unknown, Any>).values()]
          : (d["options"] as Any[]);
      const fits = opts.filter((o) => o.safeParse(v).success).map((o) => dropped(o, v, at));
      return fits.length ? fits.sort((a, b) => a.length - b.length)[0]! : [];
    }
    case "ZodIntersection":
      return [...dropped(d["left"] as Any, v, at), ...dropped(d["right"] as Any, v, at)].filter(
        (k, i, a) => a.indexOf(k) === i,
      );
    case "ZodObject": {
      if (!v || typeof v !== "object" || Array.isArray(v)) return [];
      const shape = (s as z.AnyZodObject).shape as Record<string, Any>;
      const keep =
        d["unknownKeys"] === "passthrough" || def(d["catchall"] as Any).typeName !== "ZodNever";
      return Object.entries(v as Record<string, unknown>).flatMap(([k, x]) =>
        shape[k] ? dropped(shape[k], x, `${at}.${k}`) : keep ? [] : [`${at}.${k}`],
      );
    }
    default:
      return [];
  }
}

/** Every key the contract would drop from a dataset, grouped as "collection.field" with a count. */
export function audit(raw: Record<string, unknown>, self?: string) {
  const data = fromLegacy(raw, self ? { self } : {}) as Record<string, unknown>;
  const shape = DataSchema.shape as Record<string, Any>;
  const lost: Record<string, number> = {};
  for (const [c, docs] of Object.entries(data)) {
    if (!shape[c]) {
      lost[`${c} (whole collection)`] = Array.isArray(docs) ? docs.length : 1;
      continue;
    }
    for (const p of dropped(shape[c], docs, c)) {
      const key = p.replace(/\[\d+\]/g, "[]");
      lost[key] = (lost[key] || 0) + 1;
    }
  }
  return lost;
}

/** Scalar leaves of a value, counted: "s:<lowercase string>", "n:<number>", "b:<bool>". */
function leaves(v: unknown, into = new Map<string, number>()) {
  if (v == null) return into;
  if (Array.isArray(v)) v.forEach((x) => leaves(x, into));
  else if (typeof v === "object") Object.values(v).forEach((x) => leaves(x, into));
  else {
    const k = typeof v === "string" ? "s:" + v.toLowerCase() : `${(typeof v)[0]}:${String(v)}`;
    into.set(k, (into.get(k) || 0) + 1);
  }
  return into;
}

/** Per target document: values the raw documents mapped into it have that it does not (with repeats). */
export function lostValues(raw: Record<string, unknown>, self?: string) {
  const { data, trace } = fromLegacyTraced(raw, self ? { self } : {});
  const want = new Map<string, Map<string, number>>();
  for (const [c, docs] of Object.entries(raw)) {
    if (!Array.isArray(docs)) continue;
    for (const d of docs as { id: string }[]) {
      const to = trace.get(`${c}/${d.id}`) ?? `${c}/${d.id}`;
      leaves(d, (want.get(to) || want.set(to, new Map()).get(to))!);
    }
  }
  // Top-level scalars (export stamps) go into intel/meta.
  const scal = Object.entries(raw).filter(([, v]) => !Array.isArray(v));
  if (scal.length)
    scal.forEach(([, v]) =>
      leaves(v, (want.get("intel/meta") || want.set("intel/meta", new Map()).get("intel/meta"))!),
    );
  const out: string[] = [];
  for (const [to, need] of want) {
    const [c, ...rest] = to.split("/");
    const doc = ((data as Record<string, { id: string }[]>)[c!] || []).find(
      (x) => x.id === rest.join("/"),
    );
    const have = leaves(doc);
    for (const [k, n] of need) {
      const h = have.get(k) || 0;
      if (h < n) out.push(`${to}: ${k} ×${n - h}`);
    }
  }
  return out;
}

describe.each(SNAPSHOTS.map((s) => [s.name, s] as const))("contract loss: %s", (_n, snap) => {
  const raw = snap.load();

  it.skipIf(!raw)("keeps every key (gate 1)", () => {
    expect(audit(raw!, snap.self)).toEqual({});
  });

  it.skipIf(!raw)("keeps every value, per document (gate 2)", () => {
    expect(lostValues(raw!, snap.self)).toEqual([]);
  });

  it.skipIf(!raw)("validates against the contract after the legacy mapping", () => {
    const r = DataSchema.partial().safeParse(fromLegacy(raw!, { self: snap.self }));
    expect(r.success ? [] : r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`)).toEqual(
      [],
    );
  });
});

describe("fixture coverage: a skipped fixture is a failure, not a pass", () => {
  it("the dashboard's own data exists and is audited", () => {
    expect(existsSync(ACTIVE.file)).toBe(true);
  });
  it.each(LEGACY.map((l) => [`${l.name} @${l.rev}`, l] as const))(
    "%s: checkout absent (skip allowed) or readable, never present but unreadable",
    (_n, l) => {
      expect(legacyStatus(l)).not.toBe("unreadable");
    },
  );
});

describe("the loss audit itself", () => {
  it("counts repeated values: a dropped 12 is caught even when another 12 survives", () => {
    const lost = lostValues({
      capstructure: [{ id: "latest", outstanding: 12, mystery: 12 }],
    });
    expect(lost).toEqual(["intel/meta: n:12 ×1"]);
  });

  it("catches a dropped key and a missing collection", () => {
    const lost = audit({
      risks: [{ id: "r", risk: "x", level: "low", found: "f", response: "r", secret: 1 }],
      mystery: [{ id: "m" }],
    });
    expect(lost).toEqual({ "risks[].secret": 1, "mystery (whole collection)": 1 });
  });
});
