import { dashboardHref } from "@/lib/dashboard-path";
/** Shared Algolia config: public search-only key restricted to the "canton" index
   (see scripts/algolia-sync.mjs). Safe to use in the browser. */
export const ALGOLIA = { app: "QJ6HNLBSO1", key: "c82c4791f07a59b9990a22bf5ba31ed6", index: "canton" } as const;

export type AlgoliaHit = {
  objectID: string;
  type?: string;
  name?: string;
  desc?: string;
  kind?: string;
  published?: string;
  stars?: number;
  href?: string;
  external?: boolean;
  git?: boolean;
  _highlightResult?: { name?: { value: string }; desc?: { value: string } };
};

export async function algoliaQuery(body: Record<string, unknown>): Promise<{ hits: AlgoliaHit[]; facets?: { type?: Record<string, number> } }> {
  const r = await fetch(`https://${ALGOLIA.app.toLowerCase()}-dsn.algolia.net/1/indexes/${ALGOLIA.index}/query`, {
    method: "POST",
    headers: { "X-Algolia-Application-Id": ALGOLIA.app, "X-Algolia-API-Key": ALGOLIA.key, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error("algolia");
  return (await r.json()) as { hits: AlgoliaHit[]; facets?: { type?: Record<string, number> } };
}

/** Dashboard hash hrefs ("#/project/x") become real /app links; absolute site paths stay internal; external URLs pass through. */
export function hitHref(h: AlgoliaHit): { to: string; external: boolean } {
  const href = String(h.href ?? "");
  if (href.startsWith("/app/") || href === "/app") return { to: dashboardHref(href), external: false };
  if (href.startsWith("#/")) return { to: dashboardHref(href), external: false };
  if (href.startsWith("/")) return { to: href, external: false };
  return { to: href, external: true };
}

/** Split an Algolia highlight string into plain-text parts; odd indexes are matches. Never returns markup. */
export function highlightParts(value: string): string[] {
  const decode = (s: string) => s.replace(/<[^>]*>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
  return value.split(/<em>|<\/em>/).map(decode);
}
