import { TopProgress } from "@/components/TopProgress";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useLocation,
  useMatches,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import mobileCss from "../mobile.css?url";
import { MobileTray } from "@/components/mobile/MobileTray";
import { PartnerBar } from "../components/PartnerBar";
import { AgentLauncher } from "../agent/AgentLauncher";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { ImageLoading } from '@/components/ImageLoading';

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: ({ matches }) => ({
    // Replace these placeholders with the app's name and description when first building the app.
    // Each content route, / included, must still set its own head(). Never add og:image or
    // twitter:image here: every page without its own would inherit the root's preview image.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content" },
      { title: "Canton Signals" },
      { name: "description", content: "Canton Signals — research and analytics across the Canton ecosystem" },
      { name: "author", content: "Infiniti Markets LLC" },
      { property: "og:title", content: "Canton Signals" },
      { property: "og:description", content: "Canton Signals — research and analytics across the Canton ecosystem" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:site", content: "@Lovable" },
    ],
    links: [
      // Self-referencing canonical on every page (leaf routes may add their own; first wins in crawlers only if identical).
      ...(() => {
        const last = matches[matches.length - 1];
        const path = (last?.pathname ?? "/").replace(/\/+$/, "") || "/";
        const ownCanonical = matches.some((m) => (m.links ?? []).some((l) => l?.rel === "canonical"));
        return ownCanonical ? [] : [{ rel: "canonical", href: `https://canton.w3ai.io${path === "/" ? "" : path}` }];
      })(),
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "stylesheet", href: mobileCss },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
      { rel: "icon", href: "/favicon.png", type: "image/png" },
    ],
    scripts: [
      { async: true, src: "https://www.googletagmanager.com/gtm.js?id=GTM-KN58V8VP" },
      {
        children:
          "window.dataLayer = window.dataLayer || [];\nfunction gtag(){dataLayer.push(arguments);}\ngtag('js', new Date());",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

const SITE_PATHS = new Set(["/", "/about", "/ecosystem", "/research", "/blog", "/feed", "/intelligence", "/intelligence-preview", "/cip-index", "/cipx-index", "/video", "/deepdive", "/community", "/api-docs", "/disclaimer", "/proposal", "/tour", "/ask", "/signals", "/projects", "/rewards", "/signals-v2"]);

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const { pathname } = useLocation();
  const clean = pathname.replace(/\/$/, "") || "/";
  const dashboard = useMatches().some((match) => match.routeId === "/_dashboard");
  const isSite = !dashboard && (SITE_PATHS.has(clean) || clean.startsWith("/feed/") || clean.startsWith("/feed/") || clean.startsWith("/projects/") || clean.startsWith("/rewards/") || clean.startsWith("/signals-v2/"));

  const bare = clean === "/signal-wave";
  // rewards.canton.w3ai.io opens the in-app Rewards page.
  useEffect(() => {
    if (location.hostname.startsWith("rewards.") && clean === "/") location.replace("/rewards");
  }, [clean]);

  if (bare) {
    return (
      <QueryClientProvider client={queryClient}>
        <Outlet />
      </QueryClientProvider>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <ImageLoading />
      <TopProgress />
      {!isSite && <PartnerBar />}
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <Outlet />
      {!isSite && <div className="owa-dash"><AgentLauncher /></div>}
      <MobileTray />
    </QueryClientProvider>
  );
}
