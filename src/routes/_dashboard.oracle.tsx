import { createFileRoute } from "@tanstack/react-router";
import { OraclePage } from "@/apps/oracle/OraclePage";
import { KINDS, type Kind } from "@/apps/oracle/types";
import { pageHead } from "@/apps/ui";

export const Route = createFileRoute("/_dashboard/oracle")({
  validateSearch: (s: Record<string, unknown>): { q?: string; tab?: Kind } => {
    const q = typeof s["q"] === "string" || typeof s["q"] === "number" ? String(s["q"]).slice(0, 120) : "", tab = KINDS.find((k) => k === s["tab"]);
    return { ...(q ? { q } : {}), ...(tab ? { tab } : {}) };
  },
  head: () => pageHead("Oracle: search the Canton ecosystem — Canton Signals", "Search Canton companies, repositories, developers, research and signals in one place."),
  component: Page,
});
function Page() { const { q, tab } = Route.useSearch(); return <OraclePage q={q ?? ""} tab={tab ?? "all"} />; }
