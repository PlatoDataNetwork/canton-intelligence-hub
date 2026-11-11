import { createFileRoute } from "@tanstack/react-router";

import { handleMarketChat } from "@/lib/market-chat/handler.server";

export const Route = createFileRoute("/api/market-chat")({
  server: { handlers: { POST: ({ request }) => handleMarketChat(request) } },
});
