import { getRouteApi, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/site/PageHeader";
import { VideoCampaigns } from "@/seo/VideoCampaigns";
import { XDataPage } from "./XDataPage";
import { X_DATA_TABS, xDataTabFromSlug, type XDataTab } from "./x-data-tabs";
import "@/seo/seo.css";
import "./x-data-tabs.css";

const route = getRouteApi("/_dashboard/x-data");

function XDataTabs({ tab }: { tab: XDataTab }) {
  return <div className="xd-tabs-wrap"><nav className="seo-tabs" role="tablist" aria-label="X Data views">
    {X_DATA_TABS.map((t) => <Button variant="ghost" asChild key={t.slug}><Link to="/x-data" search={t.slug === "posts" ? {} : { tab: t.slug }} resetScroll={false} id={`x-data-tab-${t.slug}`} role="tab" aria-selected={tab === t.slug}>{t.label}</Link></Button>)}
  </nav></div>;
}

/** /x-data: Posts (the account dashboard) or Video; each view reads its own data only when open. */
export function XDataTabsPage() {
  const tab = xDataTabFromSlug(route.useSearch().tab);
  const tabs = <XDataTabs tab={tab} />;
  if (tab === "posts") return <XDataPage tabs={tabs} />;
  return <div className="site intel-app-shell"><main>
    <PageHeader className="xd-head" eyebrow="Canton Signals · Social intelligence" primary="X Data." secondary="Audience. Activity. Impact." />
    {tabs}
    <div className="seo xd-video" role="tabpanel" aria-labelledby="x-data-tab-video"><VideoCampaigns /></div>
  </main></div>;
}
