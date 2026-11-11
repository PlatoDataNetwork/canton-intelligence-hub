import { useCallback, useEffect, useMemo, useState } from "react";
import { flushSync } from "react-dom";

import { CampaignView } from "./Campaign";
import { type CloudState, loadCloudData, watchCloudData } from "./cloud";
import type { Company } from "./company";
import { complete, DashCtx, type Dash } from "./context";
import { IntelView } from "./Intel";
import { CalendarView } from "./CalendarView";
import { ReportView } from "./Reporting";
import { SiteView } from "./Site";
import { RebrandingView } from "./Rebranding";
import { AiSearchView } from "./AiSearch";
import { CommunitiesView } from "./Communities";
import { DocumentsView } from "./Documents";
import { AskView } from "./Ask";
import { snapshotRows } from "./documents-data";
import { Button } from "@/components/ui/button";
import { LanguagePicker } from "./Translate";
import { iso, store } from "./lib";
import type { Data, Week } from "./types";
import { ToastProvider } from "./ui";

type View =
  | "campaign"
  | "calendar"
  | "intel"
  | "report"
  | "site"
  | "aisearch"
  | "communities"
  | "rebranding"
  | "documents"
  | "ask";

/**
 * Each view owns a hash prefix for its sections: #c- Calendar, #i- Intelligence, #r- Reporting,
 * #w- Website, bare
 * Campaign. The prefix is what routes a deep link to the right view, so moving a section between views
 * means moving its anchor too.
 */
const VIEWS = [
  "campaign",
  "calendar",
  "intel",
  "report",
  "site",
  "aisearch",
  "communities",
  "rebranding",
  "documents",
  "ask",
] as const;
const isView = (v: unknown): v is View => VIEWS.includes(v as View);
/** The Website view's hash. Configurable so a brand can name it; "#website" is the default and stays
    an alias either way, so links written before a rename still land. */
const SITE_HASH_DEFAULT = "#website";
const siteHash = (cfg: Company["config"]) => cfg.siteHash || SITE_HASH_DEFAULT;

/** The hash a view switch writes, and the one older links use. */
const viewHash = (cfg: Company["config"]): Record<View, string> => ({
  campaign: "#overview",
  calendar: "#calendar",
  intel: "#intelligence",
  report: "#reporting",
  site: siteHash(cfg),
  rebranding: "#rebranding",
  aisearch: "#aisearch",
  communities: "#communities",
  documents: "#documents",
  ask: "#ask",
});

const viewFromHash = (cfg: Company["config"]): View | null => {
  const hs = location.hash;
  if (hs === "#aisearch" || hs.startsWith("#a-")) return "aisearch";
  if (hs === "#communities" || hs.startsWith("#c-")) return "communities";
  if (hs === "#documents" || hs.startsWith("#d-")) return "documents";
  if (hs === "#ask" || hs.startsWith("#q-")) return "ask";
  if (hs === "#rebranding" || hs.startsWith("#b-")) return "rebranding";
  if (hs === "#calendar" || hs.startsWith("#c-")) return "calendar";
  if (hs === "#intelligence" || hs.startsWith("#i-")) return "intel";
  if (hs === "#reporting" || hs.startsWith("#r-")) return "report";
  if (hs === siteHash(cfg) || hs === SITE_HASH_DEFAULT || hs.startsWith("#w-")) return "site";
  if (hs && hs !== "#") return "campaign";
  return null;
};

/** The saved campaign if it still exists, else the current one, else the first. */
function pickCampaign(list: Data["campaigns"], wanted: string | null) {
  if (wanted && list.some((c) => c.id === wanted)) return wanted;
  return (list.find((c) => c.current) || list[0])?.id ?? "";
}

