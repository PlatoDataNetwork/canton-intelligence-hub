import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, Copy } from "lucide-react";
import "./apps.css";

/** Time that moves on, so ages stay right. Read only after data has loaded in the browser. */
export function useNow(ms = 10_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = () => { if (!document.hidden) setNow(Date.now()); };
    const t = setInterval(tick, ms);
    document.addEventListener("visibilitychange", tick);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", tick); };
  }, [ms]);
  return now;
}
export function CopyButton({ text, what }: { text: string; what: string }) {
  const [state, setState] = useState<"" | "done" | "failed">("");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setState("done"); } catch { setState("failed"); }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setState(""), 2000);
  };
  return <button type="button" className="ap-btn" onClick={() => void copy()} aria-label={`Copy ${what}`}>{state === "done" ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}<span aria-live="polite">{state === "done" ? "Copied" : state === "failed" ? "Select and copy" : "Copy"}</span></button>;
}
export function Failed({ children, retry }: { children: ReactNode; retry?: () => void }) {
  return <div className="ap-banner bad" role="alert"><span>{children}</span>{retry && <div><button type="button" className="ap-btn" onClick={retry}>Try again</button></div>}</div>;
}
export const Out = ({ href, children }: { href: string; children: ReactNode }) => <a className="ap-link" href={href} target="_blank" rel="noopener noreferrer">{children}</a>;
/** A count, or a plain statement when the source gave none: a missing figure must never read as zero. */
export const known = (n: number | null | undefined) => (typeof n === "number" && Number.isFinite(n) && n > 0 ? n.toLocaleString("en-US") : "Not reported");
export const pageHead = (title: string, description: string, noindex = false) => ({ meta: [{ title }, { name: "description", content: description }, ...(noindex ? [{ name: "robots", content: "noindex, nofollow" }] : []), { property: "og:title", content: title }, { property: "og:description", content: description }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] });
