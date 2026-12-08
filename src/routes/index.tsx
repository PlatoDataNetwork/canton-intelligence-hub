import { createFileRoute } from "@tanstack/react-router";
import { HomePage, DESKTOP_HERO, MOBILE_HERO } from "@/components/site/HomePage";
import { HOME_DESCRIPTION, HOME_SCHEMA, HOME_TITLE, HOME_URL } from "@/components/site/home-geo";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: HOME_TITLE },
      { name: "description", content: HOME_DESCRIPTION },
      { property: "og:title", content: HOME_TITLE },
      { property: "og:description", content: HOME_DESCRIPTION },
      { property: "og:url", content: HOME_URL },
      { name: "twitter:title", content: HOME_TITLE },
      { name: "twitter:description", content: HOME_DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:image", content: "https://canton.w3ai.io/og-image.jpg?v=5" },
      { name: "twitter:image", content: "https://canton.w3ai.io/og-image.jpg?v=5" },
    ],
    scripts: [{ type: "application/ld+json", children: JSON.stringify(HOME_SCHEMA) }],
    links: [
      { rel: "preconnect", href: "https://project--0010867a-6723-40dc-979c-6835a3042bf7.lovable.app" },
      { rel: "alternate", hrefLang: "en", href: HOME_URL },
      { rel: "alternate", hrefLang: "x-default", href: HOME_URL },
      { rel: "alternate", type: "application/json", title: "Canton Signals AI agent tools", href: "/.well-known/webmcp.json" },
      { rel: "preload", as: "image", type: "image/webp", media: "(min-width: 721px)", href: DESKTOP_HERO.src, imageSrcSet: DESKTOP_HERO.srcSet, imageSizes: '100vw', fetchPriority: "high" },
      { rel: "preload", as: "image", type: "image/webp", media: "(max-width: 720px)", href: MOBILE_HERO.src, imageSrcSet: MOBILE_HERO.srcSet, imageSizes: '100vw', fetchPriority: "high" },
    ],
  }),
  component: () => <HomePage />,
});
