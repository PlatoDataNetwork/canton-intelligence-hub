import { createFileRoute, notFound, redirect } from "@tanstack/react-router";
import { NATIVE_PAGES } from "@/components/dashboard/nav";
import deepDives from "../../public/canton/research/deepdives-2026.json";

const SITE = "https://canton.w3ai.io";

/** Removed pages keep working for old shared links: they open the CIPX Index instead. */
const MOVED: Record<string, string> = { "index-compare": "/index", spotlight: "/showcase" };

/** Page keys the legacy dashboard renders; anything else is a real 404 (no soft 404s). */
const LEGACY_KEYS = new Set(["overview", "registry", "project", "github", "repo", "search", "feed", "signal", "calendar", "research", "showcase", "graph", "network", "adoption", "divergence", "community", "social", "coverage", "whitepapers", "whitepaper", "method", "old-index", "index", "explorer", "galaxy", "universe"]);

export const Route = createFileRoute("/_dashboard/$")({
  beforeLoad: ({ params }) => {
    const to = MOVED[params._splat ?? ""];
    if (to) throw redirect({ to, replace: true });
    const key = (params._splat ?? "").split("/")[0] ?? "";
    if (key && !LEGACY_KEYS.has(key) && !NATIVE_PAGES.has(key) && !key.startsWith("sip-")) throw notFound();
  },
  head: ({ params }) => {
    if (params._splat === 'github') return { meta: [
      { title: 'GitHub Intelligence — Canton Signals' },
      { name: 'description', content: 'Canton repository intelligence: dated commit history, contributor activity, releases and GitHub stats from the latest saved pull.' },
      { property: 'og:title', content: 'GitHub Intelligence — Canton Signals' },
      { property: 'og:description', content: 'Explore Canton repositories, contributor activity and the latest saved GitHub stats.' },
      { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' },
    ] };
    if (params._splat === 'explorer') return { meta: [
      { title: 'Canton Explorer — CantonSignals Network Activity' },
      { name: 'description', content: 'Explore Canton network totals, transaction history and recent transfers with timestamped observations and automatic updates.' },
      { property: 'og:title', content: 'Canton Explorer — CantonSignals Network Activity' },
      { property: 'og:description', content: 'Canton network totals, transaction history and recent transfers with timestamped observations.' },
      { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' }, { property: "og:image", content: "https://canton.w3ai.io/og-image.jpg?v=5" }, { name: "twitter:image", content: "https://canton.w3ai.io/og-image.jpg?v=5" },
    ] };
    const rid = params._splat?.startsWith("research/") ? params._splat.slice(9) : "";
    const dd = rid ? (deepDives as Array<{ id: string; title: string; desc: string }>).find((x) => x.id === rid) : undefined;
    if (dd) {
      const img = `${SITE}/canton/research/og/${dd.id}.png`;
      return {
        meta: [
          { title: `${dd.title} | Canton Signals` },
          { name: "description", content: dd.desc },
          { property: "og:title", content: dd.title },
          { property: "og:description", content: dd.desc },
          { property: "og:type", content: "article" },
          { property: "og:url", content: `${SITE}/research/${dd.id}` },
          { property: "og:image", content: img },
          { property: "og:image:width", content: "1200" },
          { property: "og:image:height", content: "630" },
          { name: "twitter:card", content: "summary_large_image" },
          { name: "twitter:image", content: img },
        ],
      };
    }
    const isPaper = params._splat === "whitepapers/canton-index-protocol";
    if (isPaper) return {
      meta: [
        { title: "CIPX Whitepaper — Basket mathematics, CIPX and short-position economics" },
        { name: "description", content: "Canton Index Protocol methodology, self-financing basket mathematics, hypothetical CIPX assumptions and whole-basket short-account economics and risks." },
        { property: "og:title", content: "CIPX Whitepaper — Mathematics and short-position economics" },
        { property: "og:description", content: "Read the 50% Canton Coin basket methodology and hypothetical short-position accounting, costs, collateral and limitations." },
        { property: "og:type", content: "article" },
        { name: "twitter:card", content: "summary_large_image" }, { property: "og:image", content: "https://canton.w3ai.io/og-image.jpg?v=5" }, { name: "twitter:image", content: "https://canton.w3ai.io/og-image.jpg?v=5" },
      ],
    };
    return {
    meta: [
      { title: `${params._splat?.split("/")[0] || "Ecosystem"} — Canton Signals Dashboard` },
      { name: "description", content: "Research and analytics across the Canton ecosystem." },
      { property: "og:title", content: `${params._splat?.split("/")[0] || "Ecosystem"} — Canton Signals Dashboard` },
      { property: "og:description", content: "Research and analytics across the Canton ecosystem." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" }, { property: "og:image", content: "https://canton.w3ai.io/og-image.jpg?v=5" }, { name: "twitter:image", content: "https://canton.w3ai.io/og-image.jpg?v=5" },
    ],
    };
  },
  // Rendered by the /app layout's legacy view until this page is ported.
  component: () => null,
});

