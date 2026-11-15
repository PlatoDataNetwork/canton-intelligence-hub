import { useEffect, useState } from "react";
import { Globe } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from "@/components/ui/dropdown-menu";

const L: [string, string][] = Object.entries({en:'English',fr:'Français',de:'Deutsch',es:'Español',it:'Italiano',pt:'Português',ru:'Русский','zh-CN':'中文',ja:'日本語',ko:'한국어',ar:'العربية',hi:'हिन्दी',ur:'اردو',tr:'Türkçe',nl:'Nederlands',pl:'Polski',sv:'Svenska',da:'Dansk',no:'Norsk',fi:'Suomi',el:'Ελληνικά',cs:'Čeština',ro:'Română',hu:'Magyar',uk:'Українська',iw:'עברית',fa:'فارسی',bn:'বাংলা',id:'Bahasa Indonesia',ms:'Bahasa Melayu',th:'ไทย',vi:'Tiếng Việt',tl:'Filipino','zh-TW':'繁體中文',sw:'Kiswahili'});

declare global { interface Window { gtranslateSettings?: unknown; doGTranslate?: (p: string) => void } }

export function LangMenu() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!document.querySelector(".gtranslate_wrapper")) {
      const w = document.createElement("div"); w.className = "gtranslate_wrapper"; document.body.appendChild(w);
      window.gtranslateSettings = { default_language: "en", languages: L.map(([c]) => c), wrapper_selector: ".gtranslate_wrapper" };
      const s = document.createElement("script"); s.src = "https://cdn.gtranslate.net/widgets/latest/dropdown.js"; s.defer = true; document.body.appendChild(s);
    }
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
    <div className="site-lang notranslate" translate="no">
      <DropdownMenu open={open} onOpenChange={setOpen}>
        <DropdownMenuTrigger asChild><Button variant="outline" size="icon" className="site-globe" aria-label="Change language" title="Change language"><Globe aria-hidden="true" /></Button></DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="max-h-80 overflow-y-auto">{L.map(([c,n]) => <DropdownMenuItem key={c} onSelect={() => apply(c)}>{n}</DropdownMenuItem>)}</DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
