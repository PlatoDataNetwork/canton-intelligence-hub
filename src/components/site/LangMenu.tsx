import { useEffect, useRef, useState } from "react";

const L: [string, string][] = Object.entries({en:'English',fr:'Français',de:'Deutsch',es:'Español',it:'Italiano',pt:'Português',ru:'Русский','zh-CN':'中文',ja:'日本語',ko:'한국어',ar:'العربية',hi:'हिन्दी',ur:'اردو',tr:'Türkçe',nl:'Nederlands',pl:'Polski',sv:'Svenska',da:'Dansk',no:'Norsk',fi:'Suomi',el:'Ελληνικά',cs:'Čeština',ro:'Română',hu:'Magyar',uk:'Українська',iw:'עברית',fa:'فارسی',bn:'বাংলা',id:'Bahasa Indonesia',ms:'Bahasa Melayu',th:'ไทย',vi:'Tiếng Việt',tl:'Filipino','zh-TW':'繁體中文',sw:'Kiswahili'});

declare global { interface Window { gtranslateSettings?: unknown; doGTranslate?: (p: string) => void } }

export function LangMenu() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!document.querySelector(".gtranslate_wrapper")) {
      const w = document.createElement("div"); w.className = "gtranslate_wrapper"; document.body.appendChild(w);
      window.gtranslateSettings = { default_language: "en", languages: L.map(([c]) => c), wrapper_selector: ".gtranslate_wrapper" };
      const s = document.createElement("script"); s.src = "https://cdn.gtranslate.net/widgets/latest/dropdown.js"; s.defer = true; document.body.appendChild(s);
    }
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, []);
  const apply = (c: string) => {
    setOpen(false);
    const sel = document.querySelector<HTMLSelectElement>(".gtranslate_wrapper select");
    if (sel) {
      const op = [...sel.options].find((o) => o.value === c || o.value.split("|")[1] === c);
      if (op) sel.value = op.value;
      sel.dispatchEvent(new Event("change"));
    } else window.doGTranslate?.("en|" + c);
  };
  return (
    <div className="site-lang notranslate" translate="no" ref={ref}>
      <button type="button" className="site-globe" aria-label="Change language" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" /></svg>
      </button>
      {open && (
        <div className="site-lang-menu" role="menu">
          {L.map(([c, n]) => <button key={c} type="button" role="menuitem" onClick={() => apply(c)}>{n}</button>)}
        </div>
      )}
    </div>
  );
}
