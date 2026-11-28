import { createFileRoute, Outlet, useMatches, useLocation } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/dashboard/AppShell";

/**
 * Server-rendered pages need one main heading for search engines; many dashboard
 * pages draw theirs in the browser. Render a screen-reader heading from the page
 * title and drop it once the page shows its own.
 */
function PageHeading() {
  const matches = useMatches();
  const { pathname } = useLocation();
  const [hasOwn, setHasOwn] = useState(false);
  const title = [...matches].reverse()
    .flatMap((m) => (m as { meta?: Array<{ title?: string } | undefined> }).meta ?? [])
    .find((x) => x?.title)?.title?.split(/\s[—|]\s/)[0];
  useEffect(() => {
    setHasOwn(false);
    const check = () => setHasOwn(document.querySelectorAll("h1:not([data-page-heading])").length > 0);
    check();
    const obs = new MutationObserver(check);
    obs.observe(document.body, { childList: true, subtree: true });
    return () => obs.disconnect();
  }, [pathname]);
  if (!title || hasOwn) return null;
  return <h1 data-page-heading className="sr-only">{title}</h1>;
}

export const Route = createFileRoute("/_dashboard")({
  component: () => <><PageHeading /><AppShell><Outlet /></AppShell></>,
});
