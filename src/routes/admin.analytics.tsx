import { createFileRoute, redirect } from "@tanstack/react-router";
import { SeoPage } from "@/seo/SeoPage";
import { analyticsMovedTab, analyticsSearchSchema } from "@/seo/analytics-tabs";

export const Route = createFileRoute("/admin/analytics")({
  validateSearch: analyticsSearchSchema,
  beforeLoad: ({ search }) => {
    const moved = analyticsMovedTab(search.tab);
    if (moved) throw redirect({ ...moved, statusCode: 301 });
  },
  head: () => ({ meta: [{ title: "Analytics · Canton Signals Admin" }] }),
  component: SeoPage,
});
