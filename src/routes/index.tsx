import { createFileRoute } from "@tanstack/react-router";
import { HomePage, DESKTOP_HERO, MOBILE_HERO, HOME_FAQ } from "@/components/site/HomePage";


export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { name: "msvalidate.01", content: "DC302E7D5FFA7B0CFE00C9EA944E8F08" },
      { title: "Canton Signals — Open research for the Canton Network" },
      { name: "description", content: "Free, open intelligence on every project building on the Canton Network: registry, GitHub activity, signals and research." },
      { property: "og:title", content: "Canton Signals — Open Source Network Intelligence" },
      { property: "og:description", content: "Open Source Registry of every project building on the Canton Network." },
      { property: "og:url", content: "https://canton.w3ai.io/" },
      { name: "twitter:title", content: "Canton Signals — Open Source Network Intelligence" },
      { name: "twitter:description", content: "Open Source Registry of every project building on the Canton Network." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:image", content: "https://canton.w3ai.io/og-image.jpg?v=5" },
      { name: "twitter:image", content: "https://canton.w3ai.io/og-image.jpg?v=5" },
    ],
    scripts: [{ type: "application/ld+json", children: JSON.stringify({
      "@context": "https://schema.org", "@type": "FAQPage",
      mainEntity: HOME_FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
    }) }],
    links: [
      { rel: "preconnect", href: "https://canton-ecosystem-compass.lovable.app" },
      { rel: "preload", as: "image", type: "image/webp", media: "(min-width: 721px)", href: DESKTOP_HERO.src, imageSrcSet: DESKTOP_HERO.srcSet, imageSizes: '100vw', fetchPriority: "high" },
      { rel: "preload", as: "image", type: "image/webp", media: "(max-width: 720px)", href: MOBILE_HERO.src, imageSrcSet: MOBILE_HERO.srcSet, imageSizes: '100vw', fetchPriority: "high" },
    ],
  }),
  component: () => <HomePage />,
});

