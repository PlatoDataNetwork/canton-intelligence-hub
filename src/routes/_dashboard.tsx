import { createFileRoute, notFound, Outlet } from "@tanstack/react-router";
import { AppShell } from "@/components/dashboard/AppShell";
import { checkPageAddress, type AddressStatus } from "@/lib/real-address/address.functions";

export const Route = createFileRoute("/_dashboard")({
  // /asset/<id>, /cip-media/<channel> and /developers/<id> render in the browser only, so their own loaders
  // never run on the server. This one does, after every redirect: a made-up address answers a real 404, while a
  // failed or slow lookup keeps today's page. In the browser it does nothing.
  loader: async ({ location }) => {
    if (typeof window !== "undefined") return;
    if (!/^\/(?:asset|cip-media|developers)\/[^/]+\/?$/.test(location.pathname)) return;
    const status = await checkPageAddress({ data: { path: location.pathname } }).catch((): AddressStatus => "error");
    if (status === "missing") throw notFound();
  },
  component: () => <AppShell><Outlet /></AppShell>,
});
