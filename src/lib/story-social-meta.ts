/* Social link-preview tags (Open Graph + X card) for Signals pages.
   Shared by every Signals site: keep this file byte-identical in each repo and copy it unchanged into new
   projects. It holds no site values: each site passes its own domain, X handle and default image. */

export type SocialSite = {
  /** Site origin, https and no trailing slash, e.g. "https://example.w3ai.io". */
  origin: string;
  /** X account shown as the card's site, with the @, e.g. "@example". */
  handle: string;
  /** Absolute https URL (or a path on origin) of the image used when a page has none of its own. */
  defaultImage: string;
};

export type SocialPage = {
  /** Page path on origin, starting with "/", e.g. "/signals/some-story". */
  path: string;
  title: string;
  description: string;
  /** The page's own picture; ignored unless it resolves to an absolute https URL. */
  image?: string | null | undefined;
  /** "article" for a story, "website" (default) for everything else. */
  type?: "article" | "website" | undefined;
};

export type SocialTag = { property: string; content: string } | { name: string; content: string };

const trimSlash = (s: string) => s.replace(/\/+$/, "");

/** An absolute https URL for a value that is already one, or a path on the site; otherwise null. */
export function absoluteHttps(value: unknown, origin: string): string | null {
  if (typeof value !== "string") return null;
  const v = value.trim();
  if (!v || /\s/.test(v)) return null;
  if (/^https:\/\//i.test(v)) return v;
  if (v.startsWith("/") && !v.startsWith("//")) return trimSlash(origin) + v;
  return null;
}

/** Whole-sentence summary for a preview card: no feed ellipsis markers, never cut mid-word. */
export function socialSummary(text: unknown, max = 200): string {
  const clean = String(text ?? "").replace(/\s+/g, " ").replace(/\s*(\[\s*(\.\.\.|…)\s*\]|\.\.\.|…)\s*$/, "").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max + 1);
  const stop = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
  if (stop >= 60) return cut.slice(0, stop + 1);
  return cut.slice(0, cut.lastIndexOf(" ")).replace(/[,;:\-–—]+$/, "").trim();
}

/** The full tag set X, LinkedIn, Slack and others read: same title, description and image for both schemes. */
export function socialTags(site: SocialSite, page: SocialPage): SocialTag[] {
  const origin = trimSlash(site.origin);
  const path = page.path.startsWith("/") ? page.path : `/${page.path}`;
  const url = origin + path;
  const image = absoluteHttps(page.image, origin) ?? absoluteHttps(site.defaultImage, origin) ?? site.defaultImage;
  const title = page.title.replace(/\s+/g, " ").trim();
  const description = page.description.replace(/\s+/g, " ").trim();
  return [
    { property: "og:title", content: title },
    { property: "og:description", content: description },
    { property: "og:type", content: page.type ?? "website" },
    { property: "og:url", content: url },
    { property: "og:image", content: image },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:site", content: site.handle },
    { name: "twitter:title", content: title },
    { name: "twitter:description", content: description },
    { name: "twitter:image", content: image },
  ];
}
