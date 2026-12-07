export type AttributionConfidence = "verified_network" | "organization_hint" | "unattributed";
export type AnalyticsEventType = "page_view" | "download" | "outbound_click";

export type AnalyticsEvent = {
  id: string;
  session_key: string;
  network_prefix: string;
  event_type: AnalyticsEventType;
  path: string;
  target: string | null;
  referrer_host: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  company_slug: string | null;
  attribution_confidence: AttributionConfidence;
  organization: string | null;
  asn: number | null;
  occurred_at: string;
  expires_at: string;
};

export type CompanyNetwork = {
  id: string;
  company_slug: string;
  cidr: string;
  label: string;
  source: string;
  notes: string | null;
  active: boolean;
  verified_at: string;
  created_at: string;
};

export type CompanyIntelligenceData = {
  generatedAt: string;
  retentionDays: 30;
  events: AnalyticsEvent[];
  networks: CompanyNetwork[];
};

export type RegistryCompany = {
  id: string;
  name: string;
  website?: string | null;
  domain?: string | null;
  categories?: string[];
  tagline?: { text?: string } | string | null;
  facts?: Record<string, { value?: string }>;
};

export type CompanySummary = {
  slug: string;
  events: number;
  pageViews: number;
  sessions: Set<string>;
  verified: boolean;
  firstSeen: string;
  lastSeen: string;
  sources: Set<string>;
  paths: Set<string>;
};
