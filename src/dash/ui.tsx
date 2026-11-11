import {
  createContext,
  useCallback,
  useContext,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { cap, fmt } from "./lib";

/* ---------- copy + toast ---------- */
const ToastCtx = createContext<(text: string, el?: HTMLElement | null) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const show = (m: string) => {
    setMsg(m);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(null), 1800);
  };
  const copy = useCallback(async (text: string, el?: HTMLElement | null) => {
    try {
      await navigator.clipboard.writeText(text);
      show("Copied");
    } catch {
      if (el) {
        const r = document.createRange();
        r.selectNodeContents(el);
        const s = getSelection();
        s?.removeAllRanges();
        s?.addRange(r);
      }
      show("Selected. Press ⌘C to copy");
    }
  }, []);
  return (
    <ToastCtx.Provider value={copy}>
      {children}
      <div className="toast" hidden={!msg}>
        {msg}
      </div>
    </ToastCtx.Provider>
  );
}

export const useCopy = () => useContext(ToastCtx);

/** A block of text with a button that copies it. */
export function CopyButton({
  text,
  target,
  label,
  primary,
}: {
  text: () => string;
  target?: () => HTMLElement | null;
  label: string;
  primary?: boolean;
}) {
  const copy = useCopy();
  return (
    <button
      className={"btn" + (primary ? " primary" : "")}
      type="button"
      onClick={() => copy(text(), target?.())}
    >
      {label}
    </button>
  );
}

/* ---------- small pieces ---------- */
export function Status({ s, label }: { s?: string | undefined; label?: string | undefined }) {
  return (
    <span className={"status " + (s || "")}>
      <i />
      {label ?? cap(s)}
    </span>
  );
}

/**
 * The "editorial" tag: this row is the dashboard team's judgement, not a sourced figure. Used by the
 * risk register, the message pillars and the strategy phases, so one marking means one thing wherever
 * it appears. A `sourced` or missing basis renders nothing — the page marks what is assessed, and
 * leaves what is measured to stand on its source (1.6.0).
 */
export function BasisTag({ basis, what }: { basis?: string | undefined; what: string }) {
  if (basis !== "editorial") return null;
  return (
    <span className="tag" title={`${what} by the dashboard team, not a sourced figure`}>
      editorial
    </span>
  );
}

export function Empty({
  title,
  children,
  style,
  className,
}: {
  title?: string;
  children?: ReactNode;
  style?: React.CSSProperties;
  className?: string;
}) {
  return (
    <div className={(className ? className + " " : "") + "empty"} style={style}>
      {title ? <b>{title}</b> : null}
      {children}
    </div>
  );
}

/**
 * A domain's own icon, beside the domain. Amjad, 2026-10-24: "whenever you write any domain name please
 * fetch there website icon and display on the website."
 *
 * Decorative on purpose: `alt=""` and `aria-hidden`, because the domain itself is always written next to
 * it. Giving the icon a label would make a screen reader say every publisher twice, and MVIS's placement
 * table is 705 rows long.
 *
 * `loading="lazy"` for the same reason: the browser fetches an icon when its row scrolls into view, not
 * 705 at once. `referrerPolicy="no-referrer"` so the dashboard's own URL never reaches the icon host —
 * these are investor pages and the list of publishers someone is reading is not the icon host's business.
 *
 * Icons come from DuckDuckGo rather than Google: tested across MVIS's real publishers (Yahoo Finance, AP,
 * TradingView, Finviz and obscure syndicators like alabamas42.com) it answered 200 with a real icon every
 * time, where Google answered 301, and it keeps the dashboards off Google's analytics for this.
 *
 * Anything that is not a hostname renders nothing. That guard is load-bearing, not defensive: a wire
 * report's link table lists "NASDAQ: MVIS", "please contact us here" and an email address beside the real
 * domains, and each would otherwise become a broken request and a broken image.
 *
 * A domain the host does not know gets a generic grey globe rather than nothing, and that is deliberate.
 * 1.11.0 tried to detect and hide it by size — DuckDuckGo's globe is always 48x48 — and that was wrong:
 * nasdaq.com, accessnewswire.com, autofutures.tv and therobotreport.com all serve **real** icons at
 * 48x48, and the heuristic hid four real icons on MVIS's own PR table. Google's service is no better,
 * only inverted: its globe is 16x16, a size plenty of real favicons use.
 *
 * The status would settle it — the globe comes back 404 — but neither host sends CORS headers, so an
 * `<img>` cannot see the status and `fetch` cannot read the response. Given the choice between hiding a
 * real icon and showing a neutral placeholder for a site that has none, the placeholder wins: it is not
 * wrong, it keeps rows aligned, and nothing real is lost. `onError` still hides the genuine failures,
 * such as a 200 with an empty body.
 */
