import type { Post } from "./types";

export const num = (v: unknown): number | null =>
  typeof v === "number" && isFinite(v)
    ? v
    : v != null && v !== "" && isFinite(+(v as number))
      ? +(v as number)
      : null;

export const fmt = (n: number | null | undefined): string =>
  n == null
    ? "—"
    : n >= 1e6
      ? (n / 1e6).toFixed(n >= 1e7 ? 1 : 2).replace(/\.?0+$/, "") + "M"
      : n >= 1e4
        ? (n / 1e3).toFixed(n >= 1e5 ? 0 : 1).replace(/\.0$/, "") + "K"
        : n.toLocaleString("en-US");

export const pct = (n: number | null | undefined) =>
  n == null ? "—" : (n * 100).toFixed(n < 0.1 ? 2 : 1) + "%";

export const iso = (d: Date) =>
  d.getFullYear() +
  "-" +
  String(d.getMonth() + 1).padStart(2, "0") +
  "-" +
  String(d.getDate()).padStart(2, "0");

export const parse = (s: string) => {
  const [y = 1970, m = 1, d = 1] = String(s).slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d);
};

export const MON = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export const short = (s?: string | null) => {
  if (!s) return "—";
  const d = parse(s);
  return MON[d.getMonth()] + " " + d.getDate();
};

/** "October 12, 2026". */
export const long = (s: string) =>
  parse(s).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });

export const span = (a: string, b: string) => {
  const x = parse(a),
    y = parse(b);
  return x.getMonth() === y.getMonth()
    ? `${MON[x.getMonth()]} ${x.getDate()}–${y.getDate()}`
    : `${short(a)} – ${short(b)}`;
};

export const safeUrl = (u: unknown) => (/^https:\/\//i.test(String(u || "")) ? String(u) : null);

/** A query parameter that carries a credential. */
const SECRET =
  /[?&#](token|access_token|api_key|apikey|key|sig|signature|auth|session|secret|password)=/i;

/**
 * A link or file safe to put on a public page: an https URL, or a path in the dashboard's own public/
 * ("/reports/q3/report.pdf", served under the site's base URL). Never a URL that needs a token (a live
 * report link with ?token= was rendered on SNES's public page), and never Lovable's /__l5e/ asset store,
 * which Vercel does not serve.
 */
export const publicHref = (u: unknown): string | null => {
  const s = String(u || "");
  if (!s || SECRET.test(s)) return null;
  if (/^\/(?!\/)/.test(s)) return s.startsWith("/__l5e/") ? null : asset(s);
  return safeUrl(s);
};

export const eng = (p: Post) => {
  const parts = [p.likes, p.reposts, p.replies, p.clicks]
    .map(num)
    .filter((x): x is number => x != null);
  return parts.length ? parts.reduce((a, b) => a + b, 0) : num(p.engagements);
};

export const sum = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) : null);

export const cap = (s?: string | null) =>
  s ? s[0]!.toUpperCase() + s.slice(1).replace(/-/g, " ") : "—";

/** Signed percent: +1.2%, −3.4%. */
export const sp = (v: number | null | undefined, d = 1) =>
  v == null || !isFinite(v)
    ? "—"
    : (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v * 100).toFixed(d) + "%";

/** Dollars, abbreviated. A negative amount (a net loss, a deficit) keeps the same abbreviation behind a
    true minus sign: −$7.0M, not $-6997000.00, which every branch used to fall through to. */
export const usd = (n: number | null | undefined): string => {
  if (n == null || !Number.isFinite(n)) return "—";
  if (n < 0) return "−" + usd(-n);
  return n >= 1e9
    ? "$" + (n / 1e9).toFixed(2) + "B"
    : n >= 1e6
      ? "$" + (n / 1e6).toFixed(1) + "M"
      : n >= 1e3
        ? "$" + (n / 1e3).toFixed(0) + "K"
        : "$" + n.toFixed(2);
};

export const tone = (v: number | null | undefined) =>
  v == null ? "na" : v > 0.0005 ? "pos" : v < -0.0005 ? "neg" : "";

/**
 * Gridline step from the 1 / 2 / 5 x 10^n ladder, chosen to keep an axis near `target` lines whatever
 * the range. A fixed ladder cannot do this: a two-year series that spans a reverse split runs from about
 * $1 to about $30, and a fixed $0.50 step then draws sixty labels three pixels apart (MVIS, Oct 2026).
 * `target` is 8 because that is what COPR, the design authority, already shows at its own range.
 */
export const niceStep = (range: number, target = 8) => {
  const raw = Math.abs(range) / Math.max(1, target);
  if (!Number.isFinite(raw) || raw <= 0) return 0.1;
  const mag = 10 ** Math.floor(Math.log10(raw));
  for (const m of [1, 2, 5]) if (raw <= m * mag) return m * mag;
  return 10 * mag;
};

/**
 * Gridline values for a price axis: even `niceStep` intervals on a linear scale, and 1 / 2 / 5 per decade
 * on a log one. An even price step is wrong on a log axis — it bunches the high lines together and leaves
 * the low decade bare. MVIS on Log drew $5 to $25 across the top third and nothing at all in the $1-$2
 * band the stock has actually traded in since its reverse split.
 */
