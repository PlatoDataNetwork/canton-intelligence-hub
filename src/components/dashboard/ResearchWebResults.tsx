import { useEffect, useState, type CSSProperties } from "react";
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
const MAX_RESULTS = 8;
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

function WebResults({ question }: { question: string }) {
  const [sources, setSources] = useState<Source[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(false);
    const saved = cache.get(question);
    if (saved && !retry) {
      setSources(saved);
      setLoading(false);
      return;
    }
    fetch("/api/public/research-search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question }),
      signal: controller.signal,
    })
      .then(async (response) => {
        const data = (await response.json()) as { sources?: Source[] };
        if (!response.ok || !Array.isArray(data.sources)) throw new Error("Search unavailable");
        const results = data.sources
          .filter((s) => isWebUrl(s?.url) && !samePage(s.url))
          .sort((a, b) => Number(b.kind === "news") - Number(a.kind === "news"))
          .slice(0, MAX_RESULTS);
        cache.set(question, results);
        if (cache.size > 12) {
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
    return () => controller.abort();
  }, [question, retry]);

  const status = loading
    ? `Searching for “${question}”`
    : error
      ? "Search temporarily unavailable"
      : `${sources.length} result${sources.length === 1 ? "" : "s"} for “${question}”`;
  return (
    <div className="research-web-panel">
      <header className="research-web-head">
        <a
          className="research-web-close"
          href="/research"
          aria-label="Close and return to all research"
          title="Close"
        >
          <X size={14} aria-hidden="true" />
        </a>
        <span className="research-web-globe">
          <Globe size={18} strokeWidth={1.8} aria-hidden="true" />
        </span>
        <div>
          <h2>Web results</h2>
          <p role="status" title={question}>
            {status}
          </p>
        </div>
      </header>
      <div className="research-web-results" aria-busy={loading}>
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
                : "No related results were found for this report."}
            </p>
            <button type="button" className="action-btn" onClick={() => setRetry((n) => n + 1)}>
              {error ? "Try again" : "Search again"}
            </button>
          </div>
        ) : (
          sources.map((source, n) => {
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
