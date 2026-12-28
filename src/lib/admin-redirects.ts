import { redirect } from "@tanstack/react-router";

/**
 * Analytics and X Data briefly lived under /admin, and browsers may still hold the permanent redirects
 * there. `from=admin` makes the target differ from the cached address, so the two can never loop.
 */
export function leaveAdmin(path: "/analytics" | "/x-data", searchStr: string) {
  const query = new URLSearchParams(searchStr);
  query.set("from", "admin");
  return redirect({ href: `${path}?${query}`, statusCode: 307 });
}
