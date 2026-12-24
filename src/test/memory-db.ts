/* A small in-memory stand-in for the database client: only the calls the writing jobs make. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Row = Record<string, any>;
export const tables: Record<string, Row[]> = {};
const KEYS: Record<string, string> = { feed_articles: "url", feed_sync_state: "key", intel_articles: "slug" };
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

export function resetDb() { for (const t of Object.keys(tables)) delete tables[t]; }
export const table = (name: string) => (tables[name] ??= []);
/** Forgets when each job last wrote, so a test about another rule can run a job again at once. */
export const clearWriteClock = () => { tables["feed_sync_state"] = table("feed_sync_state").filter((r) => !String(r["key"]).startsWith("write-clock:")); };
export const stateOf = (key: string): Row => table("feed_sync_state").find((r) => r["key"] === key)?.["value"] ?? {};

function from(name: string) {
  const filters: ((r: Row) => boolean)[] = [];
  let cols = "*", patch: Row | null = null, single = false, window: [number, number] | null = null, sort: [string, boolean] | null = null;
  const run = () => {
    let hit = table(name).filter((r) => filters.every((f) => f(r)));
    if (patch) { for (const r of hit) Object.assign(r, clone(patch)); return { data: null, error: null }; }
    if (sort) { const [k, asc] = sort; hit = [...hit].sort((a, b) => (String(a[k]) < String(b[k]) ? -1 : 1) * (asc ? 1 : -1)); }
    if (cols === "written:value->written") hit = hit.map((r) => ({ written: r["value"]?.written ?? null }));
    const data = clone(window ? hit.slice(window[0], window[1] + 1) : hit);
    return single ? { data: data[0] ?? null, error: null } : { data, error: null };
  };
  const q: Row = {
    select: (c: string) => { cols = c; return q; },
    eq: (k: string, v: unknown) => { filters.push((r) => r[k] === v); return q; },
    neq: (k: string, v: unknown) => { filters.push((r) => r[k] !== v); return q; },
    is: (k: string, v: unknown) => { const [col, key] = k.split("->>"); filters.push((r) => (key ? r[col!]?.[key] ?? null : r[k] ?? null) === v); return q; },
    gte: (k: string, v: string) => { filters.push((r) => r[k] != null && r[k] >= v); return q; },
    in: (k: string, v: unknown[]) => { filters.push((r) => v.includes(r[k])); return q; },
    order: (k: string, o?: { ascending?: boolean }) => { sort ??= [k, o?.ascending !== false]; return q; },
    range: (a: number, b: number) => { window = [a, b]; return q; },
    limit: (n: number) => { window = [0, n - 1]; return q; },
    maybeSingle: () => { single = true; return q; },
    update: (p: Row) => { patch = p; return q; },
    upsert: async (value: Row | Row[], o: { ignoreDuplicates?: boolean } = {}) => {
      const key = KEYS[name] ?? "id", rows = table(name);
      for (const v of clone(Array.isArray(value) ? value : [value])) {
        const at = rows.findIndex((r) => r[key] === v[key]);
        if (at < 0) rows.push(v); else if (!o.ignoreDuplicates) rows[at] = { ...rows[at], ...v };
      }
      return { error: null };
    },
    then: (ok: (v: unknown) => unknown, no?: (e: unknown) => unknown) => Promise.resolve(run()).then(ok, no),
  };
  return q;
}
export const memoryDb = { from };
