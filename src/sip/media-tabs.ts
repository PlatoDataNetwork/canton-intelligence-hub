// Channel tabs of the CIPX Media page; the server uses the same keys to tell a real channel address from a made-up one.
export type TabMeta = {
  key: string;
  label: string;
  title: string;
  description: string;
  titleClass?: string;
};

export const TABS: TabMeta[] = [
  {
    key: "all",
    label: "All",
    title: "CIP Media",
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
    titleClass: "text-[#e6ff6a] drop-shadow-[0_0_18px_rgba(52,211,153,0.45)]",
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

/** The tab a channel address opens, or null when the page would fall back to its default channel. */
export function channelKey(slug: string): string | null {
  const norm = slug.toLowerCase().replace(/-/g, "_");
  return TABS.some((t) => t.key === norm) ? norm : null;
}

/** The clean spelling of a channel in its address: lower case, hyphens. */
export const channelSlug = (key: string) => key.replace(/_/g, "-");

/** Page title, description and the one canonical address of a channel page, or null for a made-up channel. */
export function channelHead(slug: string, site: string): { title: string; description: string; canonical: string } | null {
  const tab = TABS.find((t) => t.key === channelKey(slug));
  if (!tab) return null;
  return {
    title: tab.key === "all" ? "CIP Media — All channels" : `${tab.title} — CIP Media`,
    description: tab.description,
    canonical: `${site}/cip-media/${channelSlug(tab.key)}`,
  };
}
