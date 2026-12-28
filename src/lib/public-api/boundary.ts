import { API_ROUTE_METHODS } from "./route-catalog";
import { apiError } from "./core";
/** The generated catalogue plus routes added since it was last rebuilt; drop an entry here once the catalogue lists it. */
export const API_ROUTES: readonly { path: string; methods: readonly string[] }[] = [...API_ROUTE_METHODS, { path: "/api/public/crypto-briefings", methods: ["POST"] }];
export function apiMethods(path: string): readonly string[] | undefined {
  const clean = path.replace(/\/$/, "") || "/";
  const found = API_ROUTES.find(route => {
    const pattern = route.path.replace(/\/$/, "").split("/").map(segment => segment === "$" ? ".*" : segment.startsWith("$") ? "[^/]+" : segment.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("/");
    return new RegExp(`^${pattern}$`).test(clean);
  });
  return found?.methods;
}
/** Website pages that intentionally live under /api/ and render HTML. */
export const API_HTML_PAGES = new Set(["/api/documentation"]);
export const isApiHtmlPage = (path: string) => API_HTML_PAGES.has(path.replace(/\/$/, ""));
/** Run before the website catch-all; /api can never be an HTML navigation. */
export function apiBoundary(request: Request): Response | null {
  const path = new URL(request.url).pathname;
  if (!path.startsWith("/api/") || isApiHtmlPage(path)) return null;
  const methods = apiMethods(path);
  if (!methods) return apiError(404, "not_found");
  if (!methods.includes(request.method)) return apiError(405, "method_not_allowed", undefined, { Allow: methods.join(", ") });
  return null;
}
