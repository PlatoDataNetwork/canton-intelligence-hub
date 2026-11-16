// @ts-nocheck — imported SIP code, kept close to the source project.
// Shared branded fallback images for SIP Signal Feed (/community) and SIP
// Intelligence (/intelligence). Both feeds render the SAME news rows from
// `intelligence_feed`, so they MUST share the same publisher logic — when
// you change one, change the other by editing this file.
import coinbaseLogo__a from "@/sip/assets/feed-fallback-coinbase.png.asset.json"; const coinbaseLogo = coinbaseLogo__a.url;
import googleLogo__a from "@/sip/assets/feed-fallback-google.png.asset.json"; const googleLogo = googleLogo__a.url;
import msnLogo__a from "@/sip/assets/feed-fallback-msn.png.asset.json"; const msnLogo = msnLogo__a.url;
import genericFallback__a from "@/sip/assets/feed-fallback.png.asset.json"; const genericFallback = genericFallback__a.url;

export { coinbaseLogo, googleLogo, msnLogo, genericFallback };

// Returns a branded marketing image for known publishers (Coinbase, MSN,
// Google) — used as the avatar AND as the card body image when the article
// didn't include its own thumbnail.
export const brandedFallback = (
  url: string,
  author?: string,
  handle?: string,
): string | null => {
  const text = `${url} ${author ?? ""} ${handle ?? ""}`.toLowerCase();
  let host = "";
  try {
    host = new URL(url).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    /* ignore */
  }
  if (host.includes("coinbase.com") || /coinbase/.test(text)) return coinbaseLogo;
  if (host.includes("msn.com") || /\bmsn\b/.test(text)) return msnLogo;
  if (
    host.endsWith("google.com") ||
    host.includes("news.google") ||
    host.includes("blog.google") ||
    /\bgoogle\b/.test(text)
  )
    return googleLogo;
  return null;
};

// Branded marketing fallbacks that look best rendered full-bleed
// (object-cover) instead of contained with padding.
export const isFullBleedFallback = (src: string | null): boolean =>
  src === coinbaseLogo || src === msnLogo;

// Favicon-style logo URL via Google's s2 service. Used for the small avatar
// when no branded fallback exists.
export const publisherFavicon = (url: string): string | null => {
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    return `https://www.google.com/s2/favicons?domain=${host}&sz=128`;
  } catch {
    return null;
  }
};

