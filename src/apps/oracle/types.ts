export type SignalHit = { id: string; title: string; description: string; host: string; published_at: string | null };
export const KINDS = ["project", "repo", "developer", "research", "signal"] as const;
export type Kind = (typeof KINDS)[number];
export const KIND_LABEL: Record<Kind, string> = { project: "Projects", repo: "Repositories", developer: "Developers", research: "Research", signal: "Signals" };
/** `href` is always a page on this site. */
export type Doc = { id: string; kind: Kind; title: string; text: string; tags: string; href: string; note: string };
