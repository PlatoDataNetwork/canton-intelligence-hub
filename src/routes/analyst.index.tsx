/** /analyst — the landing state. The console itself is mounted by the parent route. */
import { createFileRoute } from "@tanstack/react-router";
import config from "@/dashboard.config";

export const Route = createFileRoute("/analyst/")({
  head: () => ({ meta: [
    { title: `Analyst Research · ${config.title}` },
    { name: "description", content: `Source-cited financial and market research on ${config.company.legal}.` },
    { property: "og:title", content: `Analyst Research · ${config.title}` },
    { property: "og:description", content: `Source-cited financial and market research on ${config.company.legal}.` },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: () => null,
});
