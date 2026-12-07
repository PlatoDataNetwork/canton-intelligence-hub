import { daily, defineSchedule, registerWorkflows } from "@lovable.dev/workflows-sdk";
import { companyAnalyticsRetention } from "./company-analytics-retention";

const companyAnalyticsRetentionSchedule = defineSchedule({
  id: "company-analytics-retention-daily",
  workflow: companyAnalyticsRetention,
  cadence: daily({ at: [2] }),
  timeZone: "UTC",
  input: {},
  overlapPolicy: "skip",
  enabled: true,
});

export default registerWorkflows({
  workflows: [companyAnalyticsRetention],
  triggers: [companyAnalyticsRetentionSchedule],
});
