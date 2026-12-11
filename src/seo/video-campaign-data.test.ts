import { expect, it } from "vitest";
import { campaignEvents, campaignStats, campaignDays, type CampaignEvent } from "./video-campaign-data";
const event = (id: string, patch: Partial<CampaignEvent> = {}): CampaignEvent => ({ id, occurred_at: "2026-12-11T21:02:52Z", utm_campaign: "canton_in_tokenization", utm_source: "share", utm_medium: "link", event_type: "page_view", session_key: "session-1", path: "/video/canton-in-tokenization", ...patch });
it("counts only matching campaign/source events within inclusive UTC days", () => {
  const rows = [event("1"), event("2", { utm_campaign: "other" }), event("3", { utm_source: "email" }), event("4", { occurred_at: "2026-12-12T00:00:00Z" })];
  expect(campaignEvents(rows, "canton_in_tokenization", "share", "2026-12-11", "2026-12-11").map((e) => e.id)).toEqual(["1"]);
});
it("deduplicates browser sessions and keeps page views distinct from clicks", () => {
  expect(campaignStats([event("1"), event("2", { event_type: "outbound_click" }), event("3", { event_type: "download", session_key: "session-2" })])).toEqual({ pageViews: 1, sessions: 2, outboundClicks: 1, downloads: 1 });
});
it("does not invent empty days or video plays", () => {
  const days = campaignDays([event("1")]);
  expect(days).toEqual([{ date: "2026-12-11", values: { pageViews: 1, sessions: 1, outboundClicks: 0, downloads: 0 } }]);
  expect(campaignDays([])).toEqual([]);
});
it("returns no rows for invalid or reversed dates", () => {
  expect(campaignEvents([event("1")], "all", "all", "2026-12-12", "2026-12-11")).toEqual([]);
  expect(campaignEvents([event("1")], "all", "all", "2026-02-30", "2026-12-11")).toEqual([]);
});