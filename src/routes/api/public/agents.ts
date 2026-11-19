import { createFileRoute } from "@tanstack/react-router";

import { CORS, publicDb } from "@/lib/server/public-db";

// Lists the active agents (the row-level policy already filters to is_active).
export const Route = createFileRoute("/api/public/agents")({
  server: {
    handlers: {
      GET: async () => {
        const db = publicDb();
        const { data, error } = await db
          .from("agents")
          .select("agent_id,name,description,tools,model,created_at")
          .order("name");
        if (error) return Response.json({ error: "Agents are unavailable right now." }, { status: 502 });
        return Response.json({ agents: data ?? [] }, { headers: { ...CORS, "Cache-Control": "public, max-age=300" } });
      },
    },
  },
});
