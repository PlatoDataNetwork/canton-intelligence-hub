import { createFileRoute } from "@tanstack/react-router";
import { ResetPassword } from "@/admin/ResetPassword";

/** Outside the administrator layout: the visitor is not signed in as an administrator yet. */
export const Route = createFileRoute("/admin_/reset-password")({
  ssr: false,
  headers: () => ({ "X-Robots-Tag": "noindex, nofollow", "Cache-Control": "private, no-store" }),
  head: () => ({ meta: [{ title: "Set a new password · Canton Signals" }, { name: "robots", content: "noindex, nofollow" }, { name: "referrer", content: "no-referrer" }] }),
  component: ResetPassword,
});