export const gridValues = (lo: number, hi: number, log = false): number[] => {
  const out: number[] = [];
  if (!log) {
    const step = niceStep(hi - lo);
    // Count in whole steps: adding `step` to a running total drifts over forty-odd gridlines.
    for (let k = Math.ceil(lo / step); k * step <= hi; k++) out.push(k * step);
    return out;
  }
  const top = Math.max(hi, 1e-4);
  const bottom = Math.max(lo, 1e-4);
  if (!(top > bottom)) return [bottom];
  // Inside a single decade a log axis reads almost like a linear one, and 1 / 2 / 5 would give one or
  // two lines: COPR spans $2.09 to $5.47, which contains only the 5. Use the even step there.
  if (top / bottom < 10) return gridValues(bottom, top, false);
  // Just past one decade, 1 / 2 / 5 leaves three lines where the even step gave about eight (SNES at
  // 11.4x). So add 3 and 7 whenever that still fits niceStep's eight-line target, which keeps the count
  // close across the 10x switch; wider ranges keep 1 / 2 / 5. Eight picks the set, it is not a ceiling:
  // 1 / 2 / 5 over three decades gives nine or ten lines, which stay readable because they are
  // decade-spaced, so there is no further fallback.
  const at = (ms: number[]) => {
    const vs: number[] = [];
    for (let e = Math.floor(Math.log10(bottom)); e <= Math.ceil(Math.log10(top)); e++)
      for (const m of ms) {
        const v = Number((m * 10 ** e).toPrecision(12));
        if (v >= bottom && v <= top) vs.push(v);
      }
    return vs;
  };
  const dense = at([1, 2, 3, 5, 7]);
  out.push(...(dense.length <= 8 ? dense : at([1, 2, 5])));
  return out.length >= 3 ? out : gridValues(bottom, top, false);
};

/**
 * Which channel a metric belongs to. A handle alone is not enough: most companies use one handle on every
 * platform, and matching on it put Instagram's 256K followers on Martı's TikTok card, dated and plausible,
 * where no TikTok count is public at all. So a metric with a `platform` must match the channel's platform
 * as well as its account (or the channel id); one without a platform is attributed only when no other
 * channel shares that account. Never borrow a number from another service.
 */
export function metricFitsChannel(
  m: { account?: string | undefined; platform?: string | undefined },
  c: { id: string; account: string; platform?: string | undefined },
  channels: readonly { account: string }[],
) {
  const norm = (s?: string) => (s || "").trim().toLowerCase();
  if (m.account !== c.account && m.account !== c.id) return false;
  if (m.platform) return norm(m.platform) === norm(c.platform);
  return m.account === c.id || channels.filter((x) => x.account === c.account).length === 1;
}

/** Label for a series of account metrics: the account, plus its platform when the metric names one. */
export const accountLabel = (m: { account?: string | undefined; platform?: string | undefined }) =>
  m.platform ? `${m.account} · ${m.platform}` : m.account || "";

/** Metric names a view reads. Anything else in `metrics` would be stored and shown nowhere (Martı), so
    the Audience block lists it under "Other recorded metrics". */
export const shownMetrics = (funnel: readonly (readonly [string, string, string])[]) =>
  new Set([
    "followers",
    "site_sessions",
    "alert_signups",
    "link_clicks",
    ...funnel.map((f) => f[2]),
  ]);

export const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);

export function host(b: { domain?: string | undefined; url?: string | null | undefined }) {
  if (b.domain) return String(b.domain).replace(/^www\./, "");
  const u = safeUrl(b.url);
  if (!u) return "";
  try {
    return new URL(u).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

export const store = {
  get(k: string) {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set(k: string, v: string) {
    try {
      localStorage.setItem(k, v);
    } catch {
      /* storage unavailable */
    }
  },
};

/** Corwin–Schultz bid-ask spread estimate from daily highs and lows ([date, o, h, l, c, v] bars).
    null when the bars carry no range: a close-only series (high = low = close) would estimate 0.00%, which
    reads as a measured, tiny spread. A pair of bars is used only when at least one has high above low. */
export function spread(
  rows: readonly (readonly [string, number, number, number, number, number])[],
) {
  const k = 3 - 2 * Math.SQRT2,
    out: number[] = [];
  for (let i = 1; i < rows.length; i++) {
    const a = rows[i - 1]!,
      b = rows[i]!;
    if (!(a[3] > 0 && b[3] > 0)) continue;
    if (!(a[2] > a[3] || b[2] > b[3])) continue;
    const beta = Math.log(a[2] / a[3]) ** 2 + Math.log(b[2] / b[3]) ** 2,
      gamma = Math.log(Math.max(a[2], b[2]) / Math.min(a[3], b[3])) ** 2;
    const alpha = (Math.sqrt(2 * beta) - Math.sqrt(beta)) / k - Math.sqrt(gamma / k);
    out.push(Math.max(0, (2 * (Math.exp(alpha) - 1)) / (1 + Math.exp(alpha))));
  }
  return out.length ? out.reduce((x, y) => x + y, 0) / out.length : null;
}

/** A public/ path ("/products/x.svg") under the site's base URL, so it also works from a sub-path
    (GitHub Pages serves the preview at /<repo>/). Other URLs pass through. */
export const asset = (p: string) =>
  p.startsWith("/") && !p.startsWith("//") ? import.meta.env.BASE_URL.replace(/\/$/, "") + p : p;
