/* Page translation through Google Translate, with Google's own widget, banner and tooltips hidden (see
   dash.css "translation"). The header shows our own language picker. Google's script loads only after a
   viewer picks a language (or arrives with the googtrans cookie from an earlier pick), so nothing is sent
   to Google until someone asks for a translation. */
import { useEffect, useState } from "react";

/** Languages offered in the picker; `config.languages` can replace the list. */
export const LANGUAGES: [string, string][] = [
  ["en", "English"],
  ["es", "Español"],
  ["fr", "Français"],
  ["de", "Deutsch"],
  ["pt", "Português"],
  ["it", "Italiano"],
  ["nl", "Nederlands"],
  ["ru", "Русский"],
  ["tr", "Türkçe"],
  ["ar", "العربية"],
  ["ur", "اردو"],
  ["hi", "हिन्दी"],
  ["zh-CN", "中文"],
  ["ja", "日本語"],
  ["ko", "한국어"],
];

declare global {
  interface Window {
    googleTranslateElementInit?: () => void;
    google?: {
      translate?: {
        TranslateElement: new (o: Record<string, unknown>, id: string) => unknown;
      };
    };
  }
}

/* Google Translate replaces text nodes with <font> wrappers, which makes React's later DOM updates
   throw ("removeChild: the node is not a child"). Tolerate that, as the React issue #11538 workaround does. */
if (
  typeof Node === "function" &&
  Node.prototype &&
  !(Node.prototype as { __gtSafe?: boolean }).__gtSafe
) {
  const remove = Node.prototype.removeChild;
  Node.prototype.removeChild = function <T extends Node>(this: Node, child: T): T {
    if (child.parentNode !== this) return child;
    return remove.call(this, child) as T;
  };
  const insert = Node.prototype.insertBefore;
  Node.prototype.insertBefore = function <T extends Node>(
    this: Node,
    node: T,
    ref: Node | null,
  ): T {
    if (ref && ref.parentNode !== this) return node;
    return insert.call(this, node, ref) as T;
  };
  (Node.prototype as { __gtSafe?: boolean }).__gtSafe = true;
}

const COOKIE = "googtrans";

/** The language picked earlier: Google keeps it in the googtrans cookie as "/en/<code>". */
function current(): string {
  const m = document.cookie.match(/(?:^|;\s*)googtrans=\/[^/;]*\/([^;]+)/);
  return m ? decodeURIComponent(m[1]!) : "en";
}

function setCookie(code: string | null) {
  const host = location.hostname;
  const domains = ["", host, "." + host.split(".").slice(-2).join(".")];
  for (const d of domains) {
    const dom = d && d !== "localhost" ? `; domain=${d}` : "";
    document.cookie = code
      ? `${COOKIE}=/en/${code}; path=/${dom}`
      : `${COOKIE}=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT${dom}`;
  }
}

let loading = false;
function loadGoogle(codes: string[]) {
  if (loading || window.google?.translate) return;
  loading = true;
  if (!document.getElementById("gt-el")) {
    const el = document.createElement("div");
    el.id = "gt-el";
    el.setAttribute("aria-hidden", "true");
    document.body.appendChild(el);
  }
  window.googleTranslateElementInit = () => {
    new window.google!.translate!.TranslateElement(
      { pageLanguage: "en", autoDisplay: false, includedLanguages: codes.join(",") },
      "gt-el",
    );
  };
  const s = document.createElement("script");
  s.src = "https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit";
  s.async = true;
  document.head.appendChild(s);
}

/** Point Google's hidden combo at a language, waiting for it to exist after the script loads. */
function apply(code: string, tries = 40) {
  const combo = document.querySelector<HTMLSelectElement>("select.goog-te-combo");
  if (combo && combo.options.length > 1) {
    combo.value = code;
    combo.dispatchEvent(new Event("change"));
    return;
  }
  if (tries > 0) setTimeout(() => apply(code, tries - 1), 150);
}

export function LanguagePicker({ languages = LANGUAGES }: { languages?: [string, string][] }) {
  const [lang, setLang] = useState("en");
  const codes = languages.map((l) => l[0]).filter((c) => c !== "en");

  useEffect(() => {
    const c = current();
    setLang(c);
    // A language picked on an earlier visit: Google reads the cookie and translates on load.
    if (c !== "en") loadGoogle(codes);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pick = (code: string) => {
    setLang(code);
    if (code === "en") {
      // Google has no clean "back to the original" call once its banner is hidden: clear and reload.
      setCookie(null);
      location.reload();
      return;
    }
    setCookie(code);
    loadGoogle(codes);
    apply(code);
  };

  return (
    <label
      className="lang notranslate"
      translate="no"
      title={`Translate this page · ${languages.find((l) => l[0] === lang)?.[1] ?? "English"}`}
    >
      <svg
        viewBox="0 0 16 16"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
      >
        <circle cx="8" cy="8" r="6.3" />
        <path d="M1.7 8h12.6M8 1.7c1.8 1.9 2.6 4 2.6 6.3S9.8 12.4 8 14.3M8 1.7C6.2 3.6 5.4 5.7 5.4 8s.8 4.4 2.6 6.3" />
      </svg>
      <select value={lang} onChange={(e) => pick(e.target.value)} aria-label="Translate this page">
        {languages.map(([c, l]) => (
          <option key={c} value={c}>
            {l}
          </option>
        ))}
      </select>
    </label>
  );
}
