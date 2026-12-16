import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Globe, ExternalLink } from "lucide-react";
import "./research-web-results.css";

type Source = { url: string; title: string; description?: string; host?: string };
const cache = new Map<string, Source[]>();

function WebResults({ question }: { question: string }) {
  const [sources, setSources] = useState<Source[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError(false);
    const saved = cache.get(question);
    if (saved && !retry) { setSources(saved); setLoading(false); return; }
    fetch("/api/public/research-search", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question }), signal: controller.signal,
    }).then(async response => {
      const data = await response.json() as { sources?: Source[] };
      if (!response.ok || !Array.isArray(data.sources)) throw new Error("Search unavailable");
      const results = data.sources.filter(s => typeof s.url === "string" && /^https?:\/\//i.test(s.url)).slice(0, 8);
      cache.set(question, results);
      if (cache.size > 12) { const first = cache.keys().next().value; if (first) cache.delete(first); }
      if (!controller.signal.aborted) setSources(results);
    }).catch(() => { if (!controller.signal.aborted) setError(true); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [question, retry]);
  return <div className="research-web-panel">
    <header className="research-web-head"><span className="research-web-globe"><Globe size={20} /></span><div><h2>Web results</h2><p>{loading ? "Searching the web…" : error ? "Search temporarily unavailable" : `${sources.length} related results`}</p></div></header>
    <div className="research-web-results" aria-live="polite" aria-busy={loading}>
      {loading ? <p role="status">Finding related coverage…</p> : error || !sources.length ? <div><p>{error ? "Related web results could not be loaded." : "No related results were found for this report."}</p><button type="button" className="action-btn" onClick={() => setRetry(n => n + 1)}>Try again</button></div> : sources.map(source => <a className="research-web-result" href={source.url} key={source.url} target="_blank" rel="nofollow noopener noreferrer"><span className="research-web-source"><Globe size={14} /><span>{source.host || new URL(source.url).hostname}</span><ExternalLink size={12} /></span><strong>{source.title || source.url}</strong>{source.description && <p>{source.description}</p>}</a>)}
    </div>
  </div>;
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
  return slot && question ? createPortal(<WebResults key={question} question={question} />, slot) : null;
}