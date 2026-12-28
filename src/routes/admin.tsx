import { createFileRoute, Outlet } from "@tanstack/react-router";
import { AdminLayout } from "@/admin/AdminLayout";

/** Administrator area. The page opens in the browser only: the server never renders any of its data. */
export const Route = createFileRoute("/admin")({
  ssr: false,
  headers: () => ({ "X-Robots-Tag": "noindex, nofollow", "Cache-Control": "private, no-store" }),
  head: () => ({ meta: [{ title: "Admin · Canton Signals" }, { name: "robots", content: "noindex, nofollow" }, { name: "referrer", content: "same-origin" }] }),
  component: () => <AdminLayout><Outlet /></AdminLayout>,
});
