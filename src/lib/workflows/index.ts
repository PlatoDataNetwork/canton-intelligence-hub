import { daily, defineSchedule, hourly, registerWorkflows } from "@lovable.dev/workflows-sdk";
import { companyAnalyticsRetention } from "./company-analytics-retention";
import { socialSweep } from "./social-sweep";

const companyAnalyticsRetentionSchedule = defineSchedule({
  id: "company-analytics-retention-daily",
  workflow: companyAnalyticsRetention,
  cadence: daily({ at: [2] }),
  timeZone: "UTC",
  input: {},
  overlapPolicy: "skip",
  enabled: true,
});

const socialSweepSchedule = defineSchedule({
  id: "social-sweep-hourly",
  workflow: socialSweep,
  cadence: hourly(),
  timeZone: "UTC",
  input: {},
  overlapPolicy: "skip",
});

export default registerWorkflows({
  workflows: [companyAnalyticsRetention, socialSweep],
  triggers: [companyAnalyticsRetentionSchedule, socialSweepSchedule],
});
