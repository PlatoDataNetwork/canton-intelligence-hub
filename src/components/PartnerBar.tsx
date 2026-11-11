import cantonOrb from "@/assets/canton-orb.svg.asset.json";

/* RetailVolts band above every page: the RetailVolts logo on the left and Canton Intelligence on
 * the right. The Canton name sits on the orb's horizontal centreline at every viewport size.
 * Self-contained so the same file drops into each dashboard: styles are inline, and the RetailVolts
 * logo is a static SVG in public/partners/. The band is not sticky, so the dashboard's own sticky
 * header and its measured --top-h are unchanged.
 */
const CSS = `
.partner-bar{background:#0a0a0a;border-bottom:1px solid rgba(255,255,255,.08);color:var(--sidebar-primary-foreground);color-scheme:dark}
.partner-bar .pb-in{display:flex;align-items:center;justify-content:space-between;gap:16px;height:52px;padding:0 24px;max-width:1600px;margin:0 auto}
.partner-bar a{display:inline-flex;align-items:center;border-radius:6px;outline-offset:4px}
.partner-bar a:focus-visible{outline:2px solid #ff6a00}
.partner-bar img{display:block;height:26px;width:auto}
.partner-bar .pb-canton{gap:9px;color:inherit;font-size:16px;font-weight:600;line-height:1;letter-spacing:-.02em;text-decoration:none;white-space:nowrap}
.partner-bar img.pb-orb{height:30px;width:30px;flex:none}
@media (max-width:640px){
  .partner-bar .pb-in{height:44px;padding:0 16px}
  .partner-bar img{height:20px}
  .partner-bar .pb-canton{gap:7px;font-size:14px}
  .partner-bar img.pb-orb{height:25px;width:25px}
}
@media print{.partner-bar{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
`;

export function PartnerBar() {
  return (
    <div className="partner-bar notranslate" translate="no">
      <style>{CSS}</style>
      <div className="pb-in">
        <a href="https://www.retailvolts.com/" target="_blank" rel="noreferrer" aria-label="RetailVolts, opens in a new tab">
          <img src="/partners/retailvolts.svg" alt="RetailVolts" width={133} height={26} />
        </a>
        <a className="pb-canton" href="/" aria-label="Canton Intelligence home">
          <img className="pb-orb" src={cantonOrb.url} alt="" width={30} height={30} />
          <span>Canton Intelligence</span>
        </a>
      </div>
    </div>
  );
}
