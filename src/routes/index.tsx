import { createFileRoute } from "@tanstack/react-router";
import { HomePage, DESKTOP_HERO, MOBILE_HERO, HOME_FAQ } from "@/components/site/HomePage";


export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Canton Signals" },
      { name: "description", content: "Open Source Intelligence across the Canton Ecosystym. Full Privacy. Free Forever. canton.w3ai.io" },
      { property: "og:title", content: "Canton Signals" },
      { property: "og:description", content: "Open Source Intelligence across the Canton Ecosystym. Full Privacy. Free Forever. canton.w3ai.io" },
      { property: "og:url", content: "https://canton.w3ai.io/" },
      { name: "twitter:title", content: "Canton Signals" },
      { name: "twitter:description", content: "Open Source Intelligence across the Canton Ecosystym. Full Privacy. Free Forever. canton.w3ai.io" },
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

