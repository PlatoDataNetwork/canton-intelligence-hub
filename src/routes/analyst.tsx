/**
 * /analyst — the research console.
 *
 * This is a layout route and it is the only place `<Console>` is mounted. The landing page and a
 * thread are the same component in two states, so they must not be two route components: when they
 * were, opening the first question navigated from `/analyst` to `/analyst/<id>`, which unmounted the
 * console mid-request and threw away the search that was already running. The child routes below
 * carry the id and render nothing; this route stays mounted across that navigation.
 */
import { createFileRoute, Outlet, useNavigate, useParams } from "@tanstack/react-router";

import { Console } from "@/analyst/Console";
import { SiteHeader } from "@/analyst/SiteHeader";
import config from "@/dashboard.config";
import "@/analyst/analyst.css";

export const Route = createFileRoute("/analyst")({
  // The console reads localStorage for its threads and the chosen area, so it is a client page.
  ssr: false,
  head: () => ({
    meta: [
      { title: `Analyst · ${config.title}` },
      { name: "description", content: `Source-cited research on ${config.company.legal}.` },
      // A thread is the reader's own working note, and the prompt set is not a public index.
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Analyst,
});

function Analyst() {
  const navigate = useNavigate();
  // `strict: false` because this route serves both `/analyst` (no param) and `/analyst/<id>`.
  const params = useParams({ strict: false }) as { chatId?: string };
  return (
    <>
      <SiteHeader />
      <Console
        chatId={params.chatId ?? null}
        onOpen={(id) => void navigate({ to: "/analyst/$chatId", params: { chatId: id } })}
        onClose={() => void navigate({ to: "/analyst" })}
      />
      <Outlet />
    </>
  );
}
