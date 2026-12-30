import { createFileRoute, notFound, redirect } from "@tanstack/react-router";
import { NAV_GROUPS, NAV_ICONS, NATIVE_PAGES } from "@/components/dashboard/nav";
import { dashboardRedirect, isRemovedPage } from "@/lib/dashboard-path";
import { getProjectSeo } from "@/lib/project-seo/project-seo.functions";
import { getResearchSeo } from "@/lib/research-seo.functions";
import { catchAllPlan } from "@/lib/real-address/catch-all";
import { checkResearchAddress, type AddressStatus } from "@/lib/real-address/address.functions";
import deepDives from "../../public/canton/research/deepdives-2026.json";

const SITE = "https://canton.w3ai.io";
const DEEP_DIVES = deepDives as Array<{ id: string; title: string; desc: string }>;

/** First path segments the legacy dashboard (public/canton/app.js route()) actually renders. */
const LEGACY_PAGES = ["", "overview", "registry", "project", "github", "repo", "search", "feed", "calendar", "research", "showcase", "graph", "network", "adoption", "divergence", "community", "social", "coverage", "whitepapers", "whitepaper", "method", "old-index", "index", "explorer", "galaxy", "universe", "teaser", "deepdive"];
const KNOWN = new Set<string>([...LEGACY_PAGES, ...NATIVE_PAGES, ...Object.keys(NAV_ICONS), ...NAV_GROUPS.flatMap(([, items]) => items.map(([k]) => k))]);

export const Route = createFileRoute("/_dashboard/$")({
  beforeLoad: ({ params, location }) => {
    const splat = params._splat ?? "";
    // Showcase is archived (2026-12-16): its pages and company articles go to the Registry with a
    // temporary redirect, so they can return later.
    const spot = /^research\/(?:spotlight|showcase)-([^/?#]+)\/?$/.exec(splat);
    if (spot?.[1]) throw redirect({ href: `/registry/${spot[1]}`, statusCode: 302 });
    if (/^(?:showcase|spotlight)(?:\/|$)/.test(splat)) throw redirect({ href: "/registry", statusCode: 302 });
    const researchDeck = /^whitepapers\/canton-network-ecosystem-deep-dive\/deck(?:\/(\d+))?\/?$/.exec(splat);
    if (researchDeck) throw redirect({ href: `/research-deck?slide=${researchDeck[1] ?? '1'}`, statusCode: 301 });
    // One shared slug map handles old dashboard links, retaining story suffixes and browser state.
    const to = dashboardRedirect(splat);
    if (to) throw redirect({ href: to + location.searchStr + (location.hash ? "#" + location.hash : ""), statusCode: 301 });
    // Unknown addresses must answer 404, not an empty dashboard page with status 200.
    const seg = splat.replace(/\/+$/, "").split("/")[0] ?? "";
    if (isRemovedPage(splat)) throw notFound();
    if (!KNOWN.has(seg) && !seg.startsWith("sip-")) throw notFound();
  },
  // Registry company pages get their own title, description and Schema.org data; a failed lookup falls back to the generic tags.
  // Research reports outside the deep-dive list get their catalogue title and summary the same way.
  loader: async ({ params }) => {
    const splat = params._splat ?? "";
    // A real 404 only from the server: a sub-address this page cannot open, or a report no catalogue knows.
    // A failed or slow catalogue read keeps today's page. Company addresses are looked up below.
    if (typeof window === "undefined") {
      const plan = catchAllPlan(splat);
      let status: AddressStatus = plan.kind === "missing" ? "missing" : "ok";
      if (plan.kind === "research") status = await checkResearchAddress({ data: { id: plan.id } }).catch((): AddressStatus => "error");
      if (status === "missing") throw notFound();
    }
    const m = /^registry\/([^/]+)\/?$/.exec(splat);
    const r = /^research\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?$/.exec(splat);
    if (m?.[1]) {
      // "error" keeps today's page: an id that cannot be decoded, or a failed or slow lookup, answers 200.
      let found: Awaited<ReturnType<typeof getProjectSeo>> = { status: "error" };
      try {
        found = await getProjectSeo({ data: { id: decodeURIComponent(m[1]) } });
      } catch {
        // keep "error"
      }
      // A real 404 only from the server, and only when every lookup worked and none knows the company.
      if (found.status === "missing" && typeof window === "undefined") throw notFound();
      return { projectSeo: found.status === "ok" ? found.seo : null, researchSeo: null };
    }
    try {
      if (r?.[1] && !DEEP_DIVES.some((x) => x.id === r[1])) return { projectSeo: null, researchSeo: await getResearchSeo({ data: { id: r[1] } }) };
    } catch {
      // fall through to the generic tags
    }
    return { projectSeo: null, researchSeo: null };
  },
  head: ({ params, loaderData }) => {
    const ps = loaderData?.projectSeo;
    if (ps) return {
      meta: [
        { title: ps.title },
        { name: "description", content: ps.description },
        { property: "og:title", content: ps.title },
        { property: "og:description", content: ps.description },
        { property: "og:type", content: "profile" },
        { property: "og:url", content: ps.url },
        { name: "twitter:card", content: "summary_large_image" }, { property: "og:image", content: "https://canton.w3ai.io/og-image.jpg?v=5" }, { name: "twitter:image", content: "https://canton.w3ai.io/og-image.jpg?v=5" },
      ],
      scripts: [{ type: "application/ld+json", children: ps.jsonLd }],
    };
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
    const dd = rid ? DEEP_DIVES.find((x) => x.id === rid) : undefined;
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
    const rs = loaderData?.researchSeo;
    if (rs) return {
      meta: [
        { title: rs.title },
        { name: "description", content: rs.description },
        { property: "og:title", content: rs.title },
        { property: "og:description", content: rs.description },
        { property: "og:type", content: "article" },
        { property: "og:url", content: rs.url },
        { name: "twitter:card", content: "summary_large_image" }, { property: "og:image", content: "https://canton.w3ai.io/og-image.jpg?v=5" }, { name: "twitter:image", content: "https://canton.w3ai.io/og-image.jpg?v=5" },
      ],
    };
    if (params._splat === "whitepapers/canton-network-ecosystem-deep-dive") return {
      meta: [
        { title: "The Canton Network Ecosystem — Updated Deep Dive | Canton Signals" },
        { name: "description", content: "Canton ecosystem research with technical diagrams, Daml contract lifecycles, transaction processing, traffic, integration boundaries and Canton For Dummies. Updated Dec 2, 2026." },
        { property: "og:title", content: "The Canton Network Ecosystem — Canton Signals Deep Dive" },
        { property: "og:description", content: "Explore Canton through sourced technical diagrams, dated revenue charts, Canton Power 25, adoption, validator economics and Canton For Dummies." },
        { property: "og:type", content: "article" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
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

