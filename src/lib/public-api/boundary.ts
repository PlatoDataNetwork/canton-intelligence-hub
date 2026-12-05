import { API_ROUTE_METHODS } from "./route-catalog";
import { apiError } from "./core";
export function apiMethods(path: string): readonly string[] | undefined {
  const clean = path.replace(/\/$/, "") || "/";
  const found = API_ROUTE_METHODS.find(route => {
    const pattern = route.path.replace(/\/$/, "").split("/").map(segment => segment === "$" ? ".*" : segment.startsWith("$") ? "[^/]+" : segment.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("/");
    return new RegExp(`^${pattern}$`).test(clean);
  });
  return found?.methods;
}
/** Run before the website catch-all; /api can never be an HTML navigation. */
export function apiBoundary(request: Request): Response | null {
  const path = new URL(request.url).pathname;
  if (!path.startsWith("/api/")) return null;
  const methods = apiMethods(path);
  if (!methods) return apiError(404, "not_found");
  if (!methods.includes(request.method)) return apiError(405, "method_not_allowed", undefined, { Allow: methods.join(", ") });
  return null;
}