export function Favicon({ domain }: { domain?: string | null | undefined }) {
  const d = String(domain || "")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .split("/")[0]!;
  if (!d || d.includes("@") || d.includes(" ") || !/^[a-z0-9][a-z0-9.-]*\.[a-z]{2,}$/.test(d)) return null;
  return (
    <img
      className="favi"
      src={`https://icons.duckduckgo.com/ip3/${encodeURIComponent(d)}.ico`}
      alt=""
      aria-hidden="true"
      width={16}
      height={16}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={(e) => {
        // A site with no icon must cost nothing: hide the box and leave the domain text where it is.
        e.currentTarget.style.display = "none";
      }}
    />
  );
}

export function ExtLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}

export function Seg<T extends string | number>({
  id,
  label,
  options,
  value,
  onChange,
  hidden,
}: {
  id?: string;
  label: string;
  options: { v: T; l: string; title?: string | undefined }[];
  value: T;
  onChange: (v: T) => void;
  hidden?: boolean;
}) {
  return (
    <div className="seg" id={id} role="group" aria-label={label} hidden={hidden}>
      {options.map((o) => (
        <button
          key={String(o.v)}
          type="button"
          title={o.title}
          aria-pressed={value === o.v}
          onClick={() => onChange(o.v)}
        >
          {o.l}
        </button>
      ))}
    </div>
  );
}

/* ---------- horizontal bars ---------- */

/* Three columns in a 340-unit viewBox: label, track, value. Two things used to go wrong here, and both
   were guesses about how wide text would turn out to be.

   1. The component took its type and colour from an ancestor `.chart`. Four of the twenty-three call
      sites did not have one (Presence, and three in Modules), so there the text fell back to the
      inherited 15px instead of 12 and to a black fill on a dark panel. Bigger text in a fixed reserve is
      what put labels under their own bars. The styling now lives on the svg itself, so no call site can
      take it away.
   2. The value column was a flat 48 units with no gap. "604.2M" measures 53.4, so the bar's right end
      painted over its leading digit. The value is mono, and mono is the one face whose width you can
      compute, so the column is now sized from the widest value rather than assumed.

   The label is still proportional, so its width cannot be computed — it is estimated for the ellipsis and
   then hard-clipped to its column, because an estimate that is wrong must fail invisibly rather than
   over the track. */

/** Geist Mono's advance is 0.6em; at 12 units that is 7.2 per character, plus a little for the comma. */
const MONO_CH = 7.3;
/** Rough advance per character for the proportional label, used only to place the ellipsis. */
const charW = (c: string) =>
  "iltfIj.,'|!:;".includes(c)
    ? 3.4
    : "WMmw@".includes(c)
      ? 10.8
      : c === c.toUpperCase() && c !== c.toLowerCase()
        ? 8.2
        : 6.4;
const textW = (t: string) => [...t].reduce((n, c) => n + charW(c), 0);

/** The label, shortened with an ellipsis until the estimate fits the column. */
function clamp(t: string, max: number) {
  if (textW(t) <= max) return t;
  let out = t;
  while (out.length > 1 && textW(out + "…") > max) out = out.slice(0, -1);
  return out.replace(/[\s,.;:]+$/, "") + "…";
}

