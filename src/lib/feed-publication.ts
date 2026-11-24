/** Discovery is not publication; GitHub activity does not need a news rewrite. */
export function isPublishedSignal(item: { url: string; source_type: string }, readyUrls: ReadonlySet<string>): boolean {
  return item.source_type === "github" || readyUrls.has(item.url);
}

export function hasArticleBody(article: unknown): article is Record<string, unknown> & { markdown: string } {
  if (!article || typeof article !== "object") return false;
  const body = (article as Record<string, unknown>)["markdown"];
  return typeof body === "string" && body.trim().length > 0;
}