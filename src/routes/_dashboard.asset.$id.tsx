import { createFileRoute, notFound } from "@tanstack/react-router";
import { PRICED_ASSETS as CANDIDATES } from "@/research/cip-basket";
import { AssetPage } from "@/asset-page/AssetPage";

export const Route = createFileRoute("/_dashboard/asset/$id")({
  loader: ({ params }) => { const c = CANDIDATES.find((x) => x.id === params.id); if (!c) throw notFound(); return { name: c.name, symbol: c.symbol }; },
  head: ({ loaderData }) => {
    const t = loaderData ? `${loaderData.name} (${loaderData.symbol}) price, chart & analysis — CIPX Index` : "Constituent — CIPX Index";
    const d = loaderData ? `Live ${loaderData.name} price with candlestick charts, technical overlays, market data, GitHub activity and Canton news.` : "CIPX Index constituent page.";
    return { meta: [{ title: t }, { name: "description", content: d }, { property: "og:title", content: t }, { property: "og:description", content: d }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] };
  },
  ssr: false,
  component: () => { const { id } = Route.useParams(); return <AssetPage id={id} />; },
  notFoundComponent: () => <div style={{ padding: 40 }}>This asset is not a CIPX Index constituent.</div>,
});
