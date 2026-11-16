import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { feedSlug } from "@/lib/feed-slug";

/* Finds one public feed story by its slug on the server, so story pages don't download the whole feed. */
type Item = { id: string; url: string; title: string; description: string | null; host: string | null; source_type: string; published_at: string | null; fetched_at: string | null };
const COLS = "id,url,title,description,host,source_type,published_at,fetched_at";

export const Route = createFileRoute("/api/public/feed-story")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const slug = (new URL(request.url).searchParams.get("slug") || "").slice(0, 200);
        if (!slug) return Response.json({ item: null }, { status: 400 });
        const key = process.env["SUPABASE_PUBLISHABLE_KEY"] || import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
        const url = process.env["SUPABASE_URL"] || import.meta.env["VITE_SUPABASE_URL"];
        const db = createClient(url, key, {
          auth: { persistSession: false },
          global: { fetch: (input, init) => { const h = new Headers(init?.headers); if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization"); h.set("apikey", key); return fetch(input, { ...init, headers: h }); } },
        });
        const all: { id: string; title: string | null; url?: string; n?: Item }[] = [];
        for (let from = 0; from < 10000; from += 1000) {
          const page = await db.from("feed_items").select("id,title").order("published_at", { ascending: false, nullsFirst: false }).order("id").range(from, from + 999);
          if (page.error) return Response.json({ error: "Feed is unavailable right now." }, { status: 502 });
          all.push(...((page.data ?? []) as { id: string; title: string | null }[]));
          if ((page.data ?? []).length < 1000) break;
        }
        // Official registry news is listed in the feed but not stored with synced stories.
        try {
          const r = await fetch(new URL("/canton/data/registry.json", request.url));
          if (r.ok) {
            const R = (await r.json()) as { news?: { url: string; title: string; published?: string; fetched_at?: string }[] };
            for (const n of R.news || []) {
              let host: string | null = null; try { host = new URL(n.url).hostname.replace(/^www\./, ""); } catch { /* ignore */ }
              all.push({ id: n.url, title: n.title, n: { id: n.url, url: n.url, title: n.title, description: null, host, source_type: "site", published_at: n.published || null, fetched_at: n.fetched_at || null } });
            }
          }
        } catch { /* registry optional */ }
        const slugs = all.map((i) => feedSlug(i.title || ""));
        let k = slugs.indexOf(slug);
        // Older shared links (e.g. Muse social posts) used shorter slugs; match them by prefix.
        if (k < 0 && slug.length >= 30) k = slugs.findIndex((x) => x.startsWith(slug));
        const hit = k >= 0 ? all[k] : null;
        let item: Item | null = hit?.n ?? null;
        if (hit && !hit.n) {
          const one = await db.from("feed_items").select(COLS).eq("id", hit.id).maybeSingle();
          item = (one.data as Item | null) ?? null;
        }
        return Response.json({ item }, { headers: { "Cache-Control": "public, max-age=300", "Access-Control-Allow-Origin": "*" } });
      },
    },
  },
});
