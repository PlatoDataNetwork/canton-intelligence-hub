/* RetailVolts band above every page of the password-protected dashboards: the RetailVolts logo on
 * the left, Infiniti Signals (mark in RetailVolts orange) on the right. Infiniti Signals is drawn a little
 * shorter so its capitals match the height of the lowercase "retailvolts" letters and the two read the same size
 * (its box is taller than its capitals because it also holds the descender of the "g" in "Signals").
 * Self-contained so the same file drops into each dashboard: styles are inline, and the two logos
 * are static SVGs in public/partners/ (behind the site password like everything else in public/).
 * The band is not sticky, so the dashboard's own sticky header and its measured --top-h are unchanged.
 */
const CSS = `
.partner-bar{background:#0a0a0a;border-bottom:1px solid rgba(255,255,255,.08);color-scheme:dark}
.partner-bar .pb-in{display:flex;align-items:center;justify-content:space-between;gap:16px;height:52px;padding:0 24px;max-width:1600px;margin:0 auto}
.partner-bar a{display:inline-flex;align-items:center;border-radius:6px;outline-offset:4px}
.partner-bar a:focus-visible{outline:2px solid #ff6a00}
.partner-bar img{display:block;height:26px;width:auto}
.partner-bar img.pb-inf{height:25px}
@media (max-width:640px){
  .partner-bar .pb-in{height:44px;padding:0 16px}
  .partner-bar img{height:20px}
  .partner-bar img.pb-inf{height:19px}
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
        <a href="https://infiniti.w3ai.io/" target="_blank" rel="noreferrer" aria-label="Infiniti Signals, opens in a new tab">
          <img className="pb-inf" src="/partners/infiniti-signals.svg" alt="Infiniti Signals" width={163} height={25} />
        </a>
      </div>
    </div>
  );
}
