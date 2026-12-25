import { createFileRoute, Link, notFound, redirect } from "@tanstack/react-router";
import { BriefingPage } from "@/briefings/BriefingPage";
import { getBriefing } from "@/briefings/briefing.functions";
import { sentences } from "@/briefings/build";

export const Route = createFileRoute("/_dashboard/infiniti/signals/research/briefing/$company")({
  loader: async ({ params }) => {
    const b = await getBriefing({ data: { company: params.company } });
    if (!b) throw notFound();
    if (b.slug !== params.company) throw redirect({ to: "/infiniti/signals/research/briefing/$company", params: { company: b.slug }, statusCode: 301 });
    return b;
  },
  head: ({ loaderData: b }) => {
    if (!b) return { meta: [{ title: "Briefing not found | Canton Signals" }, { name: "robots", content: "noindex" }] };
    const title = `${b.name}: Canton company briefing | Canton Signals`, description = sentences(b.about.text, 160), url = `https://canton.w3ai.io/infiniti/signals/research/briefing/${b.slug}`;
    return {
      meta: [{ title }, { name: "description", content: description }, { property: "og:title", content: title }, { property: "og:description", content: description }, { property: "og:type", content: "article" }, { property: "og:url", content: url }],
      links: [{ rel: "canonical", href: url }],
    };
  },
  notFoundComponent: () => <p style={{ padding: 40 }}>There is no briefing for this company. <Link to="/infiniti/signals/research/briefing">See all briefings</Link></p>,
  component: Page,
});

function Page() {
  return <BriefingPage b={Route.useLoaderData()} />;
}
