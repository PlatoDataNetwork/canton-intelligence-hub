import { createFileRoute } from "@tanstack/react-router";
import { xDataQuery } from "@/xdata/XDataPage";
import { XDataTabsPage } from "@/xdata/XDataTabs";
import { xDataSearchSchema, xDataTabFromSlug } from "@/xdata/x-data-tabs";

const T = "X Data — Canton Signals & Infiniti Markets X Analytics";
const D = "Followers, impressions, engagement, replies, reposts, bookmarks and click analytics for @infinitimarkets, @CantonSignals and @infinitisignals.";
export const Route = createFileRoute("/_dashboard/x-data")({
  validateSearch: xDataSearchSchema,
  loaderDeps: ({ search }) => ({ tab: xDataTabFromSlug(search.tab) }),
  // The Video tab never waits for the X account bundle.
  loader: async ({ context, deps }) => { if (deps.tab === "posts") await context.queryClient.ensureQueryData(xDataQuery); },
  head: () => ({
    meta: [
      { title: T }, { name: "description", content: D },
      { property: "og:title", content: T }, { property: "og:description", content: D },
      { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "canonical", href: "https://canton.w3ai.io/x-data" }],
  }),
  component: XDataTabsPage,
});
