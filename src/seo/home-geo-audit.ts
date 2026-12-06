export type HomeGeoSignals = {
  h1: string;
  canonical: string;
  schemaTypes: string[];
  schemaDescriptions: string[];
  metaDescription: string;
  hasDateModified: boolean;
  hasContactPoint: boolean;
  sameAsCount: number;
  imagesWithoutAlt: number;
  hasRss: boolean;
  hasSkipLink: boolean;
  hasListsAndTables: boolean;
  hasAttributedQuote: boolean;
  hasSpeakable: boolean;
  hasAgentManifest: boolean;
  externalSourceCount: number;
};

const asArray = (value: unknown): unknown[] => Array.isArray(value) ? value : value == null ? [] : [value];

/** Reads only the served homepage; it never estimates whether an AI engine will cite the site. */
export function inspectHomepage(doc: ParentNode): HomeGeoSignals {
  const schemas: any[] = [];
  for (const script of Array.from(doc.querySelectorAll('script[type="application/ld+json"]'))) {
    try {
      const value = JSON.parse(script.textContent ?? "null");
      for (const item of asArray(value)) {
        if (!item || typeof item !== "object") continue;
        const row = item as Record<string, unknown>;
        schemas.push(row);
        if (Array.isArray(row["@graph"])) schemas.push(...row["@graph"]);
      }
    } catch { /* A separate live check reports that no usable schema was found. */ }
  }
  const types = schemas.flatMap((s) => asArray(s["@type"]).filter((x): x is string => typeof x === "string"));
  const descriptions = schemas.map((s) => s.description).filter((x): x is string => typeof x === "string");
  const images = Array.from(doc.querySelectorAll("img"));
  return {
    h1: doc.querySelector("h1")?.textContent?.replace(/\s+/g, " ").trim() ?? "",
    canonical: doc.querySelector('link[rel="canonical"]')?.getAttribute("href") ?? "",
    schemaTypes: [...new Set(types)],
    schemaDescriptions: descriptions,
    metaDescription: doc.querySelector('meta[name="description"]')?.getAttribute("content") ?? "",
    hasDateModified: schemas.some((s) => typeof s.dateModified === "string" && !!s.dateModified),
    hasContactPoint: schemas.some((s) => !!s.contactPoint),
    sameAsCount: new Set(schemas.filter((s) => asArray(s["@type"]).includes("Organization")).flatMap((s) => asArray(s.sameAs).filter((x): x is string => typeof x === "string"))).size,
    imagesWithoutAlt: images.filter((img) => !(img.getAttribute("alt") ?? "").trim()).length,
    hasRss: !!doc.querySelector('link[type="application/rss+xml"][href]'),
    hasSkipLink: !!doc.querySelector('a[href="#main-content"]'),
    hasListsAndTables: !!doc.querySelector("main ul") && !!doc.querySelector("main table"),
    hasAttributedQuote: !!doc.querySelector("main blockquote cite"),
    hasSpeakable: schemas.some((s) => !!s.speakable),
    hasAgentManifest: !!doc.querySelector('link[href*="webmcp.json"]'),
    externalSourceCount: Array.from(doc.querySelectorAll("main a[href^='https://']")).filter((a) => /canton\.network|canton\.foundation|github\.com/.test(a.getAttribute("href") ?? "")).length,
  };
}
