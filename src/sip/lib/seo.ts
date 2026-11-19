// @ts-nocheck — imported CIP code, kept close to the source project.
/**
 * Lightweight SEO/meta helper for SPA route changes.
 *
 * Note: most social crawlers (Facebook, LinkedIn, X) only read the static
 * HTML returned by the server, so the canonical OG/Twitter tags in
 * `index.html` are what they will see. This helper updates the live DOM so
 * that in-app browsers, screenshots, and clients that re-evaluate <head>
 * after navigation see the correct per-page metadata.
 */

const DEFAULTS = {
  title: "Saylor Index Protocol (CIP)",
  description:
    "Saylor Index Protocol (CIP) is a decentralized, open-source financial intelligence platform tracking MSTR, Bitcoin, and the Strategy ecosystem with live research, market data, and AI analysis.",
  image: "https://sip.w3ai.io/social-card.jpg",
  siteName: "Saylor Index Protocol (CIP)",
};

type SeoInput = {
  title?: string;
  description?: string;
  image?: string;
  url?: string;
  type?: "website" | "article";
  /** ISO date for Article JSON-LD. */
  publishedAt?: string;
  /** ISO date for Article JSON-LD. */
  updatedAt?: string;
  /** Author name for Article JSON-LD. Defaults to site name. */
  author?: string;
};

const JSONLD_ID = "sip-page-jsonld";

function upsertMeta(attr: "name" | "property", key: string, value: string) {
  if (typeof document === "undefined") return;
  let el = document.head.querySelector<HTMLMetaElement>(
    `meta[${attr}="${key}"]`,
  );
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute("content", value);
}

function upsertCanonical(url: string) {
  if (typeof document === "undefined") return;
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!el) {
    el = document.createElement("link");
    el.setAttribute("rel", "canonical");
    document.head.appendChild(el);
  }
  el.setAttribute("href", url);
}

function upsertJsonLd(data: Record<string, unknown> | Record<string, unknown>[]) {
  if (typeof document === "undefined") return;
  let el = document.getElementById(JSONLD_ID) as HTMLScriptElement | null;
  if (!el) {
    el = document.createElement("script");
    el.id = JSONLD_ID;
    el.type = "application/ld+json";
    document.head.appendChild(el);
  }
  el.textContent = JSON.stringify(data);
}

/**
 * Force every canonical / og:url to the production origin so search
 * engines never index preview/dev hosts (e.g. *.lovable.app).
 */
export const CANONICAL_ORIGIN = "https://sip.w3ai.io";

import { splitLangFromPath } from "@/sip/lib/i18n";

export function toCanonicalUrl(input?: string): string {
  if (typeof window === "undefined") {
    return input || `${CANONICAL_ORIGIN}/`;
  }
  try {
    const u = new URL(input || window.location.href);
    // Drop tracking params that create duplicate URLs in Search Console.
    const drop = [
      "utm_source",
      "utm_medium",
      "utm_campaign",
      "utm_term",
      "utm_content",
      "gclid",
      "fbclid",
      "ref",
    ];
    drop.forEach((k) => u.searchParams.delete(k));
    // Collapse language-prefixed variants (/ar/..., /es/..., /pt/pt/...) onto
    // the English canonical. Translations are rendered client-side by
    // GTranslate, so served HTML is byte-identical across locales — Google
    // was picking English on its own and reporting the localized URLs as
    // "Duplicate, Google chose different canonical than user". Point the
    // canonical at the English variant so the user-declared canonical
    // matches Google's chosen canonical. hreflang alternates still declare
    // every language.
    const { rest } = splitLangFromPath(u.pathname);
    // Handle chained prefixes like /pt/pt/whitepaper by stripping again.
    const { rest: rest2 } = splitLangFromPath(rest);
    return `${CANONICAL_ORIGIN}${rest2}${u.search}${u.hash}`;
  } catch {
    return `${CANONICAL_ORIGIN}/`;
  }
}


/** Pad short descriptions so meta description length stays in the SEO sweet spot (120-160 chars). */
function ensureDescriptionLength(desc: string): string {
  const trimmed = (desc || "").trim();
  if (trimmed.length >= 120) return trimmed.length > 300 ? trimmed.slice(0, 297) + "…" : trimmed;
  const suffix =
    " Explore live research, market data, and AI-powered analysis of MSTR, Bitcoin, and the Strategy ecosystem on Saylor Index Protocol.";
  const merged = trimmed ? `${trimmed} — ${suffix.trim()}` : DEFAULTS.description;
  return merged.length > 300 ? merged.slice(0, 297) + "…" : merged;
}

