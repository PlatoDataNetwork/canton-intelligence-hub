import { useEffect, useRef, useState } from "react";
import { useLocation } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { COMPANY_ANALYTICS_CONSENT_EVENT, readCompanyAnalyticsConsent, saveCompanyAnalyticsConsent, type CompanyAnalyticsConsent } from "./consent";
import type { AnalyticsEventType } from "./types";

const SESSION_KEY = "canton-company-analytics-session";
const ACQUISITION_KEY = "canton-company-analytics-acquisition";
type Acquisition = { referrerHost?: string; utmSource?: string; utmMedium?: string; utmCampaign?: string };

function tabSession(): string {
  try {
    const existing = sessionStorage.getItem(SESSION_KEY);
    if (existing && /^[0-9a-f-]{36}$/i.test(existing)) return existing;
    const created = crypto.randomUUID();
    sessionStorage.setItem(SESSION_KEY, created);
    return created;
  } catch {
    return crypto.randomUUID();
  }
}

function acquisition(search: string): Acquisition {
  try {
    const saved = sessionStorage.getItem(ACQUISITION_KEY);
    if (saved) return JSON.parse(saved) as Acquisition;
  } catch { /* storage unavailable */ }
  const params = new URLSearchParams(search);
  let referrerHost: string | undefined;
  try {
    const url = new URL(document.referrer);
    if (url.host && url.host !== location.host) referrerHost = url.host;
  } catch { /* no referrer */ }
  const value: Acquisition = {
    ...(referrerHost ? { referrerHost } : {}),
    ...(params.get("utm_source") ? { utmSource: params.get("utm_source")!.slice(0, 100) } : {}),
    ...(params.get("utm_medium") ? { utmMedium: params.get("utm_medium")!.slice(0, 100) } : {}),
    ...(params.get("utm_campaign") ? { utmCampaign: params.get("utm_campaign")!.slice(0, 100) } : {}),
  };
  try { sessionStorage.setItem(ACQUISITION_KEY, JSON.stringify(value)); } catch { /* storage unavailable */ }
  return value;
}

function send(type: AnalyticsEventType, path: string, search: string, target?: string) {
  const source = acquisition(search);
  void fetch("/api/public/company-analytics", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    referrerPolicy: "no-referrer",
    keepalive: true,
    body: JSON.stringify({
      consent: true,
      eventId: crypto.randomUUID(),
      sessionId: tabSession(),
      type,
      path,
      ...(target ? { target } : {}),
      ...source,
    }),
  }).catch(() => { /* Analytics never blocks navigation. */ });
}

export function CompanyAnalyticsTracker() {
  const location = useLocation();
  const [choice, setChoice] = useState<CompanyAnalyticsConsent>(null);
  const lastPage = useRef("");
  useEffect(() => {
    setChoice(readCompanyAnalyticsConsent());
    const update = (event: Event) => setChoice((event as CustomEvent<CompanyAnalyticsConsent>).detail ?? readCompanyAnalyticsConsent());
    window.addEventListener(COMPANY_ANALYTICS_CONSENT_EVENT, update);
    return () => window.removeEventListener(COMPANY_ANALYTICS_CONSENT_EVENT, update);
  }, []);
  useEffect(() => {
    if (choice !== "accepted") return;
    const key = `${location.pathname}${location.searchStr}`;
    if (lastPage.current === key) return;
    lastPage.current = key;
    send("page_view", location.pathname, location.searchStr);
  }, [choice, location.pathname, location.searchStr]);
  useEffect(() => {
    if (choice !== "accepted") return;
    const click = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return;
      const anchor = (event.target as HTMLElement).closest("a");
      if (!anchor) return;
      const href = anchor.getAttribute("href") ?? "";
      const isDownload = anchor.hasAttribute("download") || /\.(pdf|csv|json|xlsx|mp4|webm)(?:$|\?)/i.test(href);
      try {
        const url = new URL(anchor.href, location.href);
        if (isDownload) send("download", location.pathname, location.searchStr, url.origin === window.location.origin ? url.pathname : url.host);
        else if (url.origin !== window.location.origin && /^https?:$/.test(url.protocol)) send("outbound_click", location.pathname, location.searchStr, url.host);
      } catch { /* malformed links are ignored */ }
    };
    document.addEventListener("click", click, true);
    return () => document.removeEventListener("click", click, true);
  }, [choice, location.pathname, location.searchStr]);
  return null;
}

export function CompanyAnalyticsConsent() {
  const [choice, setChoice] = useState<CompanyAnalyticsConsent>(null);
  const [visible, setVisible] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const saved = readCompanyAnalyticsConsent();
    setChoice(saved);
    setVisible(saved === null);
    setReady(true);
  }, []);
  const choose = (value: "accepted" | "rejected") => {
    saveCompanyAnalyticsConsent(value);
    setChoice(value);
    setVisible(false);
  };
  if (!ready) return null;
  if (!visible) return (
    <button type="button" onClick={() => setVisible(true)} className="fixed bottom-3 right-20 z-[90] max-sm:bottom-16 max-sm:right-4 rounded-md border border-border bg-background/95 px-2.5 py-1.5 text-xs text-muted-foreground shadow-lg hover:text-foreground">
      Analytics choice{choice === "accepted" ? ": on" : ": off"}
    </button>
  );
  return (
    <section aria-label="Company analytics choice" className="fixed inset-x-3 bottom-3 z-[90] mx-auto max-w-xl rounded-xl border border-border bg-background p-4 text-foreground shadow-2xl sm:p-5">
      <h2 className="text-sm font-semibold">Optional company-level analytics</h2>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">
        With your consent, Canton Signals records page paths, referral sources, downloads and outbound-link hosts to understand company visits. It stores a salted IP hash and shortened network prefix—never a full IP address. Events expire after 30 days.
      </p>
      <div className="mt-4 flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => choose("rejected")}>Reject</Button>
        <Button type="button" onClick={() => choose("accepted")}>Accept company analytics</Button>
      </div>
    </section>
  );
}
