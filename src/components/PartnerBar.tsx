import { useEffect, useRef, useState } from "react";
import { sendCiCommand } from "@/lib/ci-frame";
import { Button } from "@/components/ui/button";
import { BrandMark } from "@/components/BrandMark";
import { HeaderVoucher } from "@/components/dashboard/VoucherOrb";
import { supabase } from "@/integrations/supabase/client";
import { currentLang, ensureTranslator, setLanguage } from "@/lib/translate";
import { LANGUAGES } from "@/lib/languages";
import { HeaderSearch } from "@/components/site/HeaderSearch";
import { IntroVideoOverlay } from "@/components/site/IntroVideo";
import { SignalsIcon, IndexIcon, ShowcaseIcon, RegistryIcon, MediaIcon } from "@/components/site/header-icons";
import { MOBILE_HEADER_ACTIONS } from "@/components/mobile/mobile-navigation";

const CSS = `
.partner-bar{position:relative;z-index:70;background:var(--cardano-navy);border-bottom:1px solid var(--cardano-line);color-scheme:dark;zoom:var(--z,1)}
.partner-bar .pb-in{display:flex;align-items:center;gap:14px;height:52px;padding:0 max(24px,calc((100% - 1672px)/2 + 24px)) 0 17px;margin:0 auto}
.partner-bar.sb-collapsed .pb-in{padding-right:max(24px,calc((100% - 1440px)/2 + 24px))}
.partner-bar a{display:inline-flex;align-items:center;border-radius:6px;outline-offset:4px}
.partner-bar a:focus-visible{outline:2px solid #e6ff6a}
.partner-bar img{display:block;height:25px;width:auto}
.partner-bar .brand-name b{color:#fff}
.partner-bar .brand-name i{color:#9e9e9e}
.pb-spacer{flex:1}
.pb-agent{display:inline-flex;align-items:center;gap:8px;height:34px;flex:none;padding:0 14px;border:1px solid var(--cardano-line);border-radius:999px;background:var(--cardano-panel);color:var(--cardano-ink);font:500 11px Inter,system-ui,sans-serif;letter-spacing:.14em;text-transform:uppercase;cursor:pointer}
.pb-agent:hover{border-color:var(--brand-y)}
.pb-agent i{width:7px;height:7px;border-radius:50%;background:var(--brand-y)}
a.pb-agent{border-radius:999px;text-decoration:none;color:#f2f2f3}
a.pb-agent:hover{border-color:#e6ff6a;color:#f2f2f3}
span.pb-agent{cursor:default}
.pb-search{display:flex;align-items:center;gap:8px;flex:0 1 340px;min-width:0;height:34px;padding:0;border:1px solid var(--cardano-line);border-radius:8px;background:var(--cardano-panel);color:var(--cardano-dim)}
.pb-search:focus-within{border-color:#e6ff6a}
.pb-search svg{width:14px;height:14px;flex:none}
.pb-search input{flex:1;min-width:0;height:100%;background:none;border:0;outline:0;box-shadow:none;color:#f2f2f3;font:inherit;font-size:13px}.pb-search input::placeholder{color:#f2f2f3;opacity:.5}.pb-search .cip-input-wrap{height:100%}
.pb-btn{display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;flex:none;border:1px solid var(--cardano-line);border-radius:8px;background:var(--cardano-panel);color:var(--cardano-muted);cursor:pointer;padding:0}
.pb-btn:hover{border-color:#e6ff6a;color:#f2f2f3}
.pb-btn:focus-visible{outline:2px solid #e6ff6a;outline-offset:2px}
.pb-btn svg{width:18px;height:18px}
.pb-profile{position:relative}
.pb-profile-btn{font:700 13px Inter,sans-serif;color:#0b0b0c;background:#e6ff6a;border-color:#e6ff6a;border-radius:50%}
.pb-profile-menu{position:absolute;right:0;top:42px;z-index:80;display:grid;min-width:210px;padding:6px;background:#111113;border:1px solid #2e2e34;border-radius:10px;box-shadow:0 10px 30px rgba(0,0,0,.35)}
.pb-profile-menu .pb-profile-email{padding:7px 10px;color:#7d7d86;font-size:12px;word-break:break-all;border-bottom:1px solid #232327;margin-bottom:4px}
.pb-profile-menu button{background:none;border:0;text-align:left;padding:7px 10px;border-radius:6px;color:#b4b4ba;cursor:pointer;font-size:12.5px;white-space:nowrap}
.pb-profile-menu button:hover{background:#17171a;color:#f2f2f3}
.pb-group{display:flex;align-items:center;gap:10px}
.pb-lang{position:relative}
.pb-lang-menu{position:absolute;right:0;top:42px;z-index:80;display:grid;min-width:170px;max-height:360px;overflow:auto;padding:6px;background:#111113;border:1px solid #2e2e34;border-radius:10px;box-shadow:0 10px 30px rgba(0,0,0,.35)}
.pb-lang-menu button{background:none;border:0;text-align:left;padding:7px 10px;border-radius:6px;color:#b4b4ba;cursor:pointer;font-size:12.5px;white-space:nowrap}
.pb-lang-menu button:hover{background:#17171a;color:#f2f2f3}
.pb-lang-menu button.is-active{background:#e6ff6a;color:#0b0b0c;font-weight:600}
body{top:0!important}.skiptranslate iframe,.goog-te-banner-frame,#goog-gt-tt{display:none!important}
.pb-logo-light{display:none!important}
@media (max-width:900px){
  .partner-bar .pb-in,.partner-bar.sb-collapsed .pb-in{padding-inline:16px}
}
@media (max-width:640px){
  .partner-bar .pb-in{height:44px;gap:10px}
  .partner-bar img{height:20px}
  .pb-btn{width:30px;height:30px}
  .pb-lang-menu{top:38px}
  .pb-search{height:30px;padding:0;flex-basis:auto}
  .partner-bar img{max-width:110px}
  .pb-group{gap:6px}
  .pb-agent{padding:0 10px;letter-spacing:.08em}
  .pb-orb-btn{display:none}
}
@media print{.partner-bar{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
/* Light theme: the header sits on white like the rest of the light site. */
html[data-theme=light] .partner-bar{background:var(--background);border-bottom-color:var(--border);color-scheme:light}
html[data-theme=light] .partner-bar .brand-name b{color:#141416}
html[data-theme=light] .partner-bar .brand-name i{color:#8a8a92}
html[data-theme=light] .partner-bar .brand-orb-petals{mix-blend-mode:multiply}
html[data-theme=light] .partner-bar .brand-orb ellipse{fill:#9db52a;fill-opacity:.6}
html[data-theme=light] .partner-bar .brand-orb > circle{fill-opacity:.5}
html[data-theme=light] .pb-agent{background:var(--card);border-color:var(--border);color:var(--foreground)}
html[data-theme=light] .pb-agent:hover{border-color:var(--cardano-blue)}
html[data-theme=light] a.pb-agent,html[data-theme=light] a.pb-agent:hover{color:var(--cardano-blue)}
html[data-theme=light] .pb-search{background:var(--card);border-color:var(--border);color:var(--muted-foreground)}
html[data-theme=light] .pb-search:focus-within{border-color:var(--cardano-blue)}
html[data-theme=light] .pb-search input{color:#141416}
html[data-theme=light] .pb-search input::placeholder{color:#8a8a92;opacity:1}
html[data-theme=light] .pb-btn{background:var(--card);border-color:var(--border);color:var(--muted-foreground)}
html[data-theme=light] .pb-btn:hover{border-color:var(--cardano-blue);color:var(--cardano-blue)}
html[data-theme=light] .pb-btn:focus-visible{outline-color:var(--cardano-blue)}
html[data-theme=light] .pb-profile-menu{background:#ffffff;border-color:#e2e2dc;box-shadow:0 10px 30px rgba(0,0,0,.12)}
html[data-theme=light] .pb-profile-menu .pb-profile-email{color:#7a7a82;border-bottom-color:#e2e2dc}
html[data-theme=light] .pb-profile-menu button{color:#4a4a52}
html[data-theme=light] .pb-profile-menu button:hover{background:#efefea;color:#141416}
html[data-theme=light] .pb-lang-menu{background:#ffffff;border-color:#e2e2dc;box-shadow:0 10px 30px rgba(0,0,0,.12)}
html[data-theme=light] .pb-lang-menu button{color:#4a4a52}
html[data-theme=light] .pb-lang-menu button:hover{background:#efefea;color:#141416}
html[data-theme=light] .pb-lang-menu button.is-active{background:#e6ff6a;color:#0b0b0c}
`;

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