export function Bars({
  rows,
  emptyMsg,
  color,
}: {
  rows: { k: string; v: number }[];
  emptyMsg: string;
  color: string;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  if (!rows.length) return <Empty title="No numbers yet">{emptyMsg}</Empty>;
  const W = 340,
    rowH = 30,
    labelW = 122,
    gap = 8,
    max = Math.max(...rows.map((r) => r.v)) || 1,
    // The widest formatted value decides the value column, with the old 48 as the floor so the common
    // case keeps its proportions.
    valW = Math.max(48, Math.max(...rows.map((r) => fmt(r.v).length)) * MONO_CH + 4),
    trackW = Math.max(24, W - labelW - gap - valW),
    H = rows.length * rowH + 4;
  return (
    <svg
      className="bars"
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={rows.map((r) => `${r.k}: ${fmt(r.v)}`).join(", ")}
    >
      <defs>
        {/* The guarantee, as opposed to the estimate: whatever the font turns out to be, a label cannot
            paint outside its own column. */}
        <clipPath id={`lab-${uid}`}>
          <rect x={0} y={0} width={labelW - 6} height={H} />
        </clipPath>
      </defs>
      {rows.map((r, i) => {
        const y = i * rowH + 4,
          bw = Math.max(2, (trackW * r.v) / max);
        return (
          <g key={`${r.k}-${i}`}>
            <text x={0} y={y + 15} clipPath={`url(#lab-${uid})`}>
              {clamp(r.k, labelW - 8)}
            </text>
            <rect x={labelW} y={y + 4} width={trackW} height={14} rx={3} fill="var(--track)" />
            <rect x={labelW} y={y + 4} width={bw} height={14} rx={3} fill={color} />
            <text x={W} y={y + 15} textAnchor="end" className="val">
              {fmt(r.v)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export const ARROW = (
  <svg viewBox="0 0 14 14" fill="none" strokeWidth="1.8">
    <path d="M1 7h12M8 2l5 5-5 5" />
  </svg>
);

/* ---------- vertical columns (counts over time or categories), same type and spacing as Bars ---------- */
export function Cols({
  rows,
  emptyMsg,
  color,
  color2 = "var(--muted)",
}: {
  /** v is the main series; v2 (optional) stacks on top in color2. */
  rows: { k: string; v: number; v2?: number }[];
  emptyMsg: string;
  color: string;
  color2?: string;
}) {
  if (!rows.length) return <Empty title="No numbers yet">{emptyMsg}</Empty>;
  const W = 340,
    H = 150,
    T = 16,
    B = 20,
    PH = H - T - B,
    max = Math.max(...rows.map((r) => r.v + (r.v2 || 0))) || 1,
    step = W / rows.length,
    bw = Math.max(4, Math.min(34, step * 0.62)),
    every = Math.ceil(rows.length / 8);
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={rows.map((r) => `${r.k}: ${fmt(r.v + (r.v2 || 0))}`).join(", ")}
    >
      <line x1={0} x2={W} y1={T + PH} y2={T + PH} stroke="var(--line-2)" />
      {rows.map((r, i) => {
        const x = i * step + (step - bw) / 2,
          h1 = (r.v / max) * PH,
          h2 = ((r.v2 || 0) / max) * PH;
        return (
          <g key={r.k + i}>
            <rect
              x={x}
              y={T + PH - h1}
              width={bw}
              height={Math.max(r.v ? 2 : 0, h1)}
              rx={3}
              fill={color}
            />
            {h2 ? (
              <rect x={x} y={T + PH - h1 - h2 - 2} width={bw} height={h2} rx={3} fill={color2} />
            ) : null}
            <text
              x={x + bw / 2}
              y={T + PH - h1 - h2 - 5}
              textAnchor="middle"
              className="val"
              style={{ fontSize: 11 }}
            >
              {fmt(r.v + (r.v2 || 0))}
            </text>
            {i % every === 0 ? (
              <text x={x + bw / 2} y={H - 4} textAnchor="middle" style={{ fontSize: 10.5 }}>
                {r.k}
              </text>
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}
