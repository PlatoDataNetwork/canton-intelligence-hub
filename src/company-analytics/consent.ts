export const COMPANY_ANALYTICS_CONSENT_KEY = "canton-company-analytics-consent";
export const COMPANY_ANALYTICS_CONSENT_EVENT = "canton:company-analytics-consent";
export type CompanyAnalyticsConsent = "accepted" | "rejected" | null;

export function readCompanyAnalyticsConsent(): CompanyAnalyticsConsent {
  try {
    const value = localStorage.getItem(COMPANY_ANALYTICS_CONSENT_KEY);
    return value === "accepted" || value === "rejected" ? value : null;
  } catch {
    return null;
  }
}

export function saveCompanyAnalyticsConsent(value: Exclude<CompanyAnalyticsConsent, null>) {
  try { localStorage.setItem(COMPANY_ANALYTICS_CONSENT_KEY, value); } catch { /* storage unavailable */ }
  window.dispatchEvent(new CustomEvent(COMPANY_ANALYTICS_CONSENT_EVENT, { detail: value }));
}
