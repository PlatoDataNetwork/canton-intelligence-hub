import { useEffect } from "react";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { AuthPage } from "@/auth/AuthPage";
import { AuthShell } from "@/auth/AuthShell";
import { readLink } from "@/auth/messages";
import { supabase } from "@/integrations/supabase/client";
import { CRM_HOME, safeNext } from "@/lib/safe-next";

/** The router hands back the raw address values too, so a refused `next` is refused again where it is used. */
const target = (next: unknown) => safeNext(next) ?? CRM_HOME;

/** Sign-in for the CRM. Browser only, not in the menu or the sitemap. */
export const Route = createFileRoute("/auth")({
  ssr: false,
  validateSearch: (s: Record<string, unknown>): { next?: string; step?: "forgot" } => {
    const next = safeNext(s["next"]);
    return { ...(next ? { next } : {}), ...(s["step"] === "forgot" ? { step: "forgot" as const } : {}) };
  },
  head: () => ({
    meta: [{ title: "Sign in · Canton Signals" }, { name: "robots", content: "noindex, nofollow" }],
  }),
  beforeLoad: async () => {
    const { problem } = readLink(window.location.hash);
    const { data } = await supabase.auth.getSession();
    return { problem, signedIn: !!data.session };
  },
  component: SignInPage,
});

function SignInPage() {
  const search = Route.useSearch();
  const next = target(search.next);
  const { problem, signedIn } = Route.useRouteContext();
  const router = useRouter();
  useEffect(() => {
    if (signedIn) router.history.replace(next);
  }, [signedIn, next, router]);
  if (signedIn)
    return (
      <AuthShell>
        <p role="status">Signing you in…</p>
      </AuthShell>
    );
  return (
    <AuthPage
      next={next}
      notice={problem}
      start={search.step === "forgot" ? "forgot" : "email"}
      onSignedIn={() => router.history.replace(next)}
    />
  );
}
