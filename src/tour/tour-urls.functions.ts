import { createServerFn } from "@tanstack/react-start";
import SHOTS from "@/tour/tour-manifest.json";

// Public, read-only signing of the fixed tour manifest; callers cannot choose storage paths.
// The bucket stays private and destructive tour RPCs still require the editor password.
export const getTourUrls = createServerFn({ method: "GET" })
  .handler(async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const paths = (SHOTS as { src: string; thumb: string }[]).flatMap((s) => [s.src, s.thumb]).map((p) => p.replace(/^\/tour\//, ""));
    const { data: signed, error: signErr } = await supabaseAdmin.storage.from("tour").createSignedUrls(paths, 60 * 60 * 4);
    if (signErr || !signed) throw new Error("Tour images are unavailable right now.");
    const urls: Record<string, string> = {};
    for (const s of signed) if (s.path && s.signedUrl) urls[`/tour/${s.path}`] = s.signedUrl;
    return { ok: true as const, urls };
  });
