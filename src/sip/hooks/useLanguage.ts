// @ts-nocheck — imported SIP code, kept close to the source project.
import { useCallback, useMemo } from "react";
import { useLocation, useNavigate, useParams } from "@/sip/router-shim";
import {
  clearGTranslateCookies,
  DEFAULT_LANG,
  LANGUAGES,
  Language,
  LanguageCode,
  setGTranslateCookie,
  slugToCode,
  splitLangFromPath,
  withLang,
} from "@/sip/lib/i18n";

/**
 * Triggers Google Translate to switch the page language WITHOUT a reload by
 * driving the hidden <select class="goog-te-combo"> that the widget injects.
 * Returns true if the select was found and dispatched.
 */
const applyTranslationLive = (code: LanguageCode): boolean => {
  if (typeof document === "undefined") return false;
  const select = document.querySelector<HTMLSelectElement>("select.goog-te-combo");
  if (!select) return false;
  // Google Translate uses "" / "auto" to mean "restore to original language".
  select.value = code === "en" ? "" : code;
  select.dispatchEvent(new Event("change", { bubbles: true }));
  return true;
};

/**
 * Returns the active language (derived from the URL) and a setter that:
 *   1. updates the GTranslate cookie (so a refresh keeps the choice)
 *   2. updates the URL via React Router (no reload)
 *   3. triggers Google Translate live so the page swaps in place
 */
export const useLanguage = () => {
  const params = useParams<{ lang?: string }>();
  const location = useLocation();
  const navigate = useNavigate();

  const code: LanguageCode = useMemo(() => {
    if (params.lang) return slugToCode(params.lang);
    const { slug } = splitLangFromPath(location.pathname);
    return slugToCode(slug);
  }, [params.lang, location.pathname]);

  const language: Language =
    LANGUAGES.find((l) => l.code === code) ?? LANGUAGES[0];

  const setLanguage = useCallback(
    (next: LanguageCode) => {
      if (next === code) return;

      // Update the URL in-place (SPA navigation, no reload).
      const slug = LANGUAGES.find((l) => l.code === next)?.slug ?? "en";
      const target = withLang(location.pathname, slug) + location.search + location.hash;

      if (next === "en") {
        // Switching back to English: Google Translate cannot reliably "untranslate"
        // a page in place via the combo. Clear cookies and do a hard reload to
        // guarantee the original English content is shown.
        clearGTranslateCookies();
        setGTranslateCookie("en");
        window.location.assign(target);
        return;
      }

      // Persist for next visit / hard refresh.
      setGTranslateCookie(next);
      navigate(target, { replace: false });

      // Translate the live DOM. The Google select may not be ready yet
      // (e.g. the script is still loading) — retry briefly if so.
      if (!applyTranslationLive(next)) {
        let attempts = 0;
        const interval = window.setInterval(() => {
          attempts += 1;
          if (applyTranslationLive(next) || attempts > 20) {
            window.clearInterval(interval);
          }
        }, 150);
      }
    },
    [code, location.pathname, location.search, location.hash, navigate],
  );

  return { code, language, setLanguage, isDefault: code === DEFAULT_LANG };
};
