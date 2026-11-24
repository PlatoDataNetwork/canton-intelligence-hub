import { createFileRoute } from "@tanstack/react-router";
import { preflight } from "@/lib/public-api/core";
import { protectedGet } from "@/lib/public-api/guard";
import { listProjects } from "@/lib/public-api/data";

export const Route = createFileRoute("/api/public/v1/projects/")({
  server: {
    handlers: {
      OPTIONS: preflight,
      GET: protectedGet(({ url }) =>
        listProjects({
          category: url.searchParams.get("category")?.slice(0, 80),
          q: url.searchParams.get("q")?.slice(0, 120),
          page: Number(url.searchParams.get("page")) || 1,
          limit: Number(url.searchParams.get("limit")) || 50,
        }),
      ),
    },
  },
});
