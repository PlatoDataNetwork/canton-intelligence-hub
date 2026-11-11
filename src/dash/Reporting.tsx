/* The Reporting view (1.5.0): what the campaign reached, and the audience it reached it to.

   A third top-level view beside Campaign and Intelligence, holding the campaign report and channel
   presence. Both began as sections inside Campaign, which is where the misunderstanding lived: SNES's
   live site shows Reporting as a page, the template had only two views, and "module" was read as
   "section" by everyone who passed the spec along.

   Sections here own the `#r-` hash prefix, the way Intelligence owns `#i-`. That prefix is what routes a
   deep link to the right view, so a section moved between views must have its anchor moved with it.

   Both modules are data-gated and keep their place when empty: a dashboard with no wire report and no
   follower readings shows this view with two honest empty states rather than a blank page or a missing
   tab. On COPR and QUCY today that is exactly what it is. */
import { Footer, Tabs } from "./Campaign";
import { ChannelPresence } from "./Presence";
import { CampaignReport } from "./Report";

export function ReportView() {
  return (
    <div className="wrap" id="reporting">
      <Tabs />
      <CampaignReport />
      <ChannelPresence />
      <Footer />
    </div>
  );
}
