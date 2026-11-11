const CSS = `
.partner-bar{background:#0a0a0a;border-bottom:1px solid #232327;color-scheme:dark}
.partner-bar .pb-in{display:flex;align-items:center;height:52px;padding:0 24px;max-width:1600px;margin:0 auto}
.partner-bar a{display:inline-flex;align-items:center;border-radius:6px;outline-offset:4px}
.partner-bar a:focus-visible{outline:2px solid #e6ff6a}
.partner-bar img{display:block;height:25px;width:auto}
@media (max-width:640px){
  .partner-bar .pb-in{height:44px;padding:0 16px}
  .partner-bar img{height:20px}
}
@media print{.partner-bar{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
`;

export function PartnerBar() {
  return (
    <div className="partner-bar notranslate" translate="no">
      <style>{CSS}</style>
      <div className="pb-in">
        <a
          href="https://infiniti.w3ai.io/"
          target="_blank"
          rel="noreferrer"
          aria-label="Infiniti Signals, opens in a new tab"
        >
          <img
            src="/partners/infiniti-signals.svg"
            alt="Infiniti Signals"
            width={163}
            height={25}
          />
        </a>
      </div>
    </div>
  );
}
