/**
 * PER-SITE FILE: each site keeps its own copy with its own values.
 * Where this site's signals live, for the shared sitemap code (src/lib/sitemap-signals.server.ts)
 * and the shared sitemap routes. Canton reads its own database: stories in feed_items, and the
 * public policy on feed_articles only exposes articles that have a body.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { publicDb } from "@/lib/server/public-db";

export type SignalsSource = {
  /** Table (or view) with one row per signal: title, url, source_type, published_at. */
  itemsTable: string;
  /**
   * How to tell that a story's page opens with a full article:
   * - { table }: a readable table whose `url` column lists every story with an article;
   * - { rpc }: a function that takes `_urls` and returns the ones that are published.
   */
  ready: { table: string } | { rpc: string };
};

export const SIGNALS_SOURCE: SignalsSource = { itemsTable: "feed_items", ready: { table: "feed_articles" } };

/** The database client the sitemaps read signals with (public key, anon policies apply). */
export function signalsDb(): SupabaseClient {
  return publicDb();
}
