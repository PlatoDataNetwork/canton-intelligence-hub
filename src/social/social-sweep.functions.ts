import { createServerFn } from "@tanstack/react-start";
import type { XPost } from "@/xdata/x-data";

// External hosts (the Vercel custom domain) lack backend admin credentials; read the swept record
// from the Lovable host's public route instead of failing the lane. Mirrors x-data.functions.ts.
const UPSTREAM = "https://canton-signals.lovable.app/api/public/social-posts";

export type SweptBundle = {
  generatedAt: string;
  accounts: Array<{ handle: string; name?: string; avatar?: string; followers?: number; postCount?: number; fetchedAt: string }>;
  posts: Array<{ handle: string; post: XPost }>;
  covered: number; handles: number; totalReads: number; readToday: number; cap: number; estimatedSpendUsd: number;
};

export const getSocialSweep = createServerFn({ method: "GET" }).handler(async (): Promise<SweptBundle> => {
  if (!process.env["SUPABASE_SERVICE_ROLE_KEY"] || !process.env["SUPABASE_URL"]) {
    const r = await fetch(UPSTREAM, { signal: AbortSignal.timeout(20_000) });
    if (!r.ok) throw new Error(`Social posts unavailable (${r.status})`);
    return (await r.json()) as SweptBundle;
  }
  const { loadSweep, registryHandles } = await import("./social-sweep.server");
  const { sweptPosts, DAILY_CAP, estimatedSpend } = await import("./sweep-plan");
  const [state, handles] = await Promise.all([loadSweep(), registryHandles()]);
  return {
    generatedAt: new Date().toISOString(),
    accounts: Object.values(state.accounts).map((a) => ({
      handle: a.handle, name: a.name, avatar: a.avatar,
      followers: a.followers, postCount: a.postCount, fetchedAt: a.fetchedAt,
    })) as SweptBundle["accounts"],
    posts: sweptPosts(state),
    covered: Object.keys(state.accounts).length,
    handles: handles.length,
    totalReads: state.totalReads,
    readToday: state.readToday,
    cap: DAILY_CAP,
    estimatedSpendUsd: Number(estimatedSpend(state.totalReads).toFixed(2)),
  };
});
