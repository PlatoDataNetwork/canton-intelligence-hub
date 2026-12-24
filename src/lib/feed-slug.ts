/** Shared story slug, identical to public/canton/feed.js slugOf. */
export const feedSlug = (t: string) => t.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 90).replace(/-+$/, "") || "story";

/** Most rows a slug search returns; a full page means the search was too wide to trust. */
export const SLUG_SEARCH_LIMIT = 200;
/** The word search found everything there is to find among plain-text titles: it came back short, and the slug is a real one ("story" stands for a title with no letters at all). */
export const slugSearchComplete = (slug: string, hits: number) => slug !== "story" && hits < SLUG_SEARCH_LIMIT;
/** ILIKE pattern holding every word of a slug in order. Any title written in plain letters and digits whose slug
    is `slug` matches it, because each slug word is a run of the title's own letters. */
export const slugPattern = (slug: string) => "%" + slug.split("-").filter((w) => w && w !== "and").join("%") + "%";
/** Titles the pattern can miss: those with a character outside plain text and common punctuation (accents,
    ligatures, symbols), which the slug folds into other letters. A regular expression for the database. */
export const FOLDED_TITLE = "[^\\x01-\\x7F—–·…‘’“”•→]";
