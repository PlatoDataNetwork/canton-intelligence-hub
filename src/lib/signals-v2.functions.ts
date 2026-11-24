import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { publicDb } from "@/lib/server/public-db";

export type V2Source = { name?: string; url: string; published_at?: string | null };
export type V2Article = { slug: string; title: string; summary: string; body: string; category: string; verification: string; impact: string; entities: string[]; sources: V2Source[]; published_at: string };
const COLS = "slug,title,summary,body,category,verification,impact,entities,sources,published_at";
const PAGE = 18;

export const listSignalsV2 = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ cat: z.string().max(60).optional(), q: z.string().max(100).optional(), v: z.string().max(30).optional(), impact: z.string().max(10).optional(), page: z.number().int().min(1).max(500).optional() }).parse(d ?? {}))
  .handler(async ({ data }) => {
    let q = publicDb().from("intel_articles").select(COLS, { count: "exact" }).eq("status", "published").not("body", "is", null).neq("body", "");
    if (data.cat) q = q.eq("category", data.cat);
    if (data.v) q = q.eq("verification", data.v);
    if (data.impact) q = q.eq("impact", data.impact);
    if (data.q) { const s = data.q.replace(/[%,()]/g, " "); q = q.or(`title.ilike.%${s}%,summary.ilike.%${s}%,body.ilike.%${s}%`); }
    const page = data.page ?? 1;
    const { data: rows, count, error } = await q.order("published_at", { ascending: false }).range((page - 1) * PAGE, page * PAGE - 1);
    if (error) throw new Error(error.message);
    const { data: feat } = await publicDb().from("intel_articles").select(COLS).eq("status", "published").not("body", "is", null).neq("body", "").eq("impact", "High").order("published_at", { ascending: false }).limit(3);
    return { items: (rows ?? []) as V2Article[], featured: (feat ?? []) as V2Article[], total: count ?? 0, pages: Math.max(1, Math.ceil((count ?? 0) / PAGE)) };
  });

export const getSignalV2 = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ slug: z.string().min(1).max(120) }).parse(d))
  .handler(async ({ data }) => {
    const { data: row } = await publicDb().from("intel_articles").select(COLS).eq("status", "published").eq("slug", data.slug).maybeSingle();
    if (!row || !String(row.body ?? "").trim()) return null;
    const a = row as V2Article;
    const { data: rel } = await publicDb().from("intel_articles").select("slug,title,published_at,category").eq("status", "published").not("body", "is", null).neq("body", "").eq("category", a.category).neq("slug", a.slug).order("published_at", { ascending: false }).limit(4);
    return { article: a, related: (rel ?? []) as Pick<V2Article, "slug" | "title" | "published_at" | "category">[] };
  });
