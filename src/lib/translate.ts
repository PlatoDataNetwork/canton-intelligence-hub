/** Page translation via Google's website translator, switched in place (no reload) through its hidden language select. */
declare global { interface Window { google?: any; __ciGtInit?: () => void } }

export function currentLang(): string {
  if (typeof document === "undefined") return "en";
  const m = document.cookie.match(/(?:^|;\s*)googtrans=\/[^/]*\/([^;]+)/);
  return m?.[1] ? decodeURIComponent(m[1]) : "en";
}

export function ensureTranslator() {
  if (typeof document === "undefined" || document.getElementById("ci-gt-script")) return;
  const host = document.createElement("div");
  host.id = "ci_gt_el"; host.style.display = "none";
  document.body.appendChild(host);
  window.__ciGtInit = () => {
    try { new window.google.translate.TranslateElement({ pageLanguage: "en", autoDisplay: false }, "ci_gt_el"); } catch { /* ignore */ }
  };
  const s = document.createElement("script");
  s.id = "ci-gt-script";
  s.src = "https://translate.google.com/translate_a/element.js?cb=__ciGtInit";
  s.async = true;
  document.body.appendChild(s);
}

function writeCookie(v: string | null) {
  const host = location.hostname;
  for (const d of ["", host, "." + host.split(".").slice(-2).join(".")]) {
    const dom = d ? `;domain=${d}` : "";
    document.cookie = v ? `googtrans=${v};path=/${dom}` : `googtrans=;path=/;expires=Thu, 01 Jan 1970 00:00:00 GMT${dom}`;
  }
}

function pick(code: string, tries = 40) {
  const sel = document.querySelector<HTMLSelectElement>(".goog-te-combo");
  if (!sel || (code !== "en" && ![...sel.options].some((o) => o.value === code))) {
    if (tries > 0) setTimeout(() => pick(code, tries - 1), 150);
    return;
  }
  sel.value = code;
  sel.dispatchEvent(new Event("change"));
}

export function setLanguage(code: string) {
  const translated = /translated-(ltr|rtl)/.test(document.documentElement.className);
  if (code === currentLang() && !(code === "en" && translated)) return;
  if (code === "en") {
    // Google's select can't reliably restore the original text; clear every cookie variant and reload.
    writeCookie(null);
    document.cookie = "googtrans=/en/en;path=/";
    window.dispatchEvent(new CustomEvent("ci:lang", { detail: code }));
    location.reload();
    return;
  }
  writeCookie(`/en/${code}`);
  ensureTranslator();
  pick(code);
  window.dispatchEvent(new CustomEvent("ci:lang", { detail: code }));
}