export function setPageSeo(input: SeoInput) {
  const title = input.title ? `${input.title} — CIP` : DEFAULTS.title;
  const description = ensureDescriptionLength(input.description || DEFAULTS.description);
  const image = input.image || DEFAULTS.image;
  const url = toCanonicalUrl(input.url);
  const type = input.type || "website";

  if (typeof document !== "undefined") document.title = title;

  upsertMeta("name", "description", description);

  // Open Graph
  upsertMeta("property", "og:type", type);
  upsertMeta("property", "og:site_name", DEFAULTS.siteName);
  upsertMeta("property", "og:title", title);
  upsertMeta("property", "og:description", description);
  upsertMeta("property", "og:url", url);
  upsertMeta("property", "og:image", image);
  upsertMeta("property", "og:image:secure_url", image);
  upsertMeta("property", "og:image:alt", title);

  // Twitter / X
  upsertMeta("name", "twitter:card", "summary_large_image");
  upsertMeta("name", "twitter:site", "@SaylorIndex");
  upsertMeta("name", "twitter:creator", "@SaylorIndex");
  upsertMeta("name", "twitter:title", title);
  upsertMeta("name", "twitter:description", description);
  upsertMeta("name", "twitter:image", image);
  upsertMeta("name", "twitter:image:alt", title);


  upsertCanonical(url);

  // JSON-LD: WebSite for non-articles, Article for articles. Both include
  // a Publisher reference so search engines and rich-result previews can
  // attribute the page consistently.
  const publisher = {
    "@type": "Organization",
    name: DEFAULTS.siteName,
    logo: {
      "@type": "ImageObject",
      url: DEFAULTS.image,
    },
  };

  if (type === "article") {
    upsertJsonLd({
      "@context": "https://schema.org",
      "@type": "Article",
      headline: input.title || DEFAULTS.title,
      description,
      image: [image],
      mainEntityOfPage: { "@type": "WebPage", "@id": url },
      url,
      author: {
        "@type": "Organization",
        name: input.author || DEFAULTS.siteName,
      },
      publisher,
      datePublished: input.publishedAt,
      dateModified: input.updatedAt || input.publishedAt,
    });
  } else {
    upsertJsonLd({
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: DEFAULTS.siteName,
      url: "https://sip.w3ai.io/",
      description,
      image,
      publisher,
      potentialAction: {
        "@type": "SearchAction",
        target: "https://sip.w3ai.io/research?query={search_term_string}",
        "query-input": "required name=search_term_string",
      },
    });
  }
}

export function resetPageSeo() {
  setPageSeo({});
}

/**
 * Inject an auxiliary JSON-LD block under a stable id so it does not collide
 * with the page-level WebSite/Article block managed by setPageSeo. Use this
 * for Dataset, FinancialProduct, FAQPage, BreadcrumbList, etc.
 *
 * Call with `data = null` to remove the block on unmount.
 */
export function upsertNamedJsonLd(
  id: string,
  data: Record<string, unknown> | Record<string, unknown>[] | null,
) {
  if (typeof document === "undefined") return;
  const elId = `sip-jsonld-${id}`;
  let el = document.getElementById(elId) as HTMLScriptElement | null;
  if (data === null) {
    if (el) el.remove();
    return;
  }
  if (!el) {
    el = document.createElement("script");
    el.id = elId;
    el.type = "application/ld+json";
    document.head.appendChild(el);
  }
  el.textContent = JSON.stringify(data);
}

/**
 * JSON-LD for the CIPX Index as a schema.org Dataset. Surfaces the live JSON
 * distribution so search engines and AI crawlers know the index data is
 * available as structured JSON, not just rendered HTML.
 */
export function setSipIndexDatasetJsonLd() {
  upsertNamedJsonLd("cip-index-dataset", {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: "Saylor Index Protocol — CIPX Index",
    alternateName: "CIPX Index",
    description:
      "Equal-dollar buy-and-hold basket of MSTR, STRC, STRD, STRK, STRF and BTC. Anchored to 1000 at May 1, 2026. $CIP token price (USD) = index / 10,000.",
    url: "https://sip.w3ai.io/cipx-index",
    keywords: ["MSTR", "Bitcoin", "MicroStrategy", "Strategy", "STRC", "STRD", "STRK", "STRF", "CIP", "Saylor"],
    creator: { "@type": "Organization", name: "Saylor Index Protocol", url: "https://sip.w3ai.io" },
    license: "https://sip.w3ai.io/terms",
    temporalCoverage: "2026-05-01/..",
    variableMeasured: [
      { "@type": "PropertyValue", name: "sipIndex", description: "CIPX Index value, base=1000 at inception" },
      { "@type": "PropertyValue", name: "sipToken", description: "$CIP token price in USD (= sipIndex / 10000)" },
    ],
    distribution: [
      { "@type": "DataDownload", encodingFormat: "application/json", contentUrl: "https://sip.w3ai.io/cipx-index.json", name: "CIPX Index composition & latest close" },
      { "@type": "DataDownload", encodingFormat: "application/json", contentUrl: "https://sip.w3ai.io/sip-history.json", name: "CIPX Index daily history" },
    ],
  });
}

/** JSON-LD for the $CIP token as a FinancialProduct. */
export function setSipTokenFinancialProductJsonLd() {
  upsertNamedJsonLd("sip-token-financialproduct", {
    "@context": "https://schema.org",
    "@type": "FinancialProduct",
    name: "$CIP Token",
    alternateName: "Saylor Index Protocol Token",
    url: "https://sip.w3ai.io/buy",
    description:
      "$CIP is a decentralized token pegged to the Saylor Index Protocol index value at a 1:10,000 ratio. The index is an equal-dollar buy-and-hold basket of MSTR, STRC, STRD, STRK, STRF and BTC.",
    category: "DigitalAsset",
    provider: { "@type": "Organization", name: "Saylor Index Protocol", url: "https://sip.w3ai.io" },
  });
}


