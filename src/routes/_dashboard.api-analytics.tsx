import { createFileRoute, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { TelemetryPage } from "@/apps/telemetry/TelemetryPage";
import { Failed, pageHead } from "@/apps/ui";
import { crmAccess } from "@/crm/access";

/** Signed-in accounts only, checked the same way as /crm. */
export const Route = createFileRoute("/_dashboard/api-analytics")({
  ssr: false,
  head: () => pageHead("API Telemetry — Canton Signals", "Internal V2 API usage and dataset freshness.", true),
  beforeLoad: async () => ({ access: await crmAccess() }),
  pendingComponent: () => <main className="ap"><p role="status" className="ap-note">Loading…</p></main>,
  errorComponent: GateError,
  component: Page,
});
function Page() { const { access } = Route.useRouteContext(); return <TelemetryPage access={access} />; }
function GateError({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  return <main className="ap"><h1>API Telemetry didn't open</h1><Failed retry={() => { void router.invalidate(); reset(); }}>{error instanceof Error ? error.message : "Try again in a moment."}</Failed></main>;
}
