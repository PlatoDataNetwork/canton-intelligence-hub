const COLUMNS = "slug,title,summary,body,category,verification,impact,entities,sources,published_at";
/** Reconcile completed publications only; never turn a queued source into a listing.
    Only slugs are compared; a full article is read just for the few that have no listing yet. */
export async function deliverMissingArticles(db: any, publish: (article: any) => Promise<unknown>) {
  const { data: articles, error } = await db.from("intel_articles").select("slug")
    .eq("status", "published").order("published_at", { ascending: false }).limit(1000);
  if (error) throw error;
  const { data: listings, error: readError } = await db.from("feed_items")
    .select("slug:meta->>slug").eq("meta->>generator", "infiniti").order("published_at", { ascending: false }).limit(1000);
  if (readError) throw readError;
  const known = new Set((listings ?? []).map((row: { slug?: string }) => row.slug));
  const unlisted: string[] = (articles ?? []).map((a: { slug: string }) => a.slug).filter((slug: string) => !known.has(slug));
  const missing: { slug: string; body: string }[] = [];
  for (let i = 0; i < unlisted.length && missing.length < 20; i += 40) {
    const slugs = unlisted.slice(i, i + 40);
    const { data: full, error: fullError } = await db.from("intel_articles").select(COLUMNS).eq("status", "published").in("slug", slugs);
    if (fullError) throw fullError;
    const bySlug = new Map(((full ?? []) as { slug: string; body: string }[]).map((a) => [a.slug, a]));
    for (const slug of slugs) { const a = bySlug.get(slug); if (a?.body?.trim() && missing.length < 20) missing.push(a); }
  }
  for (const article of missing) await publish(article);
  return missing.length;
}
