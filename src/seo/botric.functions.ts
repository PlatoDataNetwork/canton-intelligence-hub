import { createServerFn } from "@tanstack/react-start";
import type { BotricBundle } from "./botric.server";
import type { LiveAnalyticsHealth } from "./analytics-health";
import type { WebAuditReport } from "./web-audit-data";

export type { BotricBundle } from "./botric.server";

// Administrators only: adminCall checks the caller's token and role before anything is read.
const PATH = "/api/public/botric-proxy";
const admin = () => import("@/admin/admin.server");
const source = () => import("./admin-analytics.server");

export const getBotric = createServerFn({ method: "GET" }).handler(async (): Promise<BotricBundle> =>
  (await admin()).adminCall<BotricBundle>(PATH, async () => (await source()).analyticsBundle()));

export const getWebAudit = createServerFn({ method: "GET" }).handler(async (): Promise<WebAuditReport> =>
  (await admin()).adminCall<WebAuditReport>(`${PATH}?part=audit`, async () => (await source()).webAudit()));

export const getLiveAnalyticsHealth = createServerFn({ method: "GET" }).handler(async (): Promise<LiveAnalyticsHealth> =>
  (await admin()).adminCall<LiveAnalyticsHealth>(`${PATH}?part=health`, async () => (await source()).liveHealth()));

export const refreshBotricNow = createServerFn({ method: "POST" }).handler(async (): Promise<{ ok: boolean; message: string; fetchedAt?: string }> =>
  (await admin()).adminCall(PATH, async () => (await source()).refreshNow(), "POST"));
