import { dashboardHref } from "@/lib/dashboard-path";
// Minimal react-router-dom compatibility layer so the imported CIP pages run on TanStack Router.
import { forwardRef, useEffect, type AnchorHTMLAttributes } from "react";
import { useRouter, useRouterState } from "@tanstack/react-router";

const MAP: Array<[string, string]> = [
  ["/sentiment", "/cip-sentiment"],
  ["/analyst", "/cip-sentiment"],
  ["/cipx-index", "/cipx-index"],
  ["/media", "/cip-media"],
  ["/cip-stack", "/cip-stack"],
  ["/oracle", "/cip-oracle"],
];

/** Old CIP path -> path inside this app. Unknown CIP paths fall back to CIPX Index. */
export function mapPath(to: string): string {
  if (/^https?:/.test(to)) return to;
  if (to.startsWith("/app/")) return dashboardHref(to);
  if (MAP.some(([, dest]) => to === dest || to.startsWith(dest + "/"))) return to;
  const [path, rest = ""] = to.split(/(?=[?#])/);
  const clean = (path ?? "").replace(/^\/(en|es|fr|de|pt|zh|ja|ko)(?=\/|$)/, "") || "/";
  for (const [from, dest] of MAP) {
    if (clean === from || clean.startsWith(from + "/")) return dest + clean.slice(from.length) + rest;
  }
  return "/cipx-index";
}
function unmap(pathname: string): string {
  for (const [from, dest] of MAP) if (from !== "/analyst" && pathname.startsWith(dest)) return from + pathname.slice(dest.length);
  return pathname;
}

export function useNavigate() {
  const router = useRouter();
  return (to: string | number, opts?: { replace?: boolean | undefined }) => {
    if (typeof to === "number") return router.history.go(to);
    const href = mapPath(to);
    if (/^https?:/.test(href)) { window.location.href = href; return; }
    opts?.replace ? router.history.replace(href) : router.history.push(href);
  };
}
export function useLocation() {
  const loc = useRouterState({ select: (s) => s.location });
  return { pathname: unmap(loc.pathname), search: loc.searchStr ?? "", hash: loc.hash ? `#${loc.hash}` : "", state: null, key: loc.href };
}
export function useParams<T extends Record<string, string | undefined> = Record<string, string | undefined>>(): T {
  const parts = useLocation().pathname.split("/").filter(Boolean);
  return { channel: parts[0] === "media" ? parts[1] : undefined, ticker: parts[0] === "cip-stack" ? parts[1] : undefined } as unknown as T;
}
export function useSearchParams(): [URLSearchParams, (next: URLSearchParams | Record<string, string>, o?: { replace?: boolean }) => void] {
  const router = useRouter();
  const loc = useRouterState({ select: (s) => s.location });
  const params = new URLSearchParams(loc.searchStr ?? "");
  const set = (next: URLSearchParams | Record<string, string>, o?: { replace?: boolean }) => {
    const qs = new URLSearchParams(next as Record<string, string>).toString();
    const href = loc.pathname + (qs ? `?${qs}` : "");
    o?.replace ? router.history.replace(href) : router.history.push(href);
  };
  return [params, set];
}
type LinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & { to: string; replace?: boolean };
export const Link = forwardRef<HTMLAnchorElement, LinkProps>(function Link({ to, replace, onClick, ...rest }, ref) {
  const router = useRouter();
  const href = mapPath(to);
  return (
    <a ref={ref} href={href} {...rest} onClick={(e) => {
      onClick?.(e);
      if (e.defaultPrevented || /^https?:/.test(href) || e.metaKey || e.ctrlKey || rest.target) return;
      e.preventDefault();
      replace ? router.history.replace(href) : router.history.push(href);
    }} />
  );
});
export const NavLink = Link;
export function Navigate({ to, replace }: { to: string; replace?: boolean }) {
  const nav = useNavigate();
  useEffect(() => { nav(to, { replace: !!replace }); }, [to]);
  return null;
}
