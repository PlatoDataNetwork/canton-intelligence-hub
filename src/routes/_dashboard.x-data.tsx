import { createFileRoute } from "@tanstack/react-router";
import { XDataPage, xDataQuery } from "@/xdata/XDataPage";

const T = "X Data — Canton Signals & Infiniti Markets X Analytics";
const D = "Followers, impressions, engagement, replies, reposts, bookmarks and click analytics for @infinitimarkets, @CantonSignals and @infinitisignals.";
export const Route = createFileRoute("/_dashboard/x-data")({
  loader: ({ context }) => context.queryClient.ensureQueryData(xDataQuery),
  head: () => ({
    meta: [
      { title: T }, { name: "description", content: D },
      { property: "og:title", content: T }, { property: "og:description", content: D },
      { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "canonical", href: "https://canton.w3ai.io/x-data" }],
  }),
  component: XDataPage,
});
