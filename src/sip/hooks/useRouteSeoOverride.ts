// @ts-nocheck — imported SIP code, kept close to the source project.
import { useEffect } from "react";
import { useLocation } from "@/sip/router-shim";
import { supabase } from "@/sip/sb";
import { setPageSeo } from "@/sip/lib/seo";
import { splitLangFromPath } from "@/sip/lib/i18n";

type Override = {
  title: string | null;
  description: string | null;
  og_image_url: string | null;
};

/**
 * Looks up `route_seo_overrides` for the current path + active language and
 * applies it on top of whatever the page already set via setPageSeo. Falls
 * back to the English row when the active language has no override.
 *
 * Pass `fallback` so we still write the page's defaults if no override exists.
 */
export function useRouteSeoOverride(
  fallback?: Parameters<typeof setPageSeo>[0],
) {
  const location = useLocation();

  useEffect(() => {
    let cancelled = false;
    const { slug, rest } = splitLangFromPath(location.pathname);
    const path = rest || "/";
    const lang = slug || "en";

    (async () => {
      const { data } = await supabase
        .from("route_seo_overrides")
        .select("title, description, og_image_url, lang")
        .eq("path", path)
        .in("lang", [lang, "en"]);

      if (cancelled) return;

      const row =
        (data ?? []).find((r) => r.lang === lang) ??
        (data ?? []).find((r) => r.lang === "en");

      const merged: Parameters<typeof setPageSeo>[0] = {
        ...(fallback || {}),
        ...(row?.title ? { title: row.title } : {}),
        ...(row?.description ? { description: row.description } : {}),
        ...(row?.og_image_url ? { image: row.og_image_url } : {}),
      };
      setPageSeo(merged);
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);
}
