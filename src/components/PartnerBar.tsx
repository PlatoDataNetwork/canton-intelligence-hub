import { useEffect, useState } from "react";
import { sendCiCommand } from "@/lib/ci-frame";
import { useTheme } from "@/hooks/use-theme";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { IconButton } from "@/components/foundation/controls";
import "./shell.css";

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
  const { theme } = useTheme();
  const [langOpen, setLangOpen] = useState(false);
  const [sideHidden, setSideHidden] = useState(false);


  useEffect(() => {
    try {
      setSideHidden(localStorage.getItem("ci-side") === "1");
    } catch {
      /* storage unavailable */
    }
  }, []);

  const toggleSidebar = () => {
    setSideHidden((hidden) => !hidden);
    sendCiCommand({ type: "ci:cmd", cmd: "sidebar" });
  };

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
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
      <div className="pb-in">
        <IconButton label="Show or hide the menu"
          className="pb-btn"
          type="button"
          data-ci="sidebar"
          aria-label="Show or hide the menu"
          onClick={toggleSidebar}
        >
          {SidebarIcon}
        </IconButton>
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
        <Button variant="outline" type="button" className="pb-agent" data-ow-agent="" aria-haspopup="dialog" aria-expanded="false" title="Ask the Canton Agent">Ask CIP <i aria-hidden="true" /></Button>
        <div className="pb-group">
          <DropdownMenu open={langOpen} onOpenChange={setLangOpen}>
            <DropdownMenuTrigger asChild><Button variant="outline" size="icon" className="pb-btn" aria-label="Choose language" title="Choose language">{GlobeIcon}</Button></DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="max-h-80 overflow-y-auto">
              {LANGUAGES.map(([code, label]) => <DropdownMenuItem key={code} onSelect={() => pickLanguage(code)}>{label}</DropdownMenuItem>)}
            </DropdownMenuContent>
          </DropdownMenu>
          <IconButton label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            className="pb-btn"
            type="button"
            data-ci="theme"
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            onClick={toggleTheme}
          >
            {theme === "dark" ? SunIcon : MoonIcon}
          </IconButton>
        </div>
      </div>
    </div>
  );
}
