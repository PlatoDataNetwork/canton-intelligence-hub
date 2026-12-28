import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { Globe, X } from "lucide-react";
import "./research-web-results.css";

/* The You.com column beside a research report. It is the same panel as the
   "Web results" rail of a full-screen signal (public/<site>/feed.js, feed.css):
   keep the two looking alike when either one changes. */
type Source = {
  url: string;
  title: string;
  description?: string;
  host?: string;
  kind?: string;
  favicon?: string;
  age?: string;
};
// Ten a page, and one search deep enough to fill several -- the same as the feed rail.
const PAGE_SIZE = 10;
export function researchResultPage<T>(sources: T[], requestedPage: number) {
  const pages = Math.max(1, Math.ceil(sources.length / PAGE_SIZE));
  const page = Math.min(Math.max(1, Math.trunc(requestedPage) || 1), pages);
  return { page, pages, results: sources.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE) };
}
const cache = new Map<string, Source[]>();

const isWebUrl = (url: unknown): url is string =>
  typeof url === "string" && /^https?:\/\//i.test(url);
const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};
const samePage = (url: string) => {
  try {
    const u = new URL(url);
    return (
      u.host === location.host &&
      u.pathname.replace(/\/$/, "") === location.pathname.replace(/\/$/, "")
    );
  } catch {
    return false;
  }
};

/** "5h ago", then "Dec 3 · 4:30 AM EST"; a result from another year shows its year instead of a time. */
function resultDate(raw: string | undefined, now = Date.now()) {
  const text = String(raw || "").trim();
  if (!text) return "";
  const time = Date.parse(text);
  if (!time) return text;
  const minutes = Math.max(0, Math.round((now - time) / 60000));
  if (minutes < 60) return `${minutes || 1}m ago`;
  if (minutes < 1440) return `${Math.round(minutes / 60)}h ago`;
  if (minutes < 43200) return `${Math.round(minutes / 1440)}d ago`;
  const date = new Date(time);
  if (date.getFullYear() !== new Date(now).getFullYear())
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  const zone = { timeZone: "America/New_York" } as const;
  return `${date.toLocaleDateString("en-US", { ...zone, month: "short", day: "numeric" })} · ${date.toLocaleTimeString("en-US", { ...zone, hour: "numeric", minute: "2-digit", hour12: true })} EST`;
}

function Favicon({ src }: { src?: string | undefined }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="research-web-favicon">
      {isWebUrl(src) && !failed ? (
        <img
          src={src}
          alt=""
          width={24}
          height={24}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
        />
      ) : (
        <Globe size={14} aria-hidden="true" />
      )}
    </span>
  );
}

export type WebResultsProps = {
  /** What the search is asked. */
  question: string;
  /** What the status line calls it, when the search text is not fit to show. */
  label?: string;
  /** How far back to look; the route defaults to a month. */
  freshness?: "month" | "year";
  emptyText?: string;
  /** A close button instead of the link back to all research. */
  onClose?: () => void;
  closeHref?: string;
  closeLabel?: string;
  /** Panel heading; a page with nothing to close back to hides the close control. */
  title?: string;
  hideClose?: boolean;
  /** Wait this long before searching, so flicking between subjects sends nothing for the ones passed over. */
  delayMs?: number;
};

