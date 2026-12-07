import type { AnalyticsEvent, CompanySummary } from "./types";

export function goldenAnglePosition(index: number, total: number, width: number, height: number) {
  if (total <= 1) return { x: width / 2, y: height / 2 };
  const angle = index * 137.50776405003785 * (Math.PI / 180) - Math.PI / 2;
  const radius = Math.min(width, height) * 0.39 * Math.sqrt((index + 0.5) / total);
  return { x: width / 2 + Math.cos(angle) * radius * 1.25, y: height / 2 + Math.sin(angle) * radius };
}

export function acquisitionLabel(event: Pick<AnalyticsEvent, "utm_source" | "referrer_host">): string {
  return event.utm_source || event.referrer_host || "Direct";
}

export function summarizeCompanies(events: AnalyticsEvent[]): CompanySummary[] {
  const companies = new Map<string, CompanySummary>();
  for (const event of events) {
    if (!event.company_slug) continue;
    const current = companies.get(event.company_slug) ?? {
      slug: event.company_slug,
      events: 0,
      pageViews: 0,
      sessions: new Set<string>(),
      verified: false,
      firstSeen: event.occurred_at,
      lastSeen: event.occurred_at,
      sources: new Set<string>(),
      paths: new Set<string>(),
    };
    current.events += 1;
    if (event.event_type === "page_view") current.pageViews += 1;
    current.sessions.add(event.session_key);
    current.verified ||= event.attribution_confidence === "verified_network";
    if (event.occurred_at < current.firstSeen) current.firstSeen = event.occurred_at;
    if (event.occurred_at > current.lastSeen) current.lastSeen = event.occurred_at;
    current.sources.add(acquisitionLabel(event));
    current.paths.add(event.path);
    companies.set(event.company_slug, current);
  }
  return [...companies.values()].sort((a, b) => b.events - a.events || a.slug.localeCompare(b.slug));
}

export function countBy(values: string[]): Array<{ label: string; count: number }> {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}