// Map a publication's URL/host to its X (Twitter) profile URL. Falls back
// to an X search for the host so the link is never broken.
const X_HANDLE_BY_HOST: Record<string, string> = {
  "coindesk.com": "CoinDesk",
  "cointelegraph.com": "Cointelegraph",
  "theblock.co": "TheBlock",
  "decrypt.co": "decryptmedia",
  "bloomberg.com": "business",
  "reuters.com": "Reuters",
  "msn.com": "MSN",
  "google.com": "Google",
  "news.google.com": "GoogleNews",
  "coinbase.com": "coinbase",
  "forbes.com": "Forbes",
  "cnbc.com": "CNBC",
  "wsj.com": "WSJ",
  "ft.com": "FT",
  "nytimes.com": "nytimes",
  "yahoo.com": "Yahoo",
  "finance.yahoo.com": "YahooFinance",
  "marketwatch.com": "MarketWatch",
  "businessinsider.com": "businessinsider",
  "fortune.com": "FortuneMagazine",
  "axios.com": "axios",
  "techcrunch.com": "TechCrunch",
  "theverge.com": "verge",
  "wired.com": "WIRED",
  "bitcoinmagazine.com": "BitcoinMagazine",
  "cnn.com": "CNN",
  "bbc.com": "BBC",
  "bbc.co.uk": "BBC",
  "nbcnews.com": "NBCNews",
  "abcnews.go.com": "ABC",
  "cbsnews.com": "CBSNews",
  "foxnews.com": "FoxNews",
  "foxbusiness.com": "FoxBusiness",
  "ap.org": "AP",
  "apnews.com": "AP",
  "thestreet.com": "TheStreet",
  "seekingalpha.com": "SeekingAlpha",
  "benzinga.com": "Benzinga",
  "investing.com": "Investingcom",
  "kitco.com": "KitcoNewsNOW",
  "u.today": "Utoday_en",
  "cryptoslate.com": "CryptoSlate",
  "cryptobriefing.com": "CryptoBriefing",
  "newsbtc.com": "newsbtc",
  "ambcrypto.com": "AMBCrypto",
  "beincrypto.com": "beincrypto",
  "watcher.guru": "WatcherGuru",
  "strategy.com": "Strategy",
  "microstrategy.com": "MicroStrategy",
  "finbold.com": "finbold",
  "mexc.com": "MEXC_Global",
  "mexc.co": "MEXC_Global",
  "coinmarketcap.com": "CoinMarketCap",
  "coingecko.com": "coingecko",
  "binance.com": "binance",
  "bitget.com": "Bitget",
  "bybit.com": "Bybit_Official",
  "kraken.com": "krakenfx",
  "kucoin.com": "kucoincom",
  "okx.com": "okx",
  "crypto.com": "cryptocom",
  "coinpedia.org": "TheCoinpedia",
  "fool.com": "themotleyfool",
  "fxstreet.com": "FXStreetNews",
  "fxempire.com": "FXEmpire",
  "coingape.com": "CoinGape",
  "marketbeat.com": "MarketBeat",
  "robinhood.com": "RobinhoodApp",
  "cryptopotato.com": "Crypto_Potato",
  "cryptopolitan.com": "cryptopolitan",
  "cryptonews.com": "cryptonews",
  "crypto.news": "crypto_news_com",
  "news.bitcoin.com": "BitcoinNewsCom",
  "bitcoin.com": "Bitcoincom",
  "bitcoinist.com": "bitcoinist",
  "blockonomi.com": "blockonomi",
  "dailycoin.com": "DailyCoinCrypto",
  "99bitcoins.com": "99BitcoinsHQ",
  "tronweekly.com": "TronWeekly",
  "captainaltcoin.com": "captainaltcoin",
  "changelly.com": "Changelly_Team",
  "paybis.com": "paybis",
  "phemex.com": "Phemex_official",
  "stocktwits.com": "Stocktwits",
  "tipranks.com": "TipRanks",
  "ccn.com": "ccn",
  "youtube.com": "YouTube",
  "reddit.com": "Reddit",
  "aol.com": "AOL",
  "gizmodo.com": "Gizmodo",
  "prnewswire.com": "PRNewswire",
  "businesswire.com": "businesswire",
  "streetinsider.com": "streetinsider",
  "247wallst.com": "247wallst",
  "techbullion.com": "techbullion",
  "cryptotimes.io": "TheCryptoTimes",
  "coinedition.com": "CoinEdition",
  "coingabbar.com": "CoinGabbar",
  "blockchain.news": "BlockchainNews",
  "en.wikipedia.org": "Wikipedia",
  "wikipedia.org": "Wikipedia",
  "theglobeandmail.com": "globeandmail",
  "thecoinrepublic.com": "thecoinrepublic",
  "newsnow.co.uk": "NewsNow",
  "manilatimes.net": "TheManilaTimes",
  "markets.businessinsider.com": "businessinsider",
  "ainvest.com": "AInvestOfficial",
};

export const publisherXUrl = (url: string): string => {
  try {
    const host = new URL(url).hostname.replace(/^www\./, "").toLowerCase();
    const handle = X_HANDLE_BY_HOST[host];
    if (handle) return `https://x.com/${handle}`;
    // Fallback: search X by the publisher's brand name (host minus
    // leading subdomains and the TLD), e.g. "themarketperiodical.com" →
    // "themarketperiodical", "news.ainvest.com" → "ainvest".
    const parts = host.split(".").filter(Boolean);
    const brand = parts.length >= 2 ? parts[parts.length - 2] : host;
    return `https://x.com/search?q=${encodeURIComponent(brand)}&src=typed_query&f=user`;
  } catch {
    return `https://x.com/search?q=${encodeURIComponent(url)}&f=user`;
  }
};