export function WebResults({ question, label, freshness, emptyText, onClose, closeHref, closeLabel, title = "Web results", hideClose = false, delayMs }: WebResultsProps) {
  const shown = label ?? question;
  const cacheKey = freshness ? `${freshness}|${question}` : question;
  const [sources, setSources] = useState<Source[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [page, setPage] = useState(1);
  const resultsRef = useRef<HTMLDivElement>(null);
  const current = researchResultPage(sources, page);
  useEffect(() => {
    resultsRef.current?.scrollTo({ top: 0 });
  }, [page]);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(false);
    setPage(1);
    const saved = cache.get(cacheKey);
    if (saved && !retry) {
      setSources(saved);
      setLoading(false);
      return;
    }
    const search = () => fetch("/api/public/research-search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question, count: 100, ...(freshness ? { freshness } : {}) }),
      signal: controller.signal,
    })
      .then(async (response) => {
        const data = (await response.json()) as { sources?: Source[] };
        if (!response.ok || !Array.isArray(data.sources)) throw new Error("Search unavailable");
        const results = data.sources
          .filter((s) => isWebUrl(s?.url) && !samePage(s.url))
          .sort((a, b) => Number(b.kind === "news") - Number(a.kind === "news"));
        cache.set(cacheKey, results);
        if (cache.size > 60) {
          const first = cache.keys().next().value;
          if (first) cache.delete(first);
        }
        if (!controller.signal.aborted) setSources(results);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    const timer = delayMs ? setTimeout(search, delayMs) : (search(), undefined);
    return () => {
      if (timer) clearTimeout(timer);
      controller.abort();
    };
  }, [question, cacheKey, freshness, delayMs, retry]);

  const status = loading
    ? `Searching for “${shown}”`
    : error
      ? "Search temporarily unavailable"
      : `${sources.length} result${sources.length === 1 ? "" : "s"} for “${shown}”`;
  return (
    <div className="research-web-panel">
      <header className="research-web-head">
        {hideClose ? null : onClose ? (
          <button
            type="button"
            className="research-web-close"
            onClick={onClose}
            aria-label={closeLabel ?? "Close web results"}
            title="Close"
          >
            <X size={14} aria-hidden="true" />
          </button>
        ) : (
          <a
            className="research-web-close"
            href={closeHref ?? "/research"}
            aria-label={closeLabel ?? "Close and return to all research"}
            title="Close"
          >
            <X size={14} aria-hidden="true" />
          </a>
        )}
        <span className="research-web-globe">
          <Globe size={18} strokeWidth={1.8} aria-hidden="true" />
        </span>
        <div>
          <h2>{title}</h2>
          <p role="status" title={shown}>
            {status}
          </p>
        </div>
      </header>
      <div ref={resultsRef} className="research-web-results" aria-busy={loading}>
        {loading ? (
          [0, 1, 2].map((n) => (
            <div className="research-web-skeleton" key={n} aria-hidden="true">
              <i />
              <i />
              <i />
            </div>
          ))
        ) : error || !sources.length ? (
          <div className="research-web-empty">
            <p>
              {error
                ? "Related web results could not be loaded."
                : (emptyText ?? "No related results were found for this report.")}
            </p>
            <button type="button" className="action-btn" onClick={() => setRetry((n) => n + 1)}>
              {error ? "Try again" : "Search again"}
            </button>
          </div>
        ) : (
          current.results.map((source, n) => {
            const age = resultDate(source.age);
            return (
              <a
                className="research-web-result"
                style={{ "--i": n } as CSSProperties}
                href={source.url}
                key={source.url}
                target="_blank"
                rel="nofollow noopener noreferrer"
              >
                <span className="research-web-source">
                  <Favicon src={source.favicon} />
                  <span className="research-web-host">{source.host || hostOf(source.url)}</span>
                  {age && <time>{age}</time>}
                </span>
                <strong>{source.title || source.host || source.url}</strong>
                {source.description && <p>{source.description}</p>}
              </a>
            );
          })
        )}
      </div>
      {!loading && !error && sources.length > 0 && (
        <nav className="research-web-pagination" aria-label="Web results pagination">
          <button type="button" disabled={current.page === 1} onClick={() => setPage(current.page - 1)}>Previous</button>
          <span role="status">Page {current.page} of {current.pages}</span>
          <button type="button" disabled={current.page === current.pages} onClick={() => setPage(current.page + 1)}>Next</button>
        </nav>
      )}
    </div>
  );
}

/** React owns only the empty slot, never the legacy report or its exportable content. */
export function ResearchWebResultsMount({ path }: { path: string }) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => {
    setSlot(null);
    if (!path.startsWith("/research/")) return;
    const find = () => setSlot(document.querySelector<HTMLElement>("#view [data-research-web]"));
    find();
    const root = document.querySelector(".ci-main");
    if (!root) return;
    const observer = new MutationObserver(find);
    observer.observe(root, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [path]);
  const question = slot?.dataset["researchWeb"];
  return slot && question
    ? createPortal(<WebResults key={question} question={question} />, slot)
    : null;
}
