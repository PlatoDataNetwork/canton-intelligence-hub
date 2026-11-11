import type { Row } from "./cloud";
import type { Data } from "./types";

/** Keep the original documents, before the engine adds derived/default collections. */
export function snapshotRows(data: Data): Row[] {
  return Object.entries(data).flatMap(([collection, docs]) =>
    Array.isArray(docs) ? docs.map(({ id, ...data }) => ({ collection, id, data })) : [],
  );
}

export function collectionCounts(rows: Row[]) {
  const counts = new Map<string, number>();
  for (const row of rows) counts.set(row.collection, (counts.get(row.collection) ?? 0) + 1);
  return [...counts].sort(([a], [b]) => a.localeCompare(b));
}

export function searchDocuments(rows: Row[], collection: string, query: string): Row[] {
  const terms = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  return rows.filter((row) => {
    if (collection && row.collection !== collection) return false;
    const text = `${row.collection} ${row.id} ${JSON.stringify(row.data)}`.toLocaleLowerCase();
    return terms.every((term) => text.includes(term));
  }).sort((a, b) => a.collection.localeCompare(b.collection) || a.id.localeCompare(b.id));
}

export function documentTitle(row: Row): string {
  for (const key of ["title", "name", "headline", "risk", "theme", "label", "detail", "summary"]) {
    const value = row.data[key];
    if (typeof value === "string" && value.trim()) return value;
  }
  return row.id;
}