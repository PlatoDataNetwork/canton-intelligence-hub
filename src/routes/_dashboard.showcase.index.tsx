import { createFileRoute, redirect } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { ShowcaseBrowser, type ShowcaseItem } from "@/components/dashboard/ShowcaseBrowser";

type Spot = { id: string; pid: string; name: string; title: string; desc: string; summary?: string };
type RegProject = { id: string; name: string; logo?: string; categories?: string[]; domain?: string; website?: string; adoption?: { stage?: string }; relationship_count?: number; completeness?: number };

/** Card headline = the article's own title, with the "Showcase: <Company> — " lead-in dropped. */
const headlineOf = (x: Spot) => {
  let t = x.title.replace(/^\s*Showcase\s*[:\-–—]\s*/i, "").trim();
  const nm = x.name.trim();
  if (nm && t.toLowerCase().startsWith(nm.toLowerCase())) {
    const rest = t.slice(nm.length).replace(/^[\s:–—-]+/, "");
    if (rest) t = rest;
  }
  return t || x.title;
};

const showcaseQuery = queryOptions({
  queryKey: ["showcase-browser"],
  queryFn: async (): Promise<{ items: ShowcaseItem[]; total: number }> => {
    const [s, r] = await Promise.all([fetch("/canton/research/spotlights.json?v=2"), fetch("/canton/data/registry.json")]);
    if (!s.ok || !r.ok) throw new Error("Could not load showcases.");
    const spots = (await s.json()) as Spot[];
    const reg = (await r.json()) as { projects: RegProject[] };
    const byId = new Map(reg.projects.map((p) => [p.id, p]));
    const items: ShowcaseItem[] = spots.map((x) => {
      const p = byId.get(x.pid) || byId.get(x.id.replace(/^spotlight-/, ""));
      return {
        id: x.id,
        pid: x.pid,
        name: p?.name || x.name,
        headline: headlineOf(x),
        summary: x.summary || x.desc,
        sector: p?.categories?.[0] || "Other",
        logo: p?.logo,
        domain: p?.domain || (p?.website ? p.website.replace(/^https?:\/\//, "").replace(/\/.*$/, "") : ""),
        stage: p?.adoption?.stage,
        relations: p?.relationship_count ?? 0,
        completeness: p?.completeness ?? 0,
      };
    });
    return { items, total: reg.projects.length };
  },
  staleTime: 60 * 60_000,
});

const T = "Canton Showcase — Canton Signals";
const D = "Every Canton ecosystem company profiled from its own website and directory listing, with links to its code, social channels and research.";
/*
 * ARCHIVED (2026-12-16): Showcase is taken off the site. The page code below stays in the repo so it
 * can return; until then /showcase sends visitors to the Registry with a temporary redirect, so
 * browsers don't cache the move. To restore, delete beforeLoad.
 */
export const Route = createFileRoute("/_dashboard/showcase/")({
  beforeLoad: () => { throw redirect({ to: "/registry", statusCode: 302 }); },
  head: () => ({ meta: [{ title: T }, { name: "description", content: D }, { property: "og:title", content: T }, { property: "og:description", content: D }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }, { property: "og:image", content: "https://canton.w3ai.io/og-image.jpg?v=5" }, { name: "twitter:image", content: "https://canton.w3ai.io/og-image.jpg?v=5" }] }),
  // ssr: false (restore with the page): beforeLoad must run on the server for the redirect.
  loader: ({ context }) => context.queryClient.ensureQueryData(showcaseQuery),
  component: ShowcasePage,
  errorComponent: ({ error }) => <main><h1>Canton Showcase</h1><p className="lede">{error instanceof Error ? error.message : "Could not load showcases."}</p></main>,
});

function ShowcasePage() {
  const { data } = useSuspenseQuery(showcaseQuery);
  return <ShowcaseBrowser items={data.items} total={data.total} />;
}