/** The whole page for one company: its config and copy, and the bundled data snapshot. */
export function Dashboard({ config: cfg, content: txt, snapshot }: Company & { snapshot: Data }) {
  const K = cfg.key;
  const today = useMemo(() => iso(new Date()), []);
  // Starts from the bundled snapshot; Lovable Cloud replaces it once loaded and keeps it live.
  const [data, setData] = useState<Data>(() => complete(snapshot, cfg.company.ticker));
  const [cloud, setCloud] = useState<CloudState>("off");
  const [documents, setDocuments] = useState(() => snapshotRows(snapshot));
  const [wanted, setCampaignState] = useState(() => store.get(K + "-campaign"));
  const campaign = pickCampaign(data.campaigns, wanted);
  const [libWeek, setLibWeek] = useState<number | "All" | null>(null);
  const [wantView, setViewState] = useState<View>(() => {
    const saved = store.get(K + "-view");
    return viewFromHash(cfg) || (isView(saved) ? saved : "campaign");
  });

  const setCampaign = useCallback(
    (id: string) => {
      setCampaignState(id);
      setLibWeek(null);
      store.set(K + "-campaign", id);
    },
    [K],
  );

  const dash = useMemo<Dash>(() => {
    const mine = <T extends { campaign?: string | undefined }>(arr: T[]) =>
      arr.filter((x) => !x.campaign || x.campaign === campaign);
    const weeks = mine(data.weeks).sort((a, b) => (a.n || 0) - (b.n || 0));
    const weekState = (w: Week) =>
      (today > w.end ? "done" : today >= w.start ? "now" : "next") as "done" | "now" | "next";
    const weekOf = (date: string) => weeks.find((w) => date >= w.start && date <= w.end) || null;
    return {
      data,
      cfg,
      txt,
      today,
      campaign,
      setCampaign,
      mine,
      weeks,
      weekState,
      weekOf,
      libWeek,
      setLibWeek,
    };
  }, [campaign, cfg, data, libWeek, setCampaign, today, txt]);

  useEffect(() => {
    let alive = true,
      timer: ReturnType<typeof setTimeout> | undefined;
    const load = () =>
      loadCloudData()
        .then(({ state, data: d, rows }) => {
          if (!alive) return;
          setCloud(state);
          setDocuments(rows ?? snapshotRows(snapshot));
          if (d) setData(complete(d, cfg.company.ticker));
        })
        .catch((e: unknown) => {
          if (alive) setCloud("error");
          console.warn("[dashboard] Lovable Cloud data did not load; showing the snapshot.", e);
        });
    void load();
    // Batch a burst of row changes into one reload.
    const stop = watchCloudData(() => {
      clearTimeout(timer);
      timer = setTimeout(load, 400);
    });
    return () => {
      alive = false;
      clearTimeout(timer);
      stop();
    };
  }, []);

  // Phone menu: closes on Escape, on a tap outside the header, and when the layout grows past phone width.
  const [menu, setMenu] = useState(false);
  useEffect(() => {
    if (!menu) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false);
    const tap = (e: MouseEvent) =>
      !(e.target as Element | null)?.closest?.(".top") && setMenu(false);
    const mq = matchMedia("(min-width: 761px)");
    const wide = () => mq.matches && setMenu(false);
    addEventListener("keydown", key);
    addEventListener("click", tap);
    mq.addEventListener?.("change", wide);
    return () => {
      removeEventListener("keydown", key);
      removeEventListener("click", tap);
      mq.removeEventListener?.("change", wide);
    };
  }, [menu]);

  // The sticky header's own height, published as --top-h so every scroll target clears it.
  // Hardcoding the offset is what put the campaign tab row behind the header on phones: the header
  // has been two rows tall since 1.1.0, and it grows again with a longer brand or a third view tab.
  // Measured from the bar (.in) rather than <header>, so an open Menu panel does not push the offset
  // down — the panel closes on the same click that scrolls. dash.css carries one generous fallback for
  // the first paint, before this runs.
  useEffect(() => {
    const bar = document.querySelector<HTMLElement>(".top .in");
    if (!bar) return;
    const set = () =>
      document.documentElement.style.setProperty(
        "--top-h",
        // + the header's 1px bottom border, which .in does not include.
        `${Math.ceil(bar.getBoundingClientRect().height) + 1}px`,
      );
    set();
    if (typeof ResizeObserver === "undefined") return; // jsdom has neither layout nor this observer
    const ro = new ResizeObserver(set);
    ro.observe(bar);
    return () => ro.disconnect();
  }, []);

  const setView = (v: View, push: boolean) => {
    setMenu(false);
    setViewState(v);
    store.set(K + "-view", v);
    if (push) {
      history.replaceState(null, "", viewHash(cfg)[v]);
      window.scrollTo(0, 0);
    }
  };

  useEffect(() => {
    const on = () => {
      const v = viewFromHash(cfg);
      if (v) setViewState(v);
    };
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, [cfg]);

  // The original SNES artifact linked campaigns as #pr-<campaign>; honour them where config asks (aliases).
  useEffect(() => {
    const hs = location.hash;
    if (!cfg.aliases?.includes("pr") || !hs.startsWith("#pr-")) return;
    const id = decodeURIComponent(hs.slice(4));
    if (data.campaigns.some((c) => c.id === id)) {
      setCampaign(id);
      setViewState("campaign");
      history.replaceState(null, "", "#overview");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A deep link to a section of the current view scrolls there once it has rendered.
  useEffect(() => {
    const hs = location.hash.slice(1);
    if (hs && !["overview", "intelligence", "reporting"].includes(hs))
      document.getElementById(hs)?.scrollIntoView();
  }, []);

  useEffect(() => {
    document.title = cfg.title;
  }, [cfg.title]);

  // The Reporting view is gated on having something to report, the way #release and #report already
  // are. A tab onto two empty states reads as broken rather than as empty, and it appears by itself the
  // moment the data lands. The clamp is the other half: never hold a viewer on a view with no tab.
  const hasReadings = data.metrics.some((m) => m.metric === "followers" && m.value != null);
  // Channels alone are not enough: COPR lists eight and has never been read, and its accounts already
  // show on the Campaign view's channel cards. Presence adds audience and growth, so without a reading
  // it adds nothing.
  const hasReporting = hasReadings || data.reports.length > 0 || data.placements.length > 0;
  // The Website view is gated the same way: only a dashboard that describes an owned site has one.
  const hasSite = data.sites.length > 0;
  // The Calendar view is gated on there being something dated. It reuses Campaign's own calendar at the
  // width of a page, so a dashboard with a handful of events loses nothing by not having the tab: the
  // block inside Schedule already shows them.
  const hasCalendar = data.events.length > 0;
  // The AI Search view is the home of both audits, so it exists wherever either one does. Gated on
  // the collections rather than on the newer fields: a dashboard whose run predates them still has an
  // AI-visibility module, and that module lives here now.
  const hasAiSearch = data.geo.length > 0 || data.seo.length > 0;
  // Gated on the pack being supplied, like every other content-driven view.
  const hasCommunities = !!txt.communities;
  const available: Record<View, boolean> = {
    campaign: true,
    calendar: hasCalendar,
    intel: true,
    report: hasReporting,
    site: hasSite,
    aisearch: hasAiSearch,
    communities: hasCommunities,
    rebranding: !!txt.rebranding,
    documents: true,
    // Gated on the copy pack and on there being price series to ask about.
    ask: !!txt.ask && data.market.length > 0,
  };
  // General, not a special case per view. This used to read `wantView === "report" && !hasReporting`,
  // which is correct for exactly one gated view and silently wrong for the next one added: a stored
  // preference pointing at a tab that is no longer there would hold the viewer on a view with no tab.
  // Falling back on availability means every future view inherits the right behaviour for free (1.8.0).
  const view: View = available[wantView] ? wantView : "campaign";
  const calendar = view === "calendar";
  const intel = view === "intel";
  const report = view === "report";
  const site = view === "site";
  const rebranding = view === "rebranding";
  const aisearch = view === "aisearch";
  const communities = view === "communities";
  const sel = data.campaigns.find((c) => c.id === campaign);
  const hasRelease =
    !!sel &&
    (sel.type === "release" ||
      !!sel.releaseHeadline ||
      data.tasks.some((t) => t.campaign === campaign));
  const hasReport =
    data.reports.some((r) => r.campaign === campaign) ||
    data.placements.some((p) => p.campaign === campaign);
  const linksByView: Record<View, [string, string][]> = {
    documents: [["#d-records", "Records"]],
    ask: [["#q-chat", "Conversation"]],
    // The AI Search view carries its own left rail, so the header nav only points at the view.
    aisearch: [],
    communities: [
      ["#c-framing", "Read this first"],
      ["#c-channels", "Channels"],
      ["#c-posts", "Posts"],
      ["#c-checks", "Checks"],
    ],
    rebranding: [
      ...(txt.rebranding?.sections.map((s): [string, string] => [`#b-${s.id}`, s.title]) ?? []),
      ...(txt.rebranding?.kit ? ([["#b-kit", "Kit"]] as [string, string][]) : []),
      ...(txt.rebranding?.kit?.cards?.length
        ? ([["#b-cards", "Cards"]] as [string, string][])
        : []),
      ["#b-preview", "Preview"],
    ],
    // The nav must list what the view actually renders, so it is gated on the same two conditions the
    // Intelligence view is: a non-issuer has no security modules, and the catalogue appears only where
    // there is one.
    intel: [
      ...(isIssuer(cfg)
        ? ([
            ["#i-market", "Market"],
            ["#i-events", "Events"],
            ["#i-sec", "SEC filings"],
            ["#i-pr", "PR effect"],
            ["#i-peers", "Peers"],
            ["#i-social", "Social"],
            ["#i-supply", "Supply"],
          ] as [string, string][])
        : []),
      ...(data.catalogue.length ? ([["#i-catalogue", "Catalogue"]] as [string, string][]) : []),
      ...(data.samples.length ? ([["#i-samples", "Samples"]] as [string, string][]) : []),
      ...(data.partners.length ? ([["#i-partners", "Partners"]] as [string, string][]) : []),
      ["#i-company", "Company"],
      ["#i-strategy", "Strategy"],
    ],
    calendar: [
      ["#c-month", "Month"],
      ["#c-next", "Next two weeks"],
      ["#c-mix", "By kind"],
    ],
    site: [["#w-site", "The site"]],
    report: [
      ["#r-report", "Campaign report"],
      ["#r-presence", "Channel presence"],
    ],
    campaign: [
      ...(hasRelease ? ([["#release", "Release"]] as [string, string][]) : []),
      ["#schedule", dash.weeks.length ? `${dash.weeks.length} weeks` : "Schedule"],
      ["#content", "Content"],
      ["#social", "Social"],
      ["#investors", "Investors"],
      ["#backlinks", "PR"],
      ["#narrative", "Narrative"],
      ["#intake", "Send results"],
    ],
  };
  const links = linksByView[view];
  return (
    <DashCtx.Provider value={dash}>
      <ToastProvider>
        <div className="dash">
          <header className="top">
            <div className="in">
              {/* With markHref the tile is its own link, so it sits beside the brand anchor rather than
                  inside it: an anchor cannot nest, and the two go to different places. */}
              {cfg.markHref ? (
                <a
                  className="markl"
                  href={cfg.markHref}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`${cfg.company.name} website, opens in a new tab`}
                >
                  <Mark tiles={cfg.mark} display={cfg.markFont?.family} />
                </a>
              ) : null}
              <a
                className="brand notranslate"
                translate="no"
                href="#overview"
                aria-label={`${cfg.company.name} campaign dashboard, top`}
                onClick={() => setView("campaign", false)}
              >
                {cfg.markHref ? null : <Mark tiles={cfg.mark} display={cfg.markFont?.family} />}
                <b>{cfg.company.name}</b>
                <span className="tk">{listing(cfg).toUpperCase()}</span>
              </a>
              <div className="views" role="tablist" aria-label="View">
                <button
                  type="button"
                  role="tab"
                  aria-selected={view === "campaign"}
                  onClick={() => setView("campaign", true)}
                >
                  Campaign
                </button>
                {hasCalendar ? (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={calendar}
                    onClick={() => setView("calendar", true)}
                  >
                    Calendar
                  </button>
                ) : null}
                <button
                  type="button"
                  role="tab"
                  aria-selected={intel}
                  onClick={() => setView("intel", true)}
                >
                  Intelligence
                </button>
                {hasReporting ? (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={report}
                    onClick={() => setView("report", true)}
                  >
                    Reporting
                  </button>
                ) : null}
                {hasSite ? (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={site}
                    onClick={() => setView("site", true)}
                  >
                    Website
                  </button>
                ) : null}
                {hasCommunities ? (
                  <button
                    type="button"
                    className="tab"
                    role="tab"
                    aria-selected={communities}
                    onClick={() => setView("communities", true)}
                  >
                    Communities holding
                  </button>
                ) : null}
                {hasAiSearch ? (
                  <button
                    type="button"
                    className="tab"
                    role="tab"
                    aria-selected={aisearch}
                    onClick={() => setView("aisearch", true)}
                  >
                    Web Audit
                  </button>
                ) : null}
                {txt.rebranding ? (
                  <Button
                    type="button"
                    variant="dashboard-tab"
                    role="tab"
                    aria-label="Rebranding"
                    aria-selected={rebranding}
                    onClick={() => setView("rebranding", true)}
                  >
                    <span>Rebranding</span>
                  </Button>
                ) : null}
                <Button
                  type="button"
                  variant="dashboard-tab"
                  role="tab"
                  aria-label="Documents"
                  aria-selected={view === "documents"}
                  onClick={() => setView("documents", true)}
                >
                  <span>Documents</span>
                </Button>
                {available.ask ? (
                  <Button
                    type="button"
                    variant="dashboard-tab"
                    role="tab"
                    aria-label="Ask"
                    aria-selected={view === "ask"}
                    onClick={() => setView("ask", true)}
                  >
                    <span>Ask</span>
                  </Button>
                ) : null}
                {/* The analyst console is its own page, not a view of this dashboard, so it is a link
                    rather than a tab: clicking it leaves the dashboard rather than swapping the body.
                    It carries no aria-selected for the same reason — nothing here is ever "selected". */}
                <a className="views-link" href="/analyst">
                  Analyst
                </a>
              </div>
              <nav
                data-rebranding={rebranding || undefined}
                className="nav"
                aria-label={
                  intel
                    ? "Intelligence sections"
                    : report
                      ? "Reporting sections"
                      : site
                        ? "Website sections"
                        : "Sections"
                }
              >
                {links.map(([h, l]) => (
                  <a key={h} href={h}>
                    {l}
                  </a>
                ))}
              </nav>
              <div className="tools">
                <LanguagePicker {...(cfg.languages ? { languages: cfg.languages } : {})} />
                <LookToggle storageKey={K} />
              </div>
              <button
                type="button"
                className="menu-btn"
                aria-expanded={menu}
                aria-controls="mnav"
                title="Sections"
                onClick={() => setMenu(!menu)}
              >
                <svg
                  viewBox="0 0 16 16"
                  aria-hidden="true"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                >
                  {menu ? (
                    <path d="M3.5 3.5l9 9M12.5 3.5l-9 9" />
                  ) : (
                    <path d="M2 4h12M2 8h12M2 12h12" />
                  )}
                </svg>
                <span className="sr">Menu</span>
              </button>
            </div>
            {menu ? (
              <nav id="mnav" className="mnav" aria-label="Sections">
                {links.map(([h, l]) => (
                  <a key={h} href={h} onClick={() => setMenu(false)}>
                    {l}
                  </a>
                ))}
              </nav>
            ) : null}
          </header>
          {cloud === "error" || cloud === "empty" ? (
            <div className="wrap" style={{ paddingBottom: 0 }}>
              <div className="banner" role="status">
                {cloud === "error"
                  ? "Live data could not load from Lovable Cloud; showing the bundled snapshot."
                  : "Lovable Cloud has no rows yet (the seed has not been loaded); showing the bundled snapshot."}
              </div>
            </div>
          ) : null}
          {calendar ? (
            <CalendarView />
          ) : intel ? (
            <IntelView />
          ) : report ? (
            <ReportView />
          ) : site ? (
            <SiteView />
          ) : communities ? (
            <CommunitiesView />
          ) : aisearch ? (
            <AiSearchView />
          ) : rebranding ? (
            <RebrandingView />
          ) : view === "documents" ? (
            <DocumentsView rows={documents} source={cloud} />
          ) : view === "ask" ? (
            <AskView />
          ) : (
            <CampaignView />
          )}
        </div>
      </ToastProvider>
    </DashCtx.Provider>
  );
}

/**
 * Whether this dashboard's subject is a listed issuer. Default true, so every dashboard built before
 * 1.6.0 keeps every module it had. See `Config.company.issuer` for why this is declared and not counted
 * from the data.
 */
export const isIssuer = (cfg: Company["config"]) => cfg.company.issuer !== false;

/** "NYSE American: COPR", or just the name for a private company. */
export const listing = (cfg: Company["config"]) =>
  cfg.company.exchange ? `${cfg.company.exchange}: ${cfg.company.ticker}` : cfg.company.ticker;

export function Mark({
  tiles,
  display,
}: {
  tiles: readonly string[];
  display?: string | undefined;
}) {
  return (
    <span className="mark" aria-hidden="true">
      {tiles.map((t, i) => (
        // The display face is the brand's own wordmark and belongs to the solid tile alone; the rest stay
        // mono, so the mark keeps its shape whether or not a company sets one.
        <span key={i} style={i === 0 && display ? { fontFamily: display } : undefined}>
          {t}
        </span>
      ))}
    </span>
  );
}

/** Dark / White page colour: the labelled pill on wider screens, one icon button on phones. The choice is
    stored per viewer; with none, the system theme decides. */
function LookToggle({ storageKey }: { storageKey: string }) {
  const [shown, setShown] = useState<"dark" | "white">("dark");
  useEffect(() => {
    const sync = () =>
      // The built CSS may shorten #FFFFFF to #fff.
      setShown(
        ["#FFFFFF", "#FFF"].includes(
          getComputedStyle(document.documentElement).getPropertyValue("--bg").trim().toUpperCase(),
        )
          ? "white"
          : "dark",
      );
    sync();
    const mq = matchMedia("(prefers-color-scheme: light)");
    mq.addEventListener?.("change", sync);
    const mo = new MutationObserver(sync);
    mo.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-look", "data-theme"],
    });
    return () => {
      mq.removeEventListener?.("change", sync);
      mo.disconnect();
    };
  }, []);
  const next = shown === "dark" ? "white" : "dark";

  // The new colours spread as a circle from the control that was pressed (View Transitions API); without it,
  // or with reduced motion, the switch is instant.
  const go = (v: "dark" | "white", from: HTMLElement) => {
    if (v === shown) return;
    const apply = () => {
      document.documentElement.dataset["look"] = v;
      store.set(storageKey + "-look", v);
      setShown(v);
    };
    const doc = document as Document & {
      startViewTransition?: (cb: () => void) => { ready: Promise<void> };
    };
    if (!doc.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches)
      return apply();
    const b = from.getBoundingClientRect();
    const x = b.left + b.width / 2,
      y = b.top + b.height / 2;
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const t = doc.startViewTransition(() => flushSync(apply));
    t.ready
      .then(() =>
        document.documentElement.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
          {
            duration: 620,
            easing: "cubic-bezier(.22,.8,.24,1)",
            pseudoElement: "::view-transition-new(root)",
          },
        ),
      )
      .catch(() => {});
  };

  return (
    <>
      {/* Wider screens: COPR's labelled Dark / White pill. */}
      <div className="look" role="group" aria-label="Page colour">
        {(["dark", "white"] as const).map((v) => (
          <button
            key={v}
            type="button"
            data-v={v}
            aria-pressed={shown === v}
            onClick={(e) => go(v, e.currentTarget)}
          >
            <i />
            {v === "dark" ? "Dark" : "White"}
          </button>
        ))}
      </div>
      {/* Phones: one icon button, the sun on the dark page and the moon on the white one. */}
      <button
        type="button"
        className="theme"
        onClick={(e) => go(next, e.currentTarget)}
        aria-label={next === "dark" ? "Switch to the dark page" : "Switch to the white page"}
      >
        {shown === "dark" ? (
          <svg
            key="sun"
            viewBox="0 0 24 24"
            aria-hidden="true"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          >
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4" />
          </svg>
        ) : (
          <svg
            key="moon"
            viewBox="0 0 24 24"
            aria-hidden="true"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          >
            <path d="M20.5 14.4A8.5 8.5 0 0 1 9.6 3.5a8.5 8.5 0 1 0 10.9 10.9Z" />
          </svg>
        )}
      </button>
    </>
  );
}
