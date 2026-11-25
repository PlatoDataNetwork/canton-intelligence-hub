/** Reconcile completed publications only; never turn a queued source into a listing. */
export async function deliverMissingArticles(db: any, publish: (article: any) => Promise<unknown>) {
  const { data: articles, error } = await db.from("intel_articles")
    .select("slug,title,summary,body,category,verification,impact,entities,sources,published_at")
    .eq("status", "published").order("published_at", { ascending: false }).limit(1000);
  if (error) throw error;
  const { data: listings, error: readError } = await db.from("feed_items")
    .select("meta").eq("meta->>generator", "infiniti").order("published_at", { ascending: false }).limit(1000);
  if (readError) throw readError;
  const known = new Set((listings ?? []).map((row: { meta?: { slug?: string } }) => row.meta?.slug));
  const missing = (articles ?? []).filter((a: { slug: string; body: string }) => a.body?.trim() && !known.has(a.slug)).slice(0, 20);
  for (const article of missing) await publish(article);
  return missing.length;
}