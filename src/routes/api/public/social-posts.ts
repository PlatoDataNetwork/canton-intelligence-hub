import { createFileRoute } from "@tanstack/react-router";

// Read-only view of the rotating directory sweep, so external hosts without backend admin
// credentials can show the Social Pulse stream. Reads only; it never triggers a billed X call.
export const Route = createFileRoute("/api/public/social-posts")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const { loadSweep, registryHandles } = await import("@/social/social-sweep.server");
          const { sweptPosts, DAILY_CAP, estimatedSpend } = await import("@/social/sweep-plan");
          const [state, handles] = await Promise.all([loadSweep(), registryHandles()]);
          return Response.json({
            generatedAt: new Date().toISOString(),
            accounts: Object.values(state.accounts).map((a) => ({
              handle: a.handle, name: a.name, avatar: a.avatar,
              followers: a.followers, postCount: a.postCount, fetchedAt: a.fetchedAt,
            })),
            posts: sweptPosts(state),
            covered: Object.keys(state.accounts).length,
            // The rotation reaches registry COMPANY handles only; developer accounts are not read.
            handles: handles.length,
            totalReads: state.totalReads,
            readToday: state.readToday,
            cap: DAILY_CAP,
            estimatedSpendUsd: Number(estimatedSpend(state.totalReads).toFixed(2)),
          }, { headers: { "Cache-Control": "public, max-age=300" } });
        } catch (error) {
          console.error(`Social posts read failed: ${error instanceof Error ? error.message : error}`);
          return Response.json({ error: "Social posts unavailable" }, { status: 500 });
        }
      },
    },
  },
});
