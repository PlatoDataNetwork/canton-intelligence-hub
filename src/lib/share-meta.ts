/** Link-preview (Open Graph / X card) values for Canton; the tag-building logic is in the shared story-social-meta.ts. */
import type { SocialSite } from "@/lib/story-social-meta";

export const SHARE_SITE = "https://canton.w3ai.io";
export const SHARE_IMAGE = `${SHARE_SITE}/og-image.jpg?v=5`;
export const X_HANDLE = "@infinitisignals";

/** Canton's values for socialTags(). */
export const SOCIAL_SITE: SocialSite = { origin: SHARE_SITE, handle: X_HANDLE, defaultImage: SHARE_IMAGE };
