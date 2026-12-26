export const HOME_URL = "https://canton.w3ai.io/";
export const HOME_TITLE = "Canton Signals";
/** <title> of the home page: the brand first, then what the site is. */
export const HOME_PAGE_TITLE = "Canton Signals — Canton Network Registry & Intelligence";
export const HOME_DESCRIPTION = "Open Source Intelligence across the Canton Ecosystem. Full Privacy. Free Forever.";
export const HOME_MODIFIED = "2026-12-06";

/** Visible home FAQ; the same answers are published as FAQPage data and /ai/faq.json. */
export const HOME_FAQ: Array<[string, string]> = [
  ["What is Canton Signals?", "Canton Signals is a free, open intelligence site for the Canton Network. It maps more than 750 ecosystem projects, tracks their public GitHub code and publishes sourced news briefings and research."],
  ["What is the Canton Network?", "The Canton Network is a privacy-enabled public blockchain built for regulated finance, where banks, exchanges and asset managers tokenize and settle real-world assets such as treasuries, funds and equities."],
  ["Who publishes Canton Signals?", "Canton Signals is owned and published by Infiniti Markets LLC. Every article links back to its original source, and correction or rights requests go to Infiniiti@w3ai.io."],
  ["Is Canton Signals free to use?", "Yes. The Project Registry, Signal Feed, research library and a public API with a free key are open to everyone, with no paywall and no account required to read."],
  ["What is the CIPX Index?", "CIPX, the Canton Index Protocol, is a daily-rebalanced reference basket that holds Canton Coin at 50% and screened Canton ecosystem tokens at the other 50%."],
];

/** Homepage-only graph; the root route supplies the referenced Organization and WebSite nodes. */
export const HOME_SCHEMA = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebPage",
      "@id": `${HOME_URL}#webpage`,
      url: HOME_URL,
      name: HOME_TITLE,
      description: HOME_DESCRIPTION,
      isPartOf: { "@id": `${HOME_URL}#website` },
      author: { "@id": `${HOME_URL}#organization` },
      publisher: { "@id": `${HOME_URL}#organization` },
      about: { "@type": "Thing", name: "Canton Network", sameAs: "https://docs.canton.network/" },
      dateModified: HOME_MODIFIED,
      inLanguage: "en",
      speakable: { "@type": "SpeakableSpecification", cssSelector: [".site-lead", "#home-faq"] },
    },
    {
      "@type": "FAQPage",
      "@id": `${HOME_URL}#faq`,
      dateModified: HOME_MODIFIED,
      inLanguage: "en",
      mainEntity: HOME_FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
    },
    {
      "@type": "WebApplication",
      "@id": `${HOME_URL}#application`,
      name: HOME_TITLE,
      url: `${HOME_URL}overview`,
      description: HOME_DESCRIPTION,
      applicationCategory: "BusinessApplication",
      applicationSubCategory: "Open source intelligence and research",
      operatingSystem: "Any web browser",
      browserRequirements: "Requires JavaScript for interactive Terminal features; the public homepage and research are readable without it.",
      isAccessibleForFree: true,
      offers: { "@type": "Offer", price: 0, priceCurrency: "USD" },
      author: { "@id": `${HOME_URL}#organization` },
      publisher: { "@id": `${HOME_URL}#organization` },
      dateModified: HOME_MODIFIED,
      inLanguage: "en",
      featureList: ["Project Registry", "Signal Feed", "Research library", "GitHub analytics", "CIPX Index", "Public REST API and MCP server"],
    },
  ],
};
