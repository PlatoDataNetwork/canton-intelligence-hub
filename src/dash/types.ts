/* Shapes of the dashboard data, inferred from the zod contract in schema.ts. */
import type { z } from "zod";

import type * as S from "./schema";

export type Campaign = z.infer<typeof S.CampaignSchema>;
export type Week = z.infer<typeof S.WeekSchema>;
export type CalEvent = z.infer<typeof S.CalEventSchema>;
export type Post = z.infer<typeof S.PostSchema>;
export type Backlink = z.infer<typeof S.BacklinkSchema>;
export type LibraryItem = z.infer<typeof S.LibraryItemSchema>;
export type Metric = z.infer<typeof S.MetricSchema>;
export type Channel = z.infer<typeof S.ChannelSchema>;
/** Daily bar: [date, open, high, low, close, volume]. */
export type Bar = z.infer<typeof S.BarSchema>;
export type Market = z.infer<typeof S.MarketSchema>;
export type IntelEvent = z.infer<typeof S.IntelEventSchema>;
export type StockTwitsMessage = z.infer<typeof S.StockTwitsMessageSchema>;
export type Social = z.infer<typeof S.SocialSchema>;
export type IntelMeta = z.infer<typeof S.IntelMetaSchema>;
export type GeoRun = z.infer<typeof S.GeoRunSchema>;
export type Action = z.infer<typeof S.ActionSchema>;
export type Outlet = z.infer<typeof S.OutletSchema>;
export type Peer = z.infer<typeof S.PeerSchema>;
export type CompanyDoc = z.infer<typeof S.CompanyDocSchema>;
export type TimelineItem = z.infer<typeof S.TimelineItemSchema>;
export type Risk = z.infer<typeof S.RiskSchema>;

export type Data = z.infer<typeof S.DataSchema>;
