import { StateReadError, StateWriteError, type StateRow, type StateStore } from "./state-store";

/** In-memory StateStore for tests: same contract as the database one, plus switches to make reads or writes fail. */
export function memoryStateStore(seed: Record<string, unknown> = {}) {
  const rows = new Map<string, { value: unknown; updatedAt: string }>();
  let tick = 0;
  const stamp = () => `t${String(++tick).padStart(8, "0")}`;
  for (const [key, value] of Object.entries(seed)) rows.set(key, { value: structuredClone(value), updatedAt: stamp() });
  const control = { failReads: 0, failWrites: 0, reads: 0, writes: 0, beforeGet: null as null | ((key: string) => void | Promise<void>) };
  const store: StateStore = {
    async get<T>(key: string) {
      control.reads++;
      if (control.beforeGet) await control.beforeGet(key);
      if (control.failReads > 0) { control.failReads--; throw new StateReadError(); }
      const r = rows.get(key);
      return r ? ({ key, value: structuredClone(r.value) as T, updatedAt: r.updatedAt } satisfies StateRow<T>) : null;
    },
    async put(key, value) {
      if (control.failWrites > 0) { control.failWrites--; throw new StateWriteError(); }
      control.writes++;
      const updatedAt = stamp(); rows.set(key, { value: structuredClone(value), updatedAt }); return updatedAt;
    },
    async cas(key, value, expected) {
      if (control.failWrites > 0) { control.failWrites--; throw new StateWriteError(); }
      const cur = rows.get(key);
      if (expected === null ? !!cur : cur?.updatedAt !== expected) return null;
      control.writes++;
      const updatedAt = stamp(); rows.set(key, { value: structuredClone(value), updatedAt }); return updatedAt;
    },
    async range<T>(prefix: string, opts: { desc?: boolean; limit?: number; offset?: number; upTo?: string } = {}) {
      control.reads++;
      if (control.failReads > 0) { control.failReads--; throw new StateReadError(); }
      const keys = [...rows.keys()].filter((k) => k.startsWith(prefix) && (!opts.upTo || k <= opts.upTo)).sort();
      if (opts.desc) keys.reverse();
      return keys.slice(opts.offset ?? 0, (opts.offset ?? 0) + (opts.limit ?? 100)).map((key) => ({ key, value: structuredClone(rows.get(key)!.value) as T, updatedAt: rows.get(key)!.updatedAt }));
    },
  };
  return { store, control, peek: <T,>(key: string) => rows.get(key)?.value as T | undefined, keys: () => [...rows.keys()].sort() };
}
