import { validTrafficDate } from "./traffic-series";

export const VIDEO_CAMPAIGNS = [
  { title: "Canton Signals Teaser", campaign: "teaser", url: "https://canton.w3ai.io/video/teaser?utm_source=share&utm_medium=link&utm_campaign=teaser" },
  { title: "Canton InTokenization", campaign: "canton_in_tokenization", url: "https://canton.w3ai.io/videos?video=canton-in-tokenization&utm_source=share&utm_medium=link&utm_campaign=canton_in_tokenization" },
] as const;
export type CampaignEvent = { id: string; occurred_at: string; utm_campaign: string | null; utm_source: string | null; utm_medium: string | null; event_type: string; session_key: string; path: string };
export function campaignEvents(events: CampaignEvent[], campaign: string, source: string, from: string, to: string) {
  if (!validTrafficDate(from) || !validTrafficDate(to) || from > to) return [];
  return events.filter((e) => VIDEO_CAMPAIGNS.some((v) => v.campaign === e.utm_campaign) && (campaign === "all" || e.utm_campaign === campaign) && (source === "all" || e.utm_source === source) && e.occurred_at.slice(0, 10) >= from && e.occurred_at.slice(0, 10) <= to);
}
export function campaignStats(events: CampaignEvent[]) {
  return { pageViews: events.filter((e) => e.event_type === "page_view").length, sessions: new Set(events.map((e) => e.session_key)).size, outboundClicks: events.filter((e) => e.event_type === "outbound_click").length, downloads: events.filter((e) => e.event_type === "download").length };
}
export function campaignDays(events: CampaignEvent[]) {
  return [...new Set(events.map((e) => e.occurred_at.slice(0, 10)))].sort().map((date) => ({ date, values: { ...campaignStats(events.filter((e) => e.occurred_at.slice(0, 10) === date)) } }));
}