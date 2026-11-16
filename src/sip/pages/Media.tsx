// @ts-nocheck — imported SIP code, kept close to the source project.
// /media — daily-refreshed YouTube feed for MSTR / Saylor / BTC.
// Pulls from the youtube-feed edge function, which caches results for 24h.
import { useEffect, useMemo, useState } from "react";
import { useParams, useNavigate } from "@/sip/router-shim";
import { Play, RefreshCw, Clapperboard, Filter } from "lucide-react";
import Navbar from "@/sip/components/Navbar";
import { decodeHtmlEntities } from "@/sip/lib/htmlEntities";

type ThemeKey = "all" | "mstr";

const THEMES: { key: ThemeKey; label: string; keywords: string[] }[] = [
  { key: "all", label: "All Topics", keywords: [] },
  {
    key: "mstr",
    label: "MSTR",
    keywords: [
      "mstr", "microstrategy", "strategy inc", "strc", "strd", "strk", "strf",
      "mstr today", "treasury titan", "phong le", "nasdaq:mstr",
    ],
  },
];

const matchesTheme = (v: { title: string; description: string; channel: string }, theme: ThemeKey) => {
  if (theme === "all") return true;
  const kws = THEMES.find((t) => t.key === theme)?.keywords ?? [];
  if (kws.length === 0) return true;
  const hay = `${v.title}\n${v.description}\n${v.channel}`.toLowerCase();
  return kws.some((k) => hay.includes(k));
};



interface Video {
  videoId: string;
  title: string;
  description: string;
  channel: string;
  publishedAt: string;
  thumbnail: string;
  url: string;
}

type TabMeta = {
  key: string;
  label: string;
  title: string;
  description: string;
  titleClass?: string;
};

const TABS: TabMeta[] = [
  {
    key: "all",
    label: "All",
    title: "SIP Media",
    description:
      "A daily-curated video desk tracking MicroStrategy, Michael Saylor, and the Bitcoin treasury thesis — signal from the channels shaping the Saylor Index narrative.",
    titleClass: "text-foreground",
  },
  {
    key: "mstr_today",
    label: "MSTR Today",
    title: "MSTR Today & The Treasury Titans",
    description: "The latest 30 days of videos from MSTR Today and The Treasury Titans — refreshed daily.",
    titleClass: "text-[#39FF5A] drop-shadow-[0_0_18px_rgba(57,255,90,0.45)]",
  },
  {
    key: "strategy",
    label: "Strategy Inc.",
    title: "Strategy (NASDAQ:MSTR)",
    description: "The latest 30 videos from Strategy's official channel — refreshed daily.",
    titleClass: "text-[#F7931A] drop-shadow-[0_0_18px_rgba(247,147,26,0.4)]",
  },
  {
    key: "crypto_banter",
    label: "Crypto Banter",
    title: "Crypto Banter",
    description: "The latest 30 days of videos from Crypto Banter — refreshed daily.",
    titleClass: "text-[#E11D2E] drop-shadow-[0_0_18px_rgba(225,29,46,0.45)]",
  },
  {
    key: "adam_livingston",
    label: "Adam Livingston",
    title: "Adam Livingston",
    description: "The latest 30 days of videos from Adam Livingston — refreshed daily.",
    titleClass: "text-[#3B82F6] drop-shadow-[0_0_18px_rgba(59,130,246,0.45)]",
  },
  {
    key: "bitcoin_magazine",
    label: "Bitcoin Magazine",
    title: "Bitcoin Magazine",
    description: "The latest 30 days of videos from Bitcoin Magazine — refreshed daily.",
    titleClass: "text-[#F7931A] drop-shadow-[0_0_18px_rgba(247,147,26,0.45)]",
  },
  {
    key: "milk_road_daily",
    label: "Milk Road Daily",
    title: "Milk Road Daily",
    description: "The latest 30 days of videos from Milk Road Daily — refreshed daily.",
    titleClass: "text-[#FDE68A] drop-shadow-[0_0_18px_rgba(253,230,138,0.45)]",
  },
  {
    key: "coin_bureau",
    label: "Coin Bureau",
    title: "Coin Bureau",
    description: "The latest 30 days of videos from Coin Bureau — refreshed daily.",
    titleClass: "text-[#F5B301] drop-shadow-[0_0_18px_rgba(245,179,1,0.45)]",
  },
  {
    key: "into_cryptoverse",
    label: "Into The Cryptoverse",
    title: "Into The Cryptoverse",
    description: "The latest 30 days of videos from Into The Cryptoverse with Benjamin Cowen — refreshed daily.",
    titleClass: "text-[#22D3EE] drop-shadow-[0_0_18px_rgba(34,211,238,0.45)]",
  },
  {
    key: "bankless",
    label: "Bankless",
    title: "Bankless",
    description: "The latest 30 days of videos from Bankless — refreshed daily.",
    titleClass: "text-[#F472B6] drop-shadow-[0_0_18px_rgba(244,114,182,0.45)]",
  },
  {
    key: "invest_answers",
    label: "InvestAnswers",
    title: "InvestAnswers",
    description: "The latest 30 days of videos from InvestAnswers — refreshed daily.",
    titleClass: "text-[#A78BFA] drop-shadow-[0_0_18px_rgba(167,139,250,0.45)]",
  },
  {
    key: "digital_asset_news",
    label: "Digital Asset News",
    title: "Digital Asset News",
    description: "The latest 30 days of videos from Digital Asset News — refreshed daily.",
    titleClass: "text-[#34D399] drop-shadow-[0_0_18px_rgba(52,211,153,0.45)]",
  },
  {
    key: "unchained",
    label: "Unchained",
    title: "Unchained",
    description: "The latest 30 days of videos from Unchained with Laura Shin — refreshed daily.",
    titleClass: "text-[#FB923C] drop-shadow-[0_0_18px_rgba(251,146,60,0.45)]",
  },
  {
    key: "simply_bitcoin",
    label: "Simply Bitcoin",
    title: "Simply Bitcoin",
    description: "The latest 30 days of videos from Simply Bitcoin — refreshed daily.",
    titleClass: "text-[#F7931A] drop-shadow-[0_0_18px_rgba(247,147,26,0.45)]",
  },
];


