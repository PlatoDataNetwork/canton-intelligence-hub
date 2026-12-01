import { z } from "zod";

export const FEED_SYNC_COLUMNS = "id,url,title,description,host,source_type,project_ids,published_at,fetched_at,meta,updated_at";
export const FEED_SYNC_EPOCH = "1970-01-01T00:00:00Z";

const cursorShape = {
  since: z.string().datetime({ offset: true }).default(FEED_SYNC_EPOCH),
  limit: z.coerce.number().int().min(1).max(1000).default(500),
};
const FeedSyncQuery = z.object({
  ...cursorShape,
  after: z.string().trim().regex(/^[A-Za-z0-9:_.-]{1,200}$/).optional(),
});
const ArticleSyncQuery = z.object({
  ...cursorShape,
  after: z.string().trim().min(1).max(2000).optional(),
});

export type FeedSyncOptions = z.infer<typeof FeedSyncQuery>;
export type ArticleSyncOptions = z.infer<typeof ArticleSyncQuery>;
export type FeedSyncRow = { id: string; updated_at: string };
export type ArticleSyncRow = { url: string; updated_at: string };

/** Validates one keyset-paginated mirror request. Omitting both cursor fields starts a full copy. */
function parseWith<S extends typeof FeedSyncQuery | typeof ArticleSyncQuery>(schema: S, url: URL) {
  const raw = Object.fromEntries([...url.searchParams].filter(([, value]) => value !== ""));
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ") };
  return { value: parsed.data };
}

export function parseFeedSyncQuery(url: URL) {
  return parseWith(FeedSyncQuery, url);
}

export function parseArticleSyncQuery(url: URL) {
  return parseWith(ArticleSyncQuery, url);
}

/** PostgREST keyset predicate: every id is restricted to safe literal characters by FeedSyncQuery. */
export function feedSyncCursorFilter(options: Pick<FeedSyncOptions, "since" | "after">) {
  if (!options.after) return null;
  return `updated_at.gt.${options.since},and(updated_at.eq.${options.since},id.gt.${options.after})`;
}

function syncPage<T extends { updated_at: string }>(rows: T[], limit: number, key: (row: T) => string) {
  const hasMore = rows.length > limit;
  const data = hasMore ? rows.slice(0, limit) : rows;
  const last = data.at(-1);
  return {
    data,
    has_more: hasMore,
    next_cursor: last ? { since: last.updated_at, after: key(last) } : null,
  };
}

export function feedSyncPage<T extends FeedSyncRow>(rows: T[], limit: number) {
  return syncPage(rows, limit, (row) => row.id);
}

export function articleSyncPage<T extends ArticleSyncRow>(rows: T[], limit: number) {
  return syncPage(rows, limit, (row) => row.url);
}
