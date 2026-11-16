// @ts-nocheck — imported SIP code, kept close to the source project.
// Supported languages. `code` is the GTranslate language code.
export type LanguageCode =
  | "en"
  | "ar"
  | "bn"
  | "zh-CN"
  | "da"
  | "nl"
  | "et"
  | "fi"
  | "fr"
  | "de"
  | "el"
  | "iw"
  | "hi"
  | "hu"
  | "id"
  | "it"
  | "ja"
  | "km"
  | "ko"
  | "ms"
  | "no"
  | "fa"
  | "pl"
  | "pt"
  | "pa"
  | "ro"
  | "ru"
  | "sl"
  | "es"
  | "sv"
  | "th"
  | "tr"
  | "uk"
  | "ur"
  | "vi";

export interface Language {
  code: LanguageCode;
  /** Path segment used in the URL (e.g. /es/buy). Always lowercase, no region. */
  slug: string;
  label: string;
  native: string;
}

export const LANGUAGES: Language[] = [
  { code: "en", slug: "en", label: "English", native: "English" },
  { code: "ar", slug: "ar", label: "Arabic", native: "العربية" },
  { code: "bn", slug: "bn", label: "Bengali", native: "বাংলা" },
  { code: "zh-CN", slug: "zh", label: "Chinese", native: "中文" },
  { code: "da", slug: "da", label: "Danish", native: "Dansk" },
  { code: "nl", slug: "nl", label: "Dutch", native: "Nederlands" },
  { code: "et", slug: "et", label: "Estonian", native: "Eesti" },
  { code: "fi", slug: "fi", label: "Finnish", native: "Suomi" },
  { code: "fr", slug: "fr", label: "French", native: "Français" },
  { code: "de", slug: "de", label: "German", native: "Deutsch" },
  { code: "el", slug: "el", label: "Greek", native: "Ελληνικά" },
  { code: "iw", slug: "he", label: "Hebrew", native: "עברית" },
  { code: "hi", slug: "hi", label: "Hindi", native: "हिन्दी" },
  { code: "hu", slug: "hu", label: "Hungarian", native: "Magyar" },
  { code: "id", slug: "id", label: "Indonesian", native: "Bahasa Indonesia" },
  { code: "it", slug: "it", label: "Italian", native: "Italiano" },
  { code: "ja", slug: "ja", label: "Japanese", native: "日本語" },
  { code: "km", slug: "km", label: "Khmer", native: "ខ្មែរ" },
  { code: "ko", slug: "ko", label: "Korean", native: "한국어" },
  { code: "ms", slug: "ms", label: "Malay", native: "Bahasa Melayu" },
  { code: "no", slug: "no", label: "Norwegian", native: "Norsk" },
  { code: "fa", slug: "fa", label: "Persian", native: "فارسی" },
  { code: "pl", slug: "pl", label: "Polish", native: "Polski" },
  { code: "pt", slug: "pt", label: "Portuguese", native: "Português" },
  { code: "pa", slug: "pa", label: "Punjabi", native: "ਪੰਜਾਬੀ" },
  { code: "ro", slug: "ro", label: "Romanian", native: "Română" },
  { code: "ru", slug: "ru", label: "Russian", native: "Русский" },
  { code: "sl", slug: "sl", label: "Slovenian", native: "Slovenščina" },
  { code: "es", slug: "es", label: "Spanish", native: "Español" },
  { code: "sv", slug: "sv", label: "Swedish", native: "Svenska" },
  { code: "th", slug: "th", label: "Thai", native: "ไทย" },
  { code: "tr", slug: "tr", label: "Turkish", native: "Türkçe" },
  { code: "uk", slug: "uk", label: "Ukrainian", native: "Українська" },
  { code: "ur", slug: "ur", label: "Urdu", native: "اردو" },
  { code: "vi", slug: "vi", label: "Vietnamese", native: "Tiếng Việt" },
];

export const DEFAULT_LANG: LanguageCode = "en";
export const LANG_SLUGS = LANGUAGES.map((l) => l.slug);

export const slugToCode = (slug: string | undefined): LanguageCode => {
  if (!slug) return DEFAULT_LANG;
  const found = LANGUAGES.find((l) => l.slug === slug.toLowerCase());
  return found ? found.code : DEFAULT_LANG;
};