const formatDate = (iso: string) => {
  if (!iso) return "";
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
};

// In-memory cache per topic so switching tabs is instant after the first fetch.
const VIDEO_CACHE = new Map<string, { videos: Video[]; fetchedAt: string | null }>();

const Media = () => {
  const { channel: channelParam } = useParams<{ channel?: string }>();
  const navigate = useNavigate();
  const slugToKey = (s?: string) => {
    if (!s) return "adam_livingston";
    const norm = s.toLowerCase().replace(/-/g, "_");
    return TABS.some((t) => t.key === norm) ? norm : "adam_livingston";
  };
  const keyToSlug = (k: string) => k.replace(/_/g, "-");
  const initialTab = slugToKey(channelParam);
  const [videos, setVideos] = useState<Video[]>(() => VIDEO_CACHE.get(initialTab)?.videos ?? []);
  const [loading, setLoading] = useState(() => !VIDEO_CACHE.has(initialTab));
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState(initialTab);
  const [theme, setTheme] = useState<ThemeKey>("all");
  const [active, setActive] = useState<Video | null>(null);
  const [fetchedAt, setFetchedAt] = useState<string | null>(() => VIDEO_CACHE.get(initialTab)?.fetchedAt ?? null);

  // Sync tab from URL param changes (back/forward nav).
  useEffect(() => {
    const next = slugToKey(channelParam);
    setTab((cur) => (cur === next ? cur : next));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channelParam]);


  const load = async (topic: string, opts: { force?: boolean } = {}) => {
    const cached = VIDEO_CACHE.get(topic);
    if (cached && cached.videos.length > 0 && !opts.force) {
      setVideos(cached.videos);
      setFetchedAt(cached.fetchedAt);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const bust = opts.force ? `&_=${Date.now()}` : "";
      const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/youtube-feed?topic=${encodeURIComponent(topic)}${bust}`;
      const res = await fetch(url, {
        headers: {
          apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
          Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
        },
      });
      const payload = (await res.json()) as { videos?: Video[]; fetchedAt?: string; error?: string };
      if (!res.ok || payload?.error) throw new Error(payload?.error || `HTTP ${res.status}`);
      const sorted = (payload.videos ?? []).slice().sort(
        (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
      );
      setVideos(sorted);
      setFetchedAt(payload.fetchedAt ?? null);
      if (sorted.length > 0) {
        VIDEO_CACHE.set(topic, { videos: sorted, fetchedAt: payload.fetchedAt ?? null });
      } else {
        VIDEO_CACHE.delete(topic);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load videos");
      setVideos([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(tab);
  }, [tab]);


  const updatedLabel = useMemo(() => {
    if (!fetchedAt) return null;
    return new Date(fetchedAt).toLocaleString();
  }, [fetchedAt]);

  return (
    <>
    <Navbar />
    <main className="min-h-[calc(100vh-4rem)] bg-background text-foreground">
      <div className="max-w-7xl mx-auto px-6 py-10">
        <header className="relative mb-8 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pb-10">
          <div className="min-w-0 flex-1">
            <div className="inline-flex items-center gap-2 mb-3 text-xs uppercase tracking-[0.3em] text-muted-foreground">
              <Clapperboard className="w-4 h-4 text-primary" />
              SIP Media
            </div>
            {(() => {
              const meta = TABS.find((t) => t.key === tab) ?? TABS[0];
              // Subtext stays consistent whenever a theme filter is active — the
              // page becomes a theme lens across the channel, not a channel bio.
              const themeMeta = THEMES.find((t) => t.key === theme) ?? THEMES[0];
              const consistentSubtext =
                "A daily-curated video desk tracking MicroStrategy, Michael Saylor, and the Bitcoin treasury thesis — signal from the channels shaping the Saylor Index narrative.";
              const description =
                theme === "all" ? meta.description : `${consistentSubtext} Filtered to ${themeMeta.label}.`;
              return (
                <>
                  <h1
                    className={`text-2xl sm:text-3xl md:text-4xl font-black tracking-tight whitespace-normal break-words ${meta.titleClass ?? "text-foreground"}`}
                  >
                    {meta.title}
                  </h1>
                  <p className="mt-3 text-sm sm:text-base text-muted-foreground">
                    {description}
                  </p>
                </>
              );
            })()}
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => load(tab, { force: true })}
              className="inline-flex items-center gap-2 rounded-lg border border-border bg-muted/50 hover:bg-muted px-3 py-2 text-sm transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </button>
          </div>
          {updatedLabel && (
            <p className="absolute bottom-0 right-0 text-xs text-muted-foreground">
              Updated {updatedLabel}
            </p>
          )}
        </header>

        {/* Unified filter row — themes + channels as chips */}
        <div className="flex flex-wrap items-center gap-2 mb-8 border-b border-border pb-6">
          <span className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.2em] text-muted-foreground mr-1">
            <Filter className="w-3.5 h-3.5" />
            Filter
          </span>
          {TABS.map((t) => {
            const isActive = tab === t.key;
            const palette: Record<string, { bg: string; color: string }> = {
              all: { bg: "#FFFFFF", color: "#000" },
              strategy: { bg: "#F35925", color: "#fff" },
              mstr_today: { bg: "#39FF5A", color: "#000" },
              crypto_banter: { bg: "#E11D2E", color: "#fff" },
              adam_livingston: { bg: "#3B82F6", color: "#fff" },
              bitcoin_magazine: { bg: "#F7931A", color: "#fff" },
              milk_road_daily: { bg: "#FDE68A", color: "#000" },
              coin_bureau: { bg: "#14B8A6", color: "#fff" },
              into_cryptoverse: { bg: "#6366F1", color: "#fff" },
              bankless: { bg: "#EC4899", color: "#fff" },
              invest_answers: { bg: "#22C55E", color: "#000" },
              digital_asset_news: { bg: "#EAB308", color: "#000" },
              unchained: { bg: "#8B5CF6", color: "#fff" },
              simply_bitcoin: { bg: "#F7931A", color: "#fff" },
            };
            const p = palette[t.key] ?? { bg: "#39FF5A", color: "#000" };
            return (
              <button
                key={t.key}
                onClick={() => navigate(t.key === "all" ? "/media" : `/media/${keyToSlug(t.key)}`)}
                style={{ backgroundColor: p.bg, color: p.color, opacity: isActive ? 1 : 0.6 }}
                className="px-3 py-1.5 rounded-full text-xs font-bold transition-opacity hover:opacity-100"
              >
                {t.label}
              </button>
            );
          })}
        </div>


        {error && (
          <div className="rounded-lg border border-destructive/40 bg-destructive/10 text-destructive px-4 py-3 text-sm mb-6">
            {error}
          </div>
        )}

        {loading && videos.length === 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6" aria-hidden="true">
            {Array.from({ length: 9 }).map((_, i) => (
              <div key={i} className="rounded-xl overflow-hidden border border-border bg-card">
                <div className="aspect-video w-full bg-muted animate-pulse" />
                <div className="p-4 space-y-2">
                  <div className="h-4 bg-muted rounded animate-pulse w-5/6" />
                  <div className="h-4 bg-muted rounded animate-pulse w-3/5" />
                  <div className="flex justify-between pt-2">
                    <div className="h-3 bg-muted rounded animate-pulse w-20" />
                    <div className="h-3 bg-muted rounded animate-pulse w-16" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {videos.filter((v) => matchesTheme(v, theme)).map((v) => (
              <button
                key={v.videoId}
                onClick={() => setActive(v)}
                className="group text-left rounded-xl overflow-hidden border border-border bg-card hover:border-primary/50 transition-colors"
              >
                <div className="relative aspect-video bg-muted overflow-hidden">
                  {v.thumbnail ? (
                    <img
                      src={v.thumbnail}
                      alt={decodeHtmlEntities(v.title)}
                      loading="lazy"
                      decoding="async"
                      width={480}
                      height={270}

                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  ) : (
                    <div className="w-full h-full grid place-items-center">
                      <Clapperboard className="w-10 h-10 text-muted-foreground" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors grid place-items-center">
                    <div className="opacity-0 group-hover:opacity-100 transition-opacity rounded-full bg-primary/90 p-3">
                      <Play className="w-6 h-6 text-primary-foreground fill-current" />
                    </div>
                  </div>
                </div>
                <div className="p-4">
                  <h3 className="font-semibold text-sm leading-snug line-clamp-2 group-hover:text-primary transition-colors">
                    {decodeHtmlEntities(v.title)}
                  </h3>
                  <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                    <span className="truncate max-w-[60%]">{decodeHtmlEntities(v.channel) === "Strategy" ? "Strategy Inc." : decodeHtmlEntities(v.channel)}</span>
                    <span>{formatDate(v.publishedAt)}</span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}

        {!loading && !error && videos.filter((v) => matchesTheme(v, theme)).length === 0 && (
          <div className="text-center py-16 text-muted-foreground">
            {videos.length === 0
              ? "No videos found."
              : `No videos match the ${THEMES.find((t) => t.key === theme)?.label ?? "selected"} filter in this channel.`}
          </div>
        )}
      </div>

      {/* Lightbox player */}
      {active && (
        <div
          className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm grid place-items-center p-4"
          onClick={() => setActive(null)}
        >
          <div
            className="relative w-full max-w-4xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="aspect-video w-full rounded-xl overflow-hidden bg-black shadow-2xl">
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${active.videoId}?autoplay=1&rel=0&modestbranding=1&playsinline=1&vq=hd720&hd=1`}
                title={decodeHtmlEntities(active.title)}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="w-full h-full"
              />
            </div>
            <div className="mt-4 text-white">
              <h2 className="font-semibold">{decodeHtmlEntities(active.title)}</h2>
              <p className="text-sm text-white/60 mt-1">
                {decodeHtmlEntities(active.channel)} · {formatDate(active.publishedAt)}
              </p>
            </div>
            <button
              onClick={() => setActive(null)}
              className="absolute -top-3 -right-3 w-9 h-9 rounded-full bg-white text-black grid place-items-center shadow-lg hover:scale-105 transition-transform"
              aria-label="Close"
            >
              ✕
            </button>
          </div>
        </div>
      )}
    </main>
    </>
  );
};

export default Media;
