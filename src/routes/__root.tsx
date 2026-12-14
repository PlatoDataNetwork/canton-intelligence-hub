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
import { HOME_DESCRIPTION } from "@/components/site/home-geo";
import { CompanyAnalyticsTracker } from "@/company-analytics/CompanyAnalyticsTracking";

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
  head: () => ({
    // Replace these placeholders with the app's name and description when first building the app.
    // Each content route, / included, must still set its own head(). Never add og:image or
    // twitter:image here: every page without its own would inherit the root's preview image.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content" },
      { title: "Canton Signals" },
      { name: "description", content: "Canton Signals — research and analytics across the Canton ecosystem" },
      { name: "author", content: "Infiniti Markets LLC" },
      { name: "msvalidate.01", content: "DC302E7D5FFA7B0CFE00C9EA944E8F08" },
      { property: "og:title", content: "Canton Signals" },
      { property: "og:description", content: "Canton Signals — research and analytics across the Canton ecosystem" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:site", content: "@infinitisignals" },
      { name: "theme-color", content: "#0b0b0c", media: "(prefers-color-scheme: dark)" },
      { name: "theme-color", content: "#f6f6f2", media: "(prefers-color-scheme: light)" },
    ],
    links: [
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
      { rel: "alternate", type: "application/rss+xml", title: "Canton Signals — Signal Feed", href: "https://canton.w3ai.io/rss.xml" },
      { rel: "sitemap", type: "application/xml", title: "Canton Signals sitemap", href: "https://canton.w3ai.io/sitemap.xml" },
    ],
    scripts: [
      { type: "application/ld+json", children: JSON.stringify(SITE_SCHEMA) },
      { defer: true, src: "https://zephyr.w3ai.io/analytics/tracker.js", "data-site-id": "wa_68d1fe5f92f7" },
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

/**
 * Self-heal for build files cached as 404s. The host gives every /assets/* reply a one-year
 * "immutable" cache header, including the 404 a browser can get in the seconds a deploy switches
 * over; that browser then keeps a broken page. When a build file fails, re-fetch the failed files
 * past the cache (which replaces the bad copies) and reload once. Runs before any asset loads.
 */
const ASSET_HEAL = `(function(){var K='ci-asset-heal',T=0,S={};function heal(u){if(u&&/\\/assets\\//.test(u))S[u]=1;clearTimeout(T);T=setTimeout(function(){var n=+(sessionStorage.getItem(K)||0);if(n>=2)return;try{performance.getEntriesByType('resource').forEach(function(e){if(e.responseStatus>=400&&/\\/assets\\//.test(e.name))S[e.name]=1})}catch(x){}var l=Object.keys(S);if(!l.length)return;sessionStorage.setItem(K,n+1);Promise.all(l.map(function(u){return fetch(u,{cache:'reload'}).catch(function(){})})).then(function(){location.reload()})},300)}addEventListener('error',function(e){var t=e.target;if(t&&(t.tagName==='SCRIPT'||t.tagName==='LINK'))heal(t.src||t.href)},true);addEventListener('vite:preloadError',function(){heal()});addEventListener('unhandledrejection',function(e){if(/dynamically imported module|Importing a module script failed/i.test(String(e.reason&&e.reason.message||e.reason)))heal()});addEventListener('load',function(){setTimeout(function(){sessionStorage.removeItem(K)},15000)})})();`;

const SITE_URL = "https://canton.w3ai.io";
const SITE_SCHEMA = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization", "@id": `${SITE_URL}/#organization`, name: "Canton Signals", legalName: "Infiniti Markets LLC",
      url: SITE_URL, logo: `${SITE_URL}/favicon.png`, email: "Infiniiti@w3ai.io", description: HOME_DESCRIPTION,
      knowsAbout: ["Canton Network", "tokenization", "real-world assets", "public GitHub activity", "CIPX Index"],
      contactPoint: { "@type": "ContactPoint", contactType: "customer support", email: "Infiniiti@w3ai.io", availableLanguage: "English" },
      sameAs: ["https://www.linkedin.com/company/infinitimarkets/", "https://x.com/infinitisignals", "https://t.me/infinitimarkets", "https://www.facebook.com/share/1FdPnhs9EP/"],
    },
    {
      "@type": "WebSite", "@id": `${SITE_URL}/#website`, name: "Canton Signals", url: SITE_URL, inLanguage: "en",
      description: HOME_DESCRIPTION,
      publisher: { "@id": `${SITE_URL}/#organization` },
      potentialAction: { "@type": "SearchAction", target: `${SITE_URL}/search?q={search_term_string}`, "query-input": "required name=search_term_string" },
    },
  ],
};
/** Pages that publish their own canonical link in head(). */
const OWN_CANONICAL = (path: string) => path === "/videos" || path === "/video" || path.startsWith("/video/") || path === "/deepdive" || path === "/network/analytics" || path.startsWith("/feed/");

function RootShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const clean = pathname.replace(/\/+$/, "") || "/";
  return (
    <html lang="en">
      <head>
        <script dangerouslySetInnerHTML={{ __html: ASSET_HEAL }} />
        <HeadContent />
        {!OWN_CANONICAL(clean) && <link rel="canonical" href={SITE_URL + (clean === "/" ? "/" : clean)} />}
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

const SITE_PATHS = new Set(["/", "/about", "/ecosystem", "/research", "/blog", "/feed", "/intelligence", "/intelligence-preview", "/cip-index", "/cipx-index", "/video", "/deepdive", "/community", "/disclaimer", "/proposal", "/tour", "/ask", "/projects", "/rewards", "/signals-v2"]);

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const { pathname } = useLocation();
  const clean = pathname.replace(/\/$/, "") || "/";
  const dashboard = useMatches().some((match) => match.routeId === "/_dashboard");
  const isSite = !dashboard && (clean === "/videos" || clean.startsWith("/video/") || SITE_PATHS.has(clean) || clean.startsWith("/feed/") || clean.startsWith("/feed/") || clean.startsWith("/projects/") || clean.startsWith("/rewards/") || clean.startsWith("/signals-v2/"));

  const bare = clean === "/signal-wave" || clean === "/research-deck-preview" || clean === "/research-deck";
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
      <CompanyAnalyticsTracker />
      <TopProgress />
      {!isSite && <PartnerBar />}
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <Outlet />
      {!isSite && <div className="owa-dash"><AgentLauncher /></div>}
      <MobileTray />
    </QueryClientProvider>
  );
}
