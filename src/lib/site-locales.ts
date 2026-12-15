import { LANGUAGES } from "@/sip/lib/i18n";

/**
 * SHARED FILE: identical in every site's repo.
 * Languages the public site serves under a path prefix: <site>/ar/signals, /es/about…
 * English is the default and has no prefix. Add a language's slug here only once its /<slug>/…
 * pages are live: the sitemaps then list every page in that language with hreflang alternates,
 * and every page's <head> links its language versions. For the sitemaps only, the SITE_LOCALES
 * environment variable (comma list, e.g. "ar,es") overrides this list without a code change.
 */
export const DEFAULT_LOCALE = "en";
const ENABLED: readonly string[] = [];

const KNOWN = new Set(LANGUAGES.map((l: { slug: string }) => l.slug));
const HREFLANG: Record<string, string> = { zh: "zh-Hans", he: "he", no: "nb" };

function fromEnv(): string[] | null {
  const raw = typeof process !== "undefined" ? process.env?.["SITE_LOCALES"] : undefined;
  return raw == null ? null : raw.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
}

/** Enabled non-default locale slugs: known languages only, no duplicates, never "en". */
export function siteLocales(): string[] {
  const list = fromEnv() ?? [...ENABLED];
  return [...new Set(list)].filter((slug) => slug !== DEFAULT_LOCALE && KNOWN.has(slug));
}

/** Enabled locales from the code list alone: the same on server and browser, so safe in page markup. */
export function pageLocales(): string[] {
  return [...new Set(ENABLED)].filter((slug) => slug !== DEFAULT_LOCALE && KNOWN.has(slug));
}

/** The hreflang value for a locale slug (BCP 47). */
export const hreflangOf = (slug: string) => HREFLANG[slug] ?? slug;

/** A page's path in a locale: English keeps the plain path, others get a /<slug> prefix. */
export function localizedPath(path: string, locale: string = DEFAULT_LOCALE): string {
  if (locale === DEFAULT_LOCALE) return path;
  return path === "/" ? `/${locale}` : `/${locale}${path}`;
}

/** Split a /<locale>/… path into its locale and the English path. */
export function splitLocale(pathname: string, locales: readonly string[] = siteLocales()): { locale: string; path: string } {
  const m = /^\/([a-z]{2})(?=\/|$)(.*)$/.exec(pathname);
  if (m && locales.includes(m[1]!)) return { locale: m[1]!, path: m[2] || "/" };
  return { locale: DEFAULT_LOCALE, path: pathname };
}

/** Every language version of a path, English first, then x-default (English). */
export function alternatesOf(path: string, locales: readonly string[] = siteLocales()): { hreflang: string; path: string }[] {
  if (!locales.length) return [];
  return [
    { hreflang: DEFAULT_LOCALE, path },
    ...locales.map((l) => ({ hreflang: hreflangOf(l), path: localizedPath(path, l) })),
    { hreflang: "x-default", path },
  ];
}
