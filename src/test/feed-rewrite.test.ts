import { beforeEach, describe, expect, it, vi } from "vitest";
import { memoryDb, resetDb, stateOf, table, type Row } from "./memory-db";

const env = vi.hoisted(() => ({ reads: [] as string[], failItems: false }));
vi.mock("@/integrations/supabase/client.server", async () => {
  const { memoryDb } = await import("./memory-db");
  return { supabaseAdmin: { from: (name: string) => {
    const q = memoryDb.from(name);
    const select = q["select"];
    q["select"] = (cols: string) => { env.reads.push(`${name}:${cols}`); if (name === "feed_items" && env.failItems) throw new Error("candidate query failed"); return select(cols); };
    return q;
  } } };
});
vi.mock("@/lib/server/ai-gateway", () => ({ aiGateway: () => null }));

import { retitleBatch, runRewriteBatch } from "@/research/rewrite.server";

const request = new Request("https://example.test/api/public/feed-rewrite");
const DAY = 86_400_000;
const item = (id: string, over: Row = {}) => table("feed_items").push({ id, url: `https://example.com/news/${id}`, host: "example.com", title: "Bitcoin slides as traders await inflation data", description: "", project_ids: [], source_type: "web", published_at: new Date(Date.now() - 3_600_000).toISOString(), meta: {}, ...over });

describe("feed rewrite backlog", () => {
  beforeEach(() => { resetDb(); env.reads = []; env.failItems = false; });

  it("reads only recent web and news stories, and no stored article when nothing passes the gate", async () => {
    item("off");
    item("old", { title: "Canton Network validators approve an upgrade", published_at: new Date(Date.now() - 20 * DAY).toISOString() });
    item("git", { title: "Canton Network repository released v3", source_type: "github" });
    item("brief", { title: "Canton Network briefing for today", source_type: "muse" });
    const result = await runRewriteBatch(request);
    expect(result).toMatchObject({ ok: 0, failed: 0, remaining: 0, heldByReason: { "not about the network or a Registry company": 1 } });
    expect(env.reads.filter((r) => r.startsWith("feed_articles:url,status"))).toEqual([]);
    expect(env.reads.filter((r) => r.startsWith("feed_items"))).toHaveLength(2); // candidates, then one page of headline repair
  });

  it("looks up stored articles only for stories that pass the gate, and skips finished and given-up ones", async () => {
    for (const id of ["done", "dead", "open"]) item(id, { title: `Canton Network validators approve upgrade ${id}`, host: `${id}.com`, url: `https://${id}.com/news/1` });
    table("feed_articles").push({ url: "https://done.com/news/1", status: "ok", attempts: 1, article: {} }, { url: "https://dead.com/news/1", status: "failed", attempts: 3, article: {} });
    for (let i = 0; i < 30; i++) table("feed_articles").push({ url: `https://other.com/${i}`, status: "ok", attempts: 1, article: {} });
    expect(await runRewriteBatch(request)).toMatchObject({ ok: 0, failed: 1, remaining: 0 }); // one eligible story; the AI is not configured here
    expect(table("feed_articles").find((r) => r["url"] === "https://open.com/news/1")).toMatchObject({ status: "failed", attempts: 1 });
  });

  it("releases the batch lock and records the run when candidate selection fails", async () => {
    env.failItems = true;
    await expect(runRewriteBatch(request)).rejects.toThrow("candidate query failed");
    expect(stateOf("rewrite")).toMatchObject({ lockUntil: 0, lastResult: { error: "run ended early" } });
  });

  it("skips the batch and the headline retitles while the pause flag is set", async () => {
    const paused = "Paused on request by the owner on 2026-12-10";
    await memoryDb.from("feed_sync_state")["upsert"]({ key: "rewrite", value: { pausedReason: paused } });
    await expect(runRewriteBatch(request, {})).resolves.toEqual({ skipped: "paused", reason: paused });
    await expect(retitleBatch(request, 5)).resolves.toMatchObject({ retitled: 0, skipped: "paused" });
    expect(stateOf("rewrite")).toEqual({ pausedReason: paused });
  });
});
