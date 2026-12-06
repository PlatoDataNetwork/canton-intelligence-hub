import { describe, expect, it } from "vitest";
import { inspectHomepage } from "./home-geo-audit";
import { HOME_DESCRIPTION, HOME_MODIFIED, HOME_SCHEMA } from "@/components/site/home-geo";

const doc = (body: string) => {
  const document = window.document.implementation.createHTMLDocument("Canton Signals");
  document.documentElement.innerHTML = `<head>
<meta name="description" content="${HOME_DESCRIPTION}">
<link rel="canonical" href="https://canton.w3ai.io/">
<link rel="alternate" type="application/rss+xml" href="/rss.xml">
<link rel="alternate" type="application/json" href="/.well-known/webmcp.json">
<script type="application/ld+json">${JSON.stringify({
  "@context": "https://schema.org", "@graph": [
    { "@type": "Organization", description: HOME_DESCRIPTION, contactPoint: { "@type": "ContactPoint" }, sameAs: ["https://x.com/infinitisignals"] },
    { "@type": "WebSite", description: HOME_DESCRIPTION },
  ],
})}</script>
<script type="application/ld+json">${JSON.stringify(HOME_SCHEMA)}</script>
</head><body><a href="#main-content">Skip to main content</a><main id="main-content">${body}</main></body>`;
  return document;
};

describe("homepage GEO live signals", () => {
  it("recognizes the complete accessible, dated and source-linked homepage", () => {
    const h = inspectHomepage(doc(`<h1>Canton Signals</h1><img alt="Canton Signals infinity mark"><ul><li>Registry</li></ul><table><tr><td>Data</td></tr></table><blockquote><cite>Infiniti Markets LLC</cite></blockquote><a href="https://docs.canton.network/">Docs</a><a href="https://www.canton.network/">Network</a><a href="https://canton.foundation/">Foundation</a>`));
    expect(h.h1).toBe("Canton Signals");
    expect(h.schemaTypes).toEqual(expect.arrayContaining(["Organization", "WebSite", "FAQPage", "WebApplication"]));
    expect(h.schemaDescriptions).toContain(HOME_DESCRIPTION);
    expect(h.hasDateModified).toBe(true);
    expect(h.hasContactPoint).toBe(true);
    expect(h.sameAsCount).toBe(1);
    expect(h.imagesWithoutAlt).toBe(0);
    expect(h.hasRss && h.hasSkipLink && h.hasListsAndTables && h.hasAttributedQuote && h.hasSpeakable && h.hasAgentManifest).toBe(true);
    expect(h.externalSourceCount).toBe(3);
  });

  it("detects the audit's missing brand, image alt and freshness failures", () => {
    const h = inspectHomepage(doc(`<h1>Canton Signals Network Index Protocol</h1><img src="logo.svg" alt="">`));
    expect(h.h1).not.toBe("Canton Signals");
    expect(h.imagesWithoutAlt).toBe(1);
    expect(h.hasListsAndTables).toBe(false);
    expect(h.hasAttributedQuote).toBe(false);
    expect(h.externalSourceCount).toBe(0);
  });

  it("publishes the concrete homepage date and free WebApplication offer", () => {
    const graph = HOME_SCHEMA["@graph"];
    const page = graph.find((x) => x["@type"] === "WebPage");
    const app = graph.find((x) => x["@type"] === "WebApplication");
    const faq = graph.find((x) => x["@type"] === "FAQPage");
    expect(page?.dateModified).toBe(HOME_MODIFIED);
    expect(app?.offers).toEqual({ "@type": "Offer", price: 0, priceCurrency: "USD" });
    expect(faq?.mainEntity).toHaveLength(5);
  });
});
