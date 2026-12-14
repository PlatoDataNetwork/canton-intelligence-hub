import { useEffect, useRef, useState } from "react";
import { sendCiCommand } from "@/lib/ci-frame";
import { Button } from "@/components/ui/button";
import { BrandMark } from "@/components/BrandMark";
import { HeaderVoucher } from "@/components/dashboard/VoucherOrb";
import { supabase } from "@/integrations/supabase/client";
import { currentLang, ensureTranslator, setLanguage } from "@/lib/translate";
import { LANGUAGES } from "@/lib/languages";
import { MarketAlertsBell } from "@/components/dashboard/MarketAlertsBell";
import { HeaderSearch } from "@/components/site/HeaderSearch";
import { IntroVideoOverlay } from "@/components/site/IntroVideo";
import { SignalsIcon, IndexIcon, ShowcaseIcon, RegistryIcon, MediaIcon, TabletExtraLinks } from "@/components/site/header-icons";
import { MOBILE_HEADER_ACTIONS } from "@/components/mobile/mobile-navigation";
import { readPinnedPages, PINS_CHANGED, type PinnedPage } from "@/lib/topbar-pins";
import { pinIconFor } from "@/components/dashboard/page-pins";

const CSS = `
.partner-bar{position:relative;z-index:70;background:#0a0a0a;border-bottom:1px solid #232327;color-scheme:dark;zoom:var(--z,1)}
.partner-bar .pb-in{display:flex;align-items:center;gap:12px;height:52px;padding:0 24px 0 17px;margin:0 auto}
.partner-bar a{display:inline-flex;align-items:center;border-radius:6px;outline-offset:4px}
.partner-bar a:focus-visible{outline:2px solid #e6ff6a}
.partner-bar img{display:block;height:25px;width:auto}
.partner-bar .brand-name b{color:#fff}
.partner-bar .brand-name i{color:#9e9e9e}
.pb-spacer{flex:1}
.pb-pins{display:flex;gap:inherit;min-width:0;flex:0 1 auto;overflow:hidden}
.pb-pin{color:var(--brand-y,#e6ff6a)}
.pb-agent{display:inline-flex;align-items:center;gap:8px;height:34px;flex:none;padding:0 14px;border:1px solid #2e2e34;border-radius:8px;background:#111113;color:#f2f2f3;font:500 11px Inter,system-ui,sans-serif;letter-spacing:.14em;text-transform:uppercase;cursor:pointer}
.pb-agent:hover{border-color:#e6ff6a}
.pb-agent i{width:7px;height:7px;border-radius:50%;background:oklch(0.78 0.2 150)}
a.pb-agent{border-radius:8px;text-decoration:none;color:#f2f2f3}
a.pb-agent:hover{border-color:#e6ff6a;color:#f2f2f3}
span.pb-agent{cursor:default}
.pb-search{display:flex;align-items:center;gap:8px;flex:0 1 340px;min-width:0;height:34px;padding:0;border:1px solid #2e2e34;border-radius:8px;background:#111113;color:#7d7d86}
.pb-search:focus-within{border-color:#e6ff6a}
.pb-search svg{width:14px;height:14px;flex:none}
.pb-search input{flex:1;min-width:0;height:100%;background:none;border:0;outline:0;box-shadow:none;color:#f2f2f3;font:inherit;font-size:13px}.pb-search input::placeholder{color:#f2f2f3;opacity:.5}.pb-search .cip-input-wrap{height:100%}
.pb-btn{display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;flex:none;border:1px solid #2e2e34;border-radius:8px;background:#111113;color:#b4b4ba;cursor:pointer;padding:0}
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
@media (max-width:1180px){.pb-pins{display:none}}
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
/* The header keeps its dark treatment in the light theme, like the website header. */
html[data-theme=light] .partner-bar{background:#0a0a0a;border-bottom-color:#232327;color-scheme:dark}
html[data-theme=light] .partner-bar .brand-name b{color:#fff}
html[data-theme=light] .partner-bar .brand-name i{color:#9e9e9e}
html[data-theme=light] .partner-bar .pb-agent{background:#111113;border-color:#2e2e34;color:#f2f2f3}
html[data-theme=light] .partner-bar .pb-agent:hover{border-color:#e6ff6a}
html[data-theme=light] .partner-bar a.pb-agent,html[data-theme=light] .partner-bar a.pb-agent:hover{color:#f2f2f3}
html[data-theme=light] .partner-bar .pb-search{background:#111113;border-color:#2e2e34;color:#7d7d86}
html[data-theme=light] .partner-bar .pb-search:focus-within{border-color:#e6ff6a}
html[data-theme=light] .partner-bar .pb-search input{color:#f2f2f3}
html[data-theme=light] .partner-bar .pb-search input::placeholder{color:#f2f2f3;opacity:.5}
html[data-theme=light] .partner-bar .pb-btn{background:#111113;border-color:#2e2e34;color:#b4b4ba}
html[data-theme=light] .partner-bar .pb-btn:hover{border-color:#e6ff6a;color:#f2f2f3}
html[data-theme=light] .partner-bar .pb-btn:focus-visible{outline-color:#e6ff6a}
html[data-theme=light] .partner-bar .pb-btn.pb-orb-btn{border:0;background:none}
html[data-theme=light] .partner-bar .pb-profile-btn{background:#e6ff6a;border-color:#e6ff6a;color:#0b0b0c}
html[data-theme=light] .partner-bar .pb-profile-menu{background:#111113;border-color:#2e2e34;box-shadow:0 10px 30px rgba(0,0,0,.35)}
html[data-theme=light] .partner-bar .pb-profile-menu .pb-profile-email{color:#7d7d86;border-bottom-color:#232327}
html[data-theme=light] .partner-bar .pb-profile-menu button{color:#b4b4ba}
html[data-theme=light] .partner-bar .pb-profile-menu button:hover{background:#17171a;color:#f2f2f3}
html[data-theme=light] .partner-bar .pb-lang-menu{background:#111113;border-color:#2e2e34;box-shadow:0 10px 30px rgba(0,0,0,.35)}
html[data-theme=light] .partner-bar .pb-lang-menu button{color:#b4b4ba}
html[data-theme=light] .partner-bar .pb-lang-menu button:hover{background:#17171a;color:#f2f2f3}
html[data-theme=light] .partner-bar .pb-lang-menu button.is-active{background:#e6ff6a;color:#0b0b0c}
/* The alert bell and its popup live in the header, so they keep the dark treatment too. */
html[data-theme=light] .partner-bar .ci-alerts-bell{background:#111113;border-color:#2e2e34;color:#b4b4ba}
html[data-theme=light] .partner-bar .ci-alerts-bell:hover{border-color:#e6ff6a;color:#f2f2f3}
html[data-theme=light] .partner-bar .ci-alerts-bell.warning{color:#e6ff6a;border-color:#e6ff6a}
html[data-theme=light] .partner-bar .ci-alerts-bell.critical{color:#ff6a6a;border-color:#ff6a6a}
html[data-theme=light] .partner-bar .ci-alerts-pop{background:#131316;border-color:#2e2e34;color:#f2f2f3;box-shadow:0 12px 32px rgba(0,0,0,.5)}
html[data-theme=light] .partner-bar .ci-alerts-head{border-color:#2e2e34}
html[data-theme=light] .partner-bar .ci-alerts-head b{color:#f2f2f3}
html[data-theme=light] .partner-bar .ci-alerts-head button{color:#f2f2f3}
html[data-theme=light] .partner-bar .ci-alerts-none{color:#9a9aa2}
html[data-theme=light] .partner-bar .ci-alerts-pop li b{color:#f2f2f3}
html[data-theme=light] .partner-bar .ci-alerts-pop li span{color:#c8c8ce}
html[data-theme=light] .partner-bar .ci-alerts-pop li time{color:#9a9aa2}
html[data-theme=light] .partner-bar .ci-alerts-pop li{border-left-color:#e6ff6a}
html[data-theme=light] .partner-bar .ci-alerts-pop li.critical{border-left-color:#ff6a6a}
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
  const [pinnedPages, setPinnedPages] = useState<PinnedPage[]>([]);
  useEffect(() => {
    const sync = () => setPinnedPages(readPinnedPages());
    sync();
    window.addEventListener(PINS_CHANGED, sync);
    window.addEventListener("storage", sync);
    return () => { window.removeEventListener(PINS_CHANGED, sync); window.removeEventListener("storage", sync); };
  }, []);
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
        <a href="/signals" className="pb-agent" data-pb-pin-anchor="" title="Canton Signal Feed">Signals <i aria-hidden="true" /></a>
        <span className="pb-agent" title="Genesis">Genesis <i aria-hidden="true" /></span>
        <button type="button" className="pb-agent" data-ow-agent="" aria-haspopup="dialog" aria-expanded="false" title="Ask the Canton Agent">Agent <i aria-hidden="true" /></button>
        <a href="/signals" className="pb-btn" data-tablet-action="" aria-label="Signals" title="Signals">{SignalsIcon}</a>
        {pinnedPages.length > 0 && <span className="pb-pins">{pinnedPages.map((pin) => (
          <a key={pin.path} href={pin.path} className="pb-btn pb-pin" data-pb-pin={pin.path} aria-label={pin.label} title={pin.label}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: pinIconFor(pin.path) }} />
          </a>
        ))}</span>}
        <a href="/index" className="pb-btn" data-tablet-action="" aria-label="CIPX Index" title="CIPX Index">{IndexIcon}</a>
        <a href="/showcase" className="pb-btn" data-tablet-action="" aria-label="Company Showcase" title="Company Showcase">{ShowcaseIcon}</a>
        <a href="/registry" className="pb-btn" data-tablet-action="" aria-label="Project Registry" title="Project Registry">{RegistryIcon}</a>
        <TabletExtraLinks className="pb-btn" />
        <Button variant="ghost" size="icon" className="pb-btn" data-tablet-action="" aria-label="Play the Canton Signals intro video" title="Watch the Canton Signals intro" onClick={() => setVideoOpen(true)}>{MediaIcon}</Button>
        <div className="pb-group">
          <div className="pb-lang" ref={langRef} data-mobile-action={MOBILE_HEADER_ACTIONS[0]}>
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
          <span className="pb-search-slot" data-tablet-action=""><HeaderSearch dashboard compact /></span>
          <button
            className="pb-btn"
            type="button"
            data-ci="theme"
            data-mobile-action={MOBILE_HEADER_ACTIONS[1]}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            onClick={toggleTheme}
          >
            {theme === "dark" ? SunIcon : MoonIcon}
          </button>
          <a className="pb-btn" href="/rss" aria-label="RSS feed" title="RSS feed"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 11a9 9 0 0 1 9 9"/><path d="M4 4a16 16 0 0 1 16 16"/><circle cx="5" cy="19" r="1"/></svg></a>
          <MarketAlertsBell />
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
