import { dashboardHref, dashboardLocationHref } from "@/lib/dashboard-path";
import { currentLang, releaseTranslator, translatorLoaded } from "@/lib/translate";
import { useEffect, useRef } from "react";
import { useRouter } from "@tanstack/react-router";
import { esc, hashToApp, loadLegacy } from "./LegacyMount";
import { startFeedRefresh } from "@/lib/feed-refresh";
import { installPageHeadHtml } from "@/components/site/page-head-html";

installPageHeadHtml();

type Reg = { projects: { id: string; name: string }[]; news: unknown[] };
declare global { interface Window { CantonFeed?: { render: (c: Record<string, unknown>) => void; destroy: () => void; update?: () => void } } }

let reg: Promise<Reg> | null = null;
const loadReg = (): Promise<Reg> => (reg ??= fetch("/canton/data/registry.json").then((r) => { if (!r.ok) { reg = null; throw new Error("registry"); } return r.json(); }));

/** Mounts the static Signal Feed natively; story slugs map to /signals/<slug>. */
export function FeedMount({ slug }: { slug?: string }) {
  const ref = useRef<HTMLElement>(null);
  const router = useRouter();
  useEffect(() => {
    let live = true;
    const el = ref.current;
    if (!el) return;
    // Arriving here inside the app while another language is on: the translator has already run and
    // would leave the feed in English, so load this address as a fresh page instead.
    if (currentLang() !== "en" && translatorLoaded()) { window.location.reload(); return; }
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest("a");
      const h = a?.getAttribute("href");
      if (h && h.startsWith("#/")) { e.preventDefault(); router.history.push(hashToApp(h)); }
    };
    el.addEventListener("click", onClick);
    // A linked story: ask for it (with its full article) now, while feed.js is still downloading.
    // Once feed.js has loaded it makes this request itself (and keeps the answer), so only the first mount asks.
    const w = window as unknown as { __cantonStory?: { slug: string; response: Promise<Response> } | null };
    if (slug && !window.CantonFeed && w.__cantonStory?.slug !== slug) w.__cantonStory = { slug, response: fetch("/api/public/feed-story?slug=" + encodeURIComponent(slug)) };
    // Paint the feed as soon as its script loads; the large registry file fills in names afterwards.
    const R: Reg = { projects: [], news: [] };
    const P: Record<string, Reg["projects"][number]> = {};
    (window as unknown as { CantonFeedRefresh: typeof startFeedRefresh }).CantonFeedRefresh = startFeedRefresh;
    loadLegacy("/canton/feed.js?v=74", "/canton/feed.css?v=31").then(() => {
      if (!live || !window.CantonFeed) return;
      window.CantonFeed.render({
        view: el, R, P, esc, slug: slug ?? "",
        route: (path: string) => {
          const href = dashboardLocationHref(path, window.location.search, window.location.hash);
          const current = window.location.pathname + window.location.search + window.location.hash;
          if (current !== href) window.history.replaceState(window.history.state, "", href);
        },
        go: (h: string) => router.history.push(hashToApp(h)),
        href: (path: string) => dashboardHref(path),
        ready: releaseTranslator,
      });
      loadReg().then((full) => {
        if (!live) return;
        R.projects = full.projects; R.news = full.news;
        for (const p of full.projects) P[p.id] = p;
        window.CantonFeed?.update?.();
      }).catch(() => {});
    }).catch(() => { el.innerHTML = '<h1>Canton Signal Feed</h1><p class="lede">The feed could not load. Refresh to try again.</p>'; });
    return () => { live = false; el.removeEventListener("click", onClick); window.CantonFeed?.destroy(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <main ref={ref}><section className="feed-page" aria-busy="true" aria-label="Loading signals"><div className="research-loading"><span className="loader"></span></div></section></main>;
}
