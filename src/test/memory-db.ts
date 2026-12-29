/* A small in-memory stand-in for the database client: only the calls the writing jobs make. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Row = Record<string, any>;
export const tables: Record<string, Row[]> = {};
const KEYS: Record<string, string> = { feed_articles: "url", feed_sync_state: "key", intel_articles: "slug" };
/** Unique over several columns, and the values a new row starts with. */
const UNIQUE: Record<string, string[]> = { social_posts: ["channel", "kind", "dedupe_key"] };
const DEFAULTS: Record<string, () => Row> = { social_posts: () => ({ status: "pending", created_at: new Date().toISOString() }) };
const ilike = (value: unknown, pattern: string) => new RegExp(`^${pattern.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/%/g, "[\\s\\S]*")}$`, "i").test(String(value ?? ""));
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

export function resetDb() { for (const t of Object.keys(tables)) delete tables[t]; }
export const table = (name: string) => (tables[name] ??= []);
/** Forgets when each job last wrote, so a test about another rule can run a job again at once. */
export const clearWriteClock = () => { tables["feed_sync_state"] = table("feed_sync_state").filter((r) => !String(r["key"]).startsWith("write-clock:")); };
export const stateOf = (key: string): Row => table("feed_sync_state").find((r) => r["key"] === key)?.["value"] ?? {};