export const codeToSlug = (code: LanguageCode): string => {
  const found = LANGUAGES.find((l) => l.code === code);
  return found ? found.slug : "en";
};

/** Returns { lang, rest } extracted from a pathname. */
export const splitLangFromPath = (pathname: string): { slug: string; rest: string } => {
  const parts = pathname.split("/").filter(Boolean);
  let firstSlug: string | null = null;
  // Strip ALL leading language segments (handles stacked prefixes like /no/ro/...).
  while (parts.length > 0 && LANG_SLUGS.includes(parts[0].toLowerCase())) {
    if (firstSlug === null) firstSlug = parts[0].toLowerCase();
    parts.shift();
  }
  if (firstSlug) return { slug: firstSlug, rest: "/" + parts.join("/") };
  return { slug: "en", rest: pathname || "/" };
};

/** Build a path with the language prefix. English uses no prefix. */
export const withLang = (path: string, slug: string): string => {
  // Normalize input path (strip any existing language prefix)
  const { rest } = splitLangFromPath(path);
  const cleanRest = rest === "/" ? "" : rest;
  if (slug === "en") return cleanRest === "" ? "/" : cleanRest;
  return `/${slug}${cleanRest}`;
};

/* ------------------------------------------------------------------ */
/* GTranslate cookie helpers                                           */
/* ------------------------------------------------------------------ */

const GT_COOKIES = ["googtrans", "gt_lang", "gt-lang"];

/** Clear all GTranslate cookies on every reachable domain scope. */
export const clearGTranslateCookies = () => {
  if (typeof document === "undefined") return;
  const host = window.location.hostname;
  const hostParts = host.split(".");
  const domains = new Set<string>(["", host]);
  for (let i = 0; i < hostParts.length - 1; i++) {
    domains.add("." + hostParts.slice(i).join("."));
  }

  GT_COOKIES.forEach((name) => {
    domains.forEach((domain) => {
      const domainPart = domain ? `; domain=${domain}` : "";
      document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${domainPart}`;
    });
  });
};

/** Set the googtrans cookie that GTranslate reads on load. */
export const setGTranslateCookie = (code: LanguageCode) => {
  if (typeof document === "undefined") return;
  const value = code === "en" ? "/en/en" : `/en/${code}`;
  const host = window.location.hostname;
  const hostParts = host.split(".");
  // Set on current host AND on the parent domain (GTranslate checks both).
  document.cookie = `googtrans=${value}; path=/`;
  if (hostParts.length > 1) {
    document.cookie = `googtrans=${value}; path=/; domain=.${hostParts.slice(-2).join(".")}`;
  }
  document.cookie = `googtrans=${value}; path=/; domain=${host}`;
};

/**
 * Detect the currently active language for the page.
 * Order of precedence:
 *   1. URL prefix `/es/...` etc.
 *   2. `googtrans` cookie set by GTranslate (`/en/xx`).
 *   3. `<html lang="xx">` attribute.
 *   4. Default English.
 */
export const getActiveLanguageCode = (): LanguageCode => {
  if (typeof window === "undefined") return DEFAULT_LANG;
  const { slug } = splitLangFromPath(window.location.pathname);
  if (slug && slug !== "en") return slugToCode(slug);
  const match = document.cookie.match(/googtrans=\/[a-z-]+\/([a-zA-Z-]+)/);
  if (match) {
    const code = match[1] as LanguageCode;
    if (code && code !== "en") {
      const found = LANGUAGES.find((l) => l.code === code);
      if (found) return found.code;
    }
  }
  const htmlLang = document.documentElement.lang;
  if (htmlLang && htmlLang !== "en") {
    const found = LANGUAGES.find(
      (l) => l.code.toLowerCase() === htmlLang.toLowerCase() ||
             l.slug.toLowerCase() === htmlLang.toLowerCase(),
    );
    if (found) return found.code;
  }
  return DEFAULT_LANG;
};

/** Human-friendly English name for a language code (used to brief the AI translator). */
export const getLanguageLabel = (code: LanguageCode): string => {
  const found = LANGUAGES.find((l) => l.code === code);
  return found ? found.label : "English";
};
