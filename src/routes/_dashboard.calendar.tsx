import { useEffect, useRef } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { installPageHeadHtml } from "@/components/site/page-head-html";

installPageHeadHtml();

type Cal = { render: (o: { view: HTMLElement; esc: (s: unknown) => string }) => Promise<void>; destroy: () => void };
declare global { interface Window { CantonCalendar?: Cal } }

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

let loading: Promise<void> | null = null;
function loadCalendar() {
  if (!loading) loading = new Promise((resolve, reject) => {
    const css = document.createElement("link");
    css.rel = "stylesheet"; css.href = "/canton/calendar.css?v=3";
    document.head.appendChild(css);
    const s = document.createElement("script");
    s.src = "/canton/calendar.js?v=6"; s.onload = () => resolve(); s.onerror = () => { loading = null; reject(new Error("load")); };
    document.body.appendChild(s);
  });
  return loading;
}

export const Route = createFileRoute("/_dashboard/calendar")({
  head: () => ({ meta: [
    { title: "Canton Calendar — Official events & network schedule" },
    { name: "description", content: "Explore officially planned Canton events and network upgrades with month and agenda views, filters and calendar downloads." },
    { property: "og:title", content: "Canton Calendar — Official events & network schedule" },
    { property: "og:description", content: "Official Canton Foundation and Canton Network schedules, confirmed and tentative plans, event details and calendar exports." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" }, { property: "og:image", content: "https://canton.w3ai.io/og-image.jpg?v=5" }, { name: "twitter:image", content: "https://canton.w3ai.io/og-image.jpg?v=5" },
  ] }),
  ssr: false,
  component: CalendarPage,
});

function CalendarPage() {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    let live = true;
    loadCalendar().then(() => { if (live && ref.current) window.CantonCalendar?.render({ view: ref.current, esc }); })
      .catch(() => { if (ref.current) ref.current.innerHTML = '<h1>Canton Calendar</h1><p class="lede">The calendar could not load. Refresh to try again.</p>'; });
    return () => { live = false; window.CantonCalendar?.destroy(); };
  }, []);
  return <main ref={ref}><p className="src">Loading calendar…</p></main>;
}
