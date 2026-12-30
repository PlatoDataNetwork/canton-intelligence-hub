/**
 * Leaves the dashboard for the sign-in page with a fresh page load: it drops everything the CRM held in memory and
 * stops the dashboard's older scripts, which fail once their page is gone.
 */
export const leaveToSignIn = (next?: string) =>
  window.location.replace(next ? `/auth?next=${encodeURIComponent(next)}` : "/auth");
