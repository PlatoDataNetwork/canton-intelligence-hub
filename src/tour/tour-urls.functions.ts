import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import SHOTS from "@/tour/tour-manifest.json";

// Tour screenshots live in the private "tour" bucket. Short-lived links are handed out only after the
// shared tour password is confirmed by the backend, so the images cannot be fetched without it.
export const getTourUrls = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ pass: z.string().min(1).max(200) }).parse(d))
  .handler(async ({ data }) => {
    const { createClient } = await import("@supabase/supabase-js");
    const url = process.env["SUPABASE_URL"] || import.meta.env["VITE_SUPABASE_URL"];
    const key = process.env["SUPABASE_PUBLISHABLE_KEY"] || import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
    const pub = createClient(url as string, key as string, { auth: { persistSession: false } });
    const { data: ok, error } = await pub.rpc("tour_check", { _pass: data.pass });
    if (error || ok !== true) return { ok: false as const, urls: {} as Record<string, string> };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const paths = (SHOTS as { src: string; thumb: string }[]).flatMap((s) => [s.src, s.thumb]).map((p) => p.replace(/^\/tour\//, ""));
    const { data: signed, error: signErr } = await supabaseAdmin.storage.from("tour").createSignedUrls(paths, 60 * 60 * 4);
    if (signErr || !signed) throw new Error("Tour images are unavailable right now.");
    const urls: Record<string, string> = {};
    for (const s of signed) if (s.path && s.signedUrl) urls[`/tour/${s.path}`] = s.signedUrl;
    return { ok: true as const, urls };
  });
