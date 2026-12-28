import { z } from "zod";

export const ANALYTICS_TABS = ["Overview", "GEO", "Network", "Traffic", "Prompts", "Competitors", "Citations", "Brand Perception", "Audit"] as const;
export type AnalyticsTab = (typeof ANALYTICS_TABS)[number];
export const analyticsSearchSchema = z.object({ tab: z.string().optional() });
export const analyticsTabSlug = (tab: AnalyticsTab) => tab.toLowerCase().replaceAll(" ", "-");
export function analyticsTabFromSlug(value?: string): AnalyticsTab {
  return ANALYTICS_TABS.find((tab) => analyticsTabSlug(tab) === value?.toLowerCase()) ?? "Overview";
}
/** Tabs that moved to another page; old shared links are redirected there. */
export function analyticsMovedTab(value?: string) {
  return value?.toLowerCase() === "video" ? ({ to: "/admin/x-data", search: { tab: "video" } } as const) : null;
}
