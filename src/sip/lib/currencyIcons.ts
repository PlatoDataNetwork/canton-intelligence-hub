// @ts-nocheck — imported CIP code, kept close to the source project.
// Icon helpers for fiat & crypto.
// Crypto: CoinGecko's CDN of cryptocurrency-icons (covers all majors + thousands of tokens).
// Fiat: country flag CDN keyed by the standard currency-code → ISO country mapping.

const CRYPTO_ICON_BASE =
  "https://raw.githubusercontent.com/spothq/cryptocurrency-icons/master/128/color";

export const cryptoIconUrl = (ticker?: string) => {
  if (!ticker) return "";
  return `${CRYPTO_ICON_BASE}/${ticker.toLowerCase()}.png`;
};

// Currency code → ISO 3166-1 alpha-2 country code for flag display.
const FIAT_TO_COUNTRY: Record<string, string> = {
  USD: "us", EUR: "eu", GBP: "gb", JPY: "jp", CNY: "cn", AUD: "au",
  CAD: "ca", CHF: "ch", HKD: "hk", NZD: "nz", SEK: "se", KRW: "kr",
  SGD: "sg", NOK: "no", MXN: "mx", INR: "in", RUB: "ru", ZAR: "za",
  TRY: "tr", BRL: "br", TWD: "tw", DKK: "dk", PLN: "pl", THB: "th",
  IDR: "id", HUF: "hu", CZK: "cz", ILS: "il", CLP: "cl", PHP: "ph",
  AED: "ae", COP: "co", SAR: "sa", MYR: "my", RON: "ro", ARS: "ar",
  BGN: "bg", HRK: "hr", ISK: "is", UAH: "ua", VND: "vn", EGP: "eg",
  PKR: "pk", NGN: "ng", KES: "ke", BDT: "bd", LKR: "lk", PEN: "pe",
  QAR: "qa", KWD: "kw", BHD: "bh", OMR: "om", JOD: "jo", DZD: "dz",
  MAD: "ma", TND: "tn", UYU: "uy", VES: "ve", DOP: "do", GTQ: "gt",
  CRC: "cr", BOB: "bo", PYG: "py", HNL: "hn", NIO: "ni", JMD: "jm",
  TTD: "tt", BSD: "bs", BBD: "bb", BMD: "bm", KYD: "ky", XCD: "ag",
};

export const fiatFlagUrl = (ticker?: string) => {
  if (!ticker) return "";
  const cc = FIAT_TO_COUNTRY[ticker.toUpperCase()];
  if (!cc) return "";
  // Twemoji-style flat circle flag CDN (always 200×200).
  return `https://hatscripts.github.io/circle-flags/flags/${cc}.svg`;
};

// Country code (ISO 3166-1 alpha-2) → circle flag URL.
export const countryFlagUrl = (code?: string) => {
  if (!code || code.length !== 2) return "";
  return `https://hatscripts.github.io/circle-flags/flags/${code.toLowerCase()}.svg`;
};
