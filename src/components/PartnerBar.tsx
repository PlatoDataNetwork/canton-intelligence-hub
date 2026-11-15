import { useEffect, useRef, useState } from "react";
import { sendCiCommand } from "@/lib/ci-frame";
import { Button } from "@/components/ui/button";

const LANGUAGES: Array<[string, string]> = [
  ["en", "English"],
  ["fr", "Français"],
  ["de", "Deutsch"],
  ["es", "Español"],
  ["it", "Italiano"],
  ["pt", "Português"],
  ["ru", "Русский"],
  ["zh-CN", "中文"],
  ["ja", "日本語"],
  ["ko", "한국어"],
  ["ar", "العربية"],
  ["hi", "हिन्दī"],
  ["ur", "اردو"],
  ["tr", "Türkçe"],
  ["nl", "Nederlands"],
  ["pl", "Polski"],
  ["sv", "Svenska"],
  ["da", "Dansk"],
  ["no", "Norsk"],
  ["fi", "Suomi"],
  ["el", "Ελληνικά"],
  ["cs", "Čeština"],
  ["ro", "Română"],
  ["hu", "Magyar"],
  ["uk", "Українська"],
  ["iw", "עברית"],
  ["fa", "فارسی"],
  ["bn", "বাংলā"],
  ["id", "Bahasa Indonesia"],
  ["ms", "Bahasa Melayu"],
  ["th", "ไทย"],
  ["vi", "Tiếng Việt"],
  ["tl", "Filipino"],
  ["zh-TW", "繁體中文"],
  ["sw", "Kiswahili"],
];

const CSS = `
.partner-bar{background:#0a0a0a;border-bottom:1px solid #232327;color-scheme:dark;zoom:var(--z,1)}
.partner-bar .pb-in{display:flex;align-items:center;gap:14px;height:52px;padding:0 24px;padding-right:max(24px,calc((100% - 1672px)/2 + 24px));margin:0 auto}
.partner-bar.sb-collapsed .pb-in{padding-right:max(24px,calc((100% - 1440px)/2 + 24px))}
.partner-bar a{display:inline-flex;align-items:center;border-radius:6px;outline-offset:4px}
.partner-bar a:focus-visible{outline:2px solid #e6ff6a}
.partner-bar img{display:block;height:25px;width:auto}
.pb-spacer{flex:1}
.pb-agent{display:inline-flex;align-items:center;gap:8px;height:34px;flex:none;padding:0 14px;border:1px solid #2e2e34;border-radius:999px;background:#111113;color:#f2f2f3;font:500 11px Helvetica,Arial,sans-serif;letter-spacing:.14em;text-transform:uppercase;cursor:pointer}
.pb-agent:hover{border-color:#e6ff6a}
.pb-agent i{width:7px;height:7px;border-radius:50%;background:oklch(0.78 0.2 150)}
.pb-search{display:flex;align-items:center;gap:8px;flex:0 1 340px;min-width:0;height:34px;padding:0 12px;border:1px solid #2e2e34;border-radius:8px;background:#111113;color:#7d7d86}
.pb-search:focus-within{border-color:#e6ff6a}
.pb-search svg{width:14px;height:14px;flex:none}
.pb-search input{flex:1;min-width:0;background:none;border:0;outline:0;color:#f2f2f3;font:inherit;font-size:13px}
.pb-btn{display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;flex:none;border:1px solid #2e2e34;border-radius:8px;background:#111113;color:#b4b4ba;cursor:pointer;padding:0}
.pb-btn:hover{border-color:#e6ff6a;color:#f2f2f3}
.pb-btn:focus-visible{outline:2px solid #e6ff6a;outline-offset:2px}
.pb-btn svg{width:15px;height:15px}
.pb-group{display:flex;align-items:center;gap:10px}
.pb-lang{position:relative}
.pb-lang-menu{position:absolute;right:0;top:42px;z-index:30;display:grid;min-width:170px;max-height:360px;overflow:auto;padding:6px;background:#111113;border:1px solid #2e2e34;border-radius:10px;box-shadow:0 10px 30px rgba(0,0,0,.35)}
.pb-lang-menu button{background:none;border:0;text-align:left;padding:7px 10px;border-radius:6px;color:#b4b4ba;cursor:pointer;font-size:12.5px;white-space:nowrap}
.pb-lang-menu button:hover{background:#17171a;color:#f2f2f3}
.pb-logo-light{display:none!important}
html[data-theme=light] .pb-logo-light{display:block!important}
html[data-theme=light] .pb-logo-dark{display:none!important}
html[data-theme=light] .partner-bar{background:#fff;border-bottom-color:#e2e2dc;color-scheme:light}
html[data-theme=light] .pb-agent,html[data-theme=light] .pb-btn,html[data-theme=light] .pb-search,html[data-theme=light] .pb-lang-menu{background:#f6f6f2;border-color:#d2d2ca;color:#4a4a52}
html[data-theme=light] .pb-agent,html[data-theme=light] .pb-search input{color:#141416}
html[data-theme=light] .pb-agent:hover,html[data-theme=light] .pb-btn:hover,html[data-theme=light] .pb-search:focus-within{border-color:#8fa300;color:#141416}
html[data-theme=light] .pb-lang-menu button{color:#4a4a52}
html[data-theme=light] .pb-lang-menu button:hover{background:#efefea;color:#141416}
@media (max-width:900px){
  .partner-bar .pb-in,.partner-bar.sb-collapsed .pb-in{padding-inline:16px}
}
@media (max-width:640px){
  .partner-bar .pb-in{height:44px;gap:10px}
  .partner-bar img{height:20px}
  .pb-btn{width:30px;height:30px}
  .pb-lang-menu{top:38px}
  .pb-search{height:30px;padding:0 9px;flex-basis:auto}
  .partner-bar img{max-width:110px}
}
@media print{.partner-bar{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
`;

const SidebarIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <path d="M9 4v16" />
  </svg>
);

const GlobeIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
  </svg>
);

const SunIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </svg>
);

const MoonIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
    <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
  </svg>
);

/** Global header: brand on the left, menu / language / theme controls on the right. */
export function PartnerBar() {
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [langOpen, setLangOpen] = useState(false);
  const [sideHidden, setSideHidden] = useState(false);
  const langRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const stored = localStorage.getItem("ci-theme");
      if (stored === "light" || stored === "dark") { setTheme(stored); document.documentElement.setAttribute("data-theme", stored); }
      setSideHidden(localStorage.getItem("ci-side") === "1");
    } catch {
      /* storage unavailable */
    }
  }, []);

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (langRef.current && !langRef.current.contains(e.target as Node)) setLangOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setLangOpen(false);
      sendCiCommand({ type: "ci:cmd", cmd: "close-drawer" });
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const toggleSidebar = () => {
    setSideHidden((hidden) => !hidden);
    sendCiCommand({ type: "ci:cmd", cmd: "sidebar" });
  };

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    try {
      localStorage.setItem("ci-theme", next);
    } catch {
      /* storage unavailable */
    }
    sendCiCommand({ type: "ci:cmd", cmd: "theme", theme: next });
  };

  const pickLanguage = (code: string) => {
    setLangOpen(false);
    sendCiCommand({ type: "ci:cmd", cmd: "lang", code });
  };

  return (
    <div
      className={`partner-bar notranslate${sideHidden ? " sb-collapsed" : ""}`}
      translate="no"
    >
      <style>{CSS}</style>
      <div className="pb-in">
        <Button
          variant="ghost"
          size="icon"
          className="pb-btn pb-menu-toggle"
          type="button"
          data-ci="sidebar"
          aria-label="Show or hide the menu"
          onClick={toggleSidebar}
        >
          <span className="pb-sidebar-icon">{SidebarIcon}</span>
          <svg className="pb-hamburger-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
        </Button>
        <a
          href="/"
          aria-label="Infiniti Signals — home"
        >
          <img
            className="pb-logo-dark"
            src="/partners/infiniti-signals.svg"
            alt="Infiniti Signals"
            width={174}
            height={25}
          />
          <img
            className="pb-logo-light"
            src="/partners/infiniti-signals-light.svg"
            alt=""
            aria-hidden="true"
            width={174}
            height={25}
          />
        </a>
        <span className="pb-spacer" />
        <form
          className="pb-search"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            const q = new FormData(e.currentTarget).get("q");
            sendCiCommand({ type: "ci:cmd", cmd: "search", q: String(q ?? "").trim() });
          }}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input name="q" type="search" placeholder="Search" aria-label="Search the dashboard" />
        </form>
        <button type="button" className="pb-agent" data-ow-agent="" aria-haspopup="dialog" aria-expanded="false" title="Ask the Canton Agent">Agent <i aria-hidden="true" /></button>
        <div className="pb-group">
          <div className="pb-lang" ref={langRef}>
            <button
              className="pb-btn"
              type="button"
              data-ci="lang"
              aria-label="Choose language"
              aria-expanded={langOpen}
              onClick={() => setLangOpen((open) => !open)}
            >
              {GlobeIcon}
            </button>
            {langOpen && (
              <div className="pb-lang-menu">
                {LANGUAGES.map(([code, label]) => (
                  <button key={code} type="button" onClick={() => pickLanguage(code)}>
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>
          <button
            className="pb-btn"
            type="button"
            data-ci="theme"
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            onClick={toggleTheme}
          >
            {theme === "dark" ? SunIcon : MoonIcon}
          </button>
        </div>
      </div>
    </div>
  );
}
