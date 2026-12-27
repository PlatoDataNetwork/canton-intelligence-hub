/**
 * Small key/value access to the service-only `feed_sync_state` table, with the two things the plain
 * client call does not give: a failed read THROWS (it is never mistaken for "no row"), and a write
 * can be made conditional on the row not having changed since it was read (compare-and-set).
 * Code that holds sign-ins, spending ledgers or locks goes through this so tests can swap the store.
 */
export type StateRow<T = unknown> = { key: string; value: T; updatedAt: string };
export class StateReadError extends Error { constructor(message = "State storage could not be read") { super(message); this.name = "StateReadError"; } }
export class StateWriteError extends Error { constructor(message = "State storage could not be written") { super(message); this.name = "StateWriteError"; } }

export interface StateStore {
  /** The row, or null when it does not exist. Throws StateReadError when the read itself failed. */
  get<T>(key: string): Promise<StateRow<T> | null>;
  /** Unconditional write. Returns the new `updatedAt`. */
  put(key: string, value: unknown): Promise<string>;
  /** Writes only if the row is still as read (`expected` = its updatedAt, or null = must not exist). Returns the new updatedAt, or null when another writer got there first. */
  cas(key: string, value: unknown, expected: string | null): Promise<string | null>;
  /** Rows whose key starts with `prefix` (and is <= `upTo` when given), ordered by key. Keys under one prefix
      must differ only in fixed-width digits: the database collation ignores punctuation when comparing. */
  range<T>(prefix: string, opts?: { desc?: boolean; limit?: number; offset?: number; upTo?: string }): Promise<StateRow<T>[]>;
}

/** Microsecond stamp, so two writes in the same millisecond still differ for compare-and-set. */
export const stateStamp = (now = Date.now()) => new Date(now).toISOString().replace("Z", String(Math.floor(Math.random() * 1000)).padStart(3, "0") + "Z");

export function supabaseStateStore(): StateStore {
  const table = async () => ((await import("@/integrations/supabase/client.server")).supabaseAdmin as any).from("feed_sync_state");
  const row = <T,>(r: { key: string; value: T; updated_at: string }): StateRow<T> => ({ key: r.key, value: r.value, updatedAt: r.updated_at });
  return {
    async get<T>(key: string) {
      let res: { data: any; error: any };
      try { res = await (await table()).select("key,value,updated_at").eq("key", key).maybeSingle(); } catch { throw new StateReadError(); }
      if (res.error) throw new StateReadError();
      return res.data ? row<T>(res.data) : null;
    },
    async put(key, value) {
      const updated_at = stateStamp();
      let res: { error: any };
      try { res = await (await table()).upsert({ key, value, updated_at }, { onConflict: "key" }); } catch { throw new StateWriteError(); }
      if (res.error) throw new StateWriteError();
      return updated_at;
    },
    async cas(key, value, expected) {
      const updated_at = stateStamp();
      let res: { data: any; error: any };
      try {
        res = expected === null
          ? await (await table()).upsert({ key, value, updated_at }, { onConflict: "key", ignoreDuplicates: true }).select("key")
          : await (await table()).update({ value, updated_at }).eq("key", key).eq("updated_at", expected).select("key");
      } catch { throw new StateWriteError(); }
      if (res.error) throw new StateWriteError();
      return res.data?.length ? updated_at : null;
    },
    async range<T>(prefix: string, opts: { desc?: boolean; limit?: number; offset?: number; upTo?: string } = {}) {
      const limit = opts.limit ?? 100, offset = opts.offset ?? 0;
      let res: { data: any; error: any };
      try {
        let q = (await table()).select("key,value,updated_at").like("key", prefix + "%"); // "_" in a prefix matches any one character, which no other key here relies on
        if (opts.upTo) q = q.lte("key", opts.upTo);
        res = await q.order("key", { ascending: !opts.desc }).range(offset, offset + limit - 1);
      } catch { throw new StateReadError(); }
      if (res.error) throw new StateReadError();
      return ((res.data ?? []) as Array<{ key: string; value: T; updated_at: string }>).map(row);
    },
  };
}