/** Profile icon shown after the voucher orb once the visitor has an account; opens a small account menu. */
/** The dashboard locks body overflow, which clips absolutely-positioned dropdowns; fixed positioning escapes the clip. */
function useFixedMenu(open: boolean) {
  const btnRef = useRef<HTMLButtonElement>(null);
  const [pos, setPos] = useState<{ top: number; right: number } | null>(null);
  useEffect(() => {
    if (!open || !btnRef.current) return;
    const place = () => {
      const r = btnRef.current!.getBoundingClientRect();
      setPos({ top: Math.round(r.bottom + 8), right: Math.round(window.innerWidth - r.right) });
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [open]);
  return { btnRef, style: pos ? ({ position: "fixed", top: pos.top, right: pos.right } as const) : undefined };
}

function ProfileMenu() {
  const [email, setEmail] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const { btnRef, style } = useFixedMenu(open);

  useEffect(() => {
    let live = true;
    supabase.auth.getUser().then(({ data }) => { if (live) setEmail(data.user?.email ?? null); });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => setEmail(session?.user?.email ?? null));
    return () => { live = false; sub.subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const onKeyDown = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => { document.removeEventListener("pointerdown", onPointerDown); document.removeEventListener("keydown", onKeyDown); };
  }, []);

  if (!email) return null;
  return (
    <div className="pb-profile" ref={ref}>
      <button ref={btnRef} type="button" className="pb-btn pb-profile-btn" aria-label="Your account" aria-expanded={open} title={email} onClick={() => setOpen((o) => !o)}>
        {email[0]!.toUpperCase()}
      </button>
      {open && (
        <div className="pb-profile-menu" style={style}>
          <span className="pb-profile-email">{email}</span>
          <button type="button" onClick={() => { setOpen(false); void supabase.auth.signOut(); }}>Sign out</button>
        </div>
      )}
    </div>
  );
}

/** Global header: brand on the left, menu / language / theme controls on the right. */
export function PartnerBar() {
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [langOpen, setLangOpen] = useState(false);
  const [lang, setLang] = useState("en");
  useEffect(() => { ensureTranslator(); setLang(currentLang()); }, []);
  const [sideHidden, setSideHidden] = useState(false);
  const [videoOpen, setVideoOpen] = useState(false);
  const langRef = useRef<HTMLDivElement>(null);
  const { btnRef: langBtnRef, style: langMenuStyle } = useFixedMenu(langOpen);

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
      setVideoOpen(false);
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
    setLanguage(code); setLang(code);
  };

  return (
    <div
      className={`partner-bar notranslate${sideHidden ? " sb-collapsed" : ""}`}
      translate="no"
    >
      <style>{CSS}</style>
      <div className="pb-in">
        <a
          href="/"
          aria-label="Canton Signals — home"
          title="Canton Signals — home"
        >
          <BrandMark size={24} />
        </a>
        <span className="pb-spacer" />
        <HeaderSearch dashboard />
        <a href="/signal" className="pb-agent" title="Canton Signal Feed">Signals <i aria-hidden="true" /></a>
        <span className="pb-agent" title="Genesis">Genesis <i aria-hidden="true" /></span>
        <button type="button" className="pb-agent" data-ow-agent="" aria-haspopup="dialog" aria-expanded="false" title="Ask the Canton Agent">Agent <i aria-hidden="true" /></button>
        <a href="/signal" className="pb-btn" data-mobile-action={MOBILE_HEADER_ACTIONS[3]} aria-label="Signals" title="Signals">{SignalsIcon}</a>
        <a href="/index" className="pb-btn" data-mobile-action={MOBILE_HEADER_ACTIONS[1]} aria-label="CIPX Index" title="CIPX Index">{IndexIcon}</a>
        <a href="/showcase" className="pb-btn" aria-label="Company Showcase" title="Company Showcase">{ShowcaseIcon}</a>
        <a href="/registry" className="pb-btn" aria-label="Project Registry" title="Project Registry">{RegistryIcon}</a>
        <Button variant="ghost" size="icon" className="pb-btn" data-mobile-action={MOBILE_HEADER_ACTIONS[0]} aria-label="Play the Canton Signals intro video" title="Watch the Canton Signals intro" onClick={() => setVideoOpen(true)}>{MediaIcon}</Button>
        <div className="pb-group">
          <div className="pb-lang" ref={langRef}>
            <button
              ref={langBtnRef}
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
              <div className="pb-lang-menu" style={langMenuStyle}>
                {LANGUAGES.map(([code, label]) => (
                  <button key={code} type="button" aria-pressed={code === lang} className={code === lang ? "is-active" : undefined} onClick={() => pickLanguage(code)}>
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
          <ProfileMenu />
          <HeaderVoucher />
          <Button
            variant="ghost"
            size="icon"
            className="pb-btn pb-menu-toggle"
            type="button"
            data-ci="sidebar"
            data-mobile-action={MOBILE_HEADER_ACTIONS[2]}
            aria-label="Show or hide the menu"
            onClick={toggleSidebar}
          >
            <svg className="pb-hamburger-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
          </Button>
        </div>
      </div>
      <IntroVideoOverlay open={videoOpen} onClose={() => setVideoOpen(false)} />
    </div>
  );
}