function from(name: string) {
  const filters: ((r: Row) => boolean)[] = [];
  let cols = "*", patch: Row | null = null, remove = false, returning = false, single = false, window: [number, number] | null = null, sort: [string, boolean] | null = null;
  const run = () => {
    let hit = table(name).filter((r) => filters.every((f) => f(r)));
    if (remove) { tables[name] = table(name).filter((r) => !hit.includes(r)); return { data: null, error: null }; }
    if (patch) { for (const r of hit) Object.assign(r, clone(patch)); return { data: returning ? clone(hit) : null, error: null }; }
    if (sort) { const [k, asc] = sort; hit = [...hit].sort((a, b) => (String(a[k]) < String(b[k]) ? -1 : 1) * (asc ? 1 : -1)); }
    if (cols === "written:value->written") hit = hit.map((r) => ({ written: r["value"]?.written ?? null }));
    // "key,state:value->>state": plain columns plus text values read out of a JSON column, as the database returns them.
    else if (name === "feed_sync_state" && cols.includes("->>")) hit = hit.map((r) => Object.fromEntries(cols.split(",").map((c) => {
      const [, alias, col, path] = c.trim().match(/^(\w+):(\w+)->>(\w+)$/) ?? [];
      const v = alias ? r[col!]?.[path!] : r[c.trim()];
      return [alias ?? c.trim(), alias ? (v == null ? null : String(v)) : v];
    })));
    // "id,source:meta->>source_url,links:meta->source_links": values read out of a JSON column of any other table.
    else if (cols.includes("->")) hit = hit.map((r) => Object.fromEntries(cols.split(",").map((c) => {
      const [, alias, col, op, path] = c.trim().match(/^(\w+):(\w+)(->>?)(\w+)$/) ?? [];
      const v = alias ? r[col!]?.[path!] ?? null : r[c.trim()];
      return [alias ?? c.trim(), alias && op === "->>" && v != null ? String(v) : v];
    })));
    const data = clone(window ? hit.slice(window[0], window[1] + 1) : hit);
    return single ? { data: data[0] ?? null, error: null } : { data, error: null };
  };
  const q: Row = {
    select: (c: string) => { if (patch) returning = true; else cols = c; return q; },
    like: (k: string, v: string) => { filters.push((r) => String(r[k]).startsWith(v.replace(/%$/, ""))); return q; },
    ilike: (k: string, v: string) => { filters.push((r) => ilike(r[k], v)); return q; },
    /** Only "title.ilike.%a%b%,title.ilike.%c%", the one form the app sends. */
    or: (v: string) => { const parts = v.split(",").map((p) => p.split(".ilike.")); filters.push((r) => parts.some(([k, pattern]) => ilike(r[k!], pattern!))); return q; },
    filter: (k: string, _op: "match", v: string) => { filters.push((r) => new RegExp(v).test(String(r[k] ?? ""))); return q; },
    not: (k: string, _op: "is", _v: null) => { filters.push((r) => r[k] != null); return q; },
    lte: (k: string, v: string) => { filters.push((r) => r[k] != null && r[k] <= v); return q; },
    lt: (k: string, v: string) => { filters.push((r) => r[k] != null && r[k] < v); return q; },
    delete: () => { remove = true; return q; },
    /** Like the database: a second row with the same key is refused. */
    insert: (value: Row) => {
      const key = KEYS[name] ?? "id", rows = table(name), row = key === "id" ? { id: `${name}-${rows.length}`, ...DEFAULTS[name]?.(), ...clone(value) } : clone(value);
      const taken = rows.some((r) => (UNIQUE[name] ?? [key]).every((k) => r[k] === row[k]));
      if (!taken) rows.push(row);
      const error = taken ? { code: "23505", message: "duplicate key value violates unique constraint" } : null, saved = Promise.resolve({ error });
      return { select: () => ({ maybeSingle: async () => ({ data: taken ? null : clone(row), error }) }), then: saved.then.bind(saved) };
    },
    eq: (k: string, v: unknown) => { const [col, path] = k.split("->>"); filters.push((r) => (path ? r[col!]?.[path] : r[k]) === v); return q; },
    neq: (k: string, v: unknown) => { filters.push((r) => r[k] !== v); return q; },
    is: (k: string, v: unknown) => { const [col, key] = k.split("->>"); filters.push((r) => (key ? r[col!]?.[key] ?? null : r[k] ?? null) === v); return q; },
    gte: (k: string, v: string) => { filters.push((r) => r[k] != null && r[k] >= v); return q; },
    in: (k: string, v: unknown[]) => { filters.push((r) => v.includes(r[k])); return q; },
    order: (k: string, o?: { ascending?: boolean }) => { sort ??= [k, o?.ascending !== false]; return q; },
    range: (a: number, b: number) => { window = [a, b]; return q; },
    limit: (n: number) => { window = [0, n - 1]; return q; },
    maybeSingle: () => { single = true; return q; },
    update: (p: Row) => { patch = p; return q; },
    // Written at once; `.select()` afterwards returns the rows that were written (only the new ones with ignoreDuplicates).
    upsert: (value: Row | Row[], o: { ignoreDuplicates?: boolean } = {}) => {
      const key = KEYS[name] ?? "id", rows = table(name), written: Row[] = [];
      for (const v of clone(Array.isArray(value) ? value : [value])) {
        if (name === "feed_articles") v["updated_at"] = new Date().toISOString(); // the table's own trigger
        const at = rows.findIndex((r) => r[key] === v[key]);
        if (at < 0) { rows.push(v); written.push(v); } else if (!o.ignoreDuplicates) { rows[at] = { ...rows[at], ...v }; written.push(rows[at]!); }
      }
      const saved = Promise.resolve({ error: null });
      return { select: async () => ({ data: clone(written), error: null }), then: saved.then.bind(saved) };
    },
    then: (ok: (v: unknown) => unknown, no?: (e: unknown) => unknown) => Promise.resolve(run()).then(ok, no),
  };
  return q;
}
/** The two public article readers, with the database's own rule for a finished article. */
const finished = (r: Row) => r["status"] === "ok" && typeof r["article"]?.markdown === "string" && r["article"].markdown.trim().length > 0;
const rpc = async (name: string, args: Row) => ({
  error: null,
  data: name === "get_feed_article" ? clone(table("feed_articles").find((r) => r["url"] === args["_url"] && finished(r))?.["article"] ?? null)
    : name === "feed_rewritten_urls" ? table("feed_articles").filter((r) => args["_urls"].includes(r["url"]) && finished(r)).map((r) => r["url"]) : null,
});
export const memoryDb = { from, rpc };
