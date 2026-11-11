/**
 * The dashboard's own header menu, drawn on /analyst so the two pages share one navigation.
 * Each item links back to the dashboard at the hash its tab uses; the dashboard routes by hash.
 */
import config from "@/dashboard.config";
import snapshot from "@/dashboard.data.json";
import { listing, Mark } from "@/dash/Dashboard";

/**
 * The dashboard's tabs, as this dashboard actually has them: the hashes come from `Dashboard.tsx`'s
 * own HASH map, so a link here lands on the view it names. A tab whose data this dashboard does not
 * carry is gated the same way the dashboard gates it, rather than linking to an empty view.
 */
const has = (key: string) => {
  const rows = (snapshot as unknown as Record<string, unknown>)[key];
  return Array.isArray(rows) && rows.length > 0;
};

const ITEMS: [string, string][] = [
  ["/#overview", "Campaign"],
  ["/#calendar", "Calendar"],
  ["/#intelligence", "Intelligence"],
  ["/#website", "Website"],
  ["/#communities", "Communities holding"],
  ...((has("geo") || has("seo") ? [["/#aisearch", "Web Audit"]] : []) as [string, string][]),
  ["/#rebranding", "Rebranding"],
  ["/#documents", "Documents"],
];

export function SiteHeader() {
  const cfg = config;
  return (
    <div className="dash">
      <header className="top">
        <div className="in">
          <a
            className="brand notranslate"
            translate="no"
            href="/#overview"
            aria-label={`${cfg.company.name} campaign dashboard`}
          >
            <Mark tiles={cfg.mark} display={cfg.markFont?.family} />
            <b>{cfg.company.name}</b>
            <span className="tk">{listing(cfg).toUpperCase()}</span>
          </a>
          <div className="views" role="tablist" aria-label="View">
            {ITEMS.map(([href, label]) => (
              <a key={href} className="views-link" href={href}>
                {label}
              </a>
            ))}
            <a className="views-link" href="/analyst" aria-current="page" data-on="1">
              Analyst
            </a>
          </div>
        </div>
      </header>
    </div>
  );
}
