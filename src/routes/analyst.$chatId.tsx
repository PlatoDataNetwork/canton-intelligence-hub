/**
 * /analyst/<uuid> — one research thread.
 *
 * The id in the URL is the chat, so a thread is a link: it can be sent to someone, reopened from
 * History, or kept in a tab. The thread itself lives in the reader's own browser, and the parent
 * route reads this param to open it.
 */
import { createFileRoute } from "@tanstack/react-router";
import config from "@/dashboard.config";

export const Route = createFileRoute("/analyst/$chatId")({
  head: () => ({ meta: [
    { title: `Analyst Conversation · ${config.title}` },
    { name: "description", content: `A saved, source-cited research conversation about ${config.company.legal}.` },
    { property: "og:title", content: `Analyst Conversation · ${config.title}` },
    { property: "og:description", content: `A saved, source-cited research conversation about ${config.company.legal}.` },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: () => null,
});
