/** Page translation via Google's website translator: the googtrans cookie picks the language, the script applies it on load. */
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
  const doms = ["", host, "." + host.split(".").slice(-2).join(".")];
  for (const d of doms) {
    const dom = d ? `;domain=${d}` : "";
    document.cookie = v
      ? `googtrans=${v};path=/${dom}`
      : `googtrans=;path=/;expires=Thu, 01 Jan 1970 00:00:00 GMT${dom}`;
  }
}

export function setLanguage(code: string) {
  if (code === currentLang()) return;
  if (code === "en") writeCookie(null); else writeCookie(`/en/${code}`);
  location.reload();
}
