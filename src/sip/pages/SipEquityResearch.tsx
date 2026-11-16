// @ts-nocheck — imported SIP code, kept close to the source project.
// /sip-stack — single multi-tab page collecting all SIP constituents.
// Wraps the existing per-equity research view (SipEquity) inside a top-level
// ticker switcher so users can flip between equities without leaving the page.
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "@/sip/router-shim";
import Navbar from "@/sip/components/Navbar";
import { Tabs, TabsContent } from "@/sip/components/ui/tabs";
import SipEquity from "./SipEquity";
import { useRouteSeoOverride } from "@/sip/hooks/useRouteSeoOverride";
import { cn } from "@/sip/lib/utils";

const TAB_TICKERS = ["BTC", "MSTR", "STRC", "STRD", "STRK", "STRF", "SIP"] as const;

const SipEquityResearch = () => {
  useRouteSeoOverride({
    title: "SIP Stack — All Constituents",
    description:
      "AI-powered research, daily briefs, issuer data and filings for every Saylor Index Protocol equity in one multi-tab workspace.",
  });

  const equityTickers = useMemo(() => TAB_TICKERS.filter((t) => t !== "SIP"), []);
  const navigate = useNavigate();

  const [params, setParams] = useSearchParams();
  const initial = (params.get("ticker") ?? equityTickers[0]).toUpperCase();
  const [active, setActive] = useState<string>(
    equityTickers.includes(initial as any) ? initial : equityTickers[0],
  );

  useEffect(() => {
    const next = new URLSearchParams(params);
    if (next.get("ticker") !== active) {
      next.set("ticker", active);
      setParams(next, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  const handleTabClick = (t: string) => {
    if (t === "SIP") {
      navigate("/sip-index");
      return;
    }
    setActive(t);
  };

  const pillBar = (
    <div
      role="tablist"
      aria-label="SIP constituents"
      className="flex w-full items-center justify-between gap-1 rounded-full border border-border/60 bg-card/40 p-1.5 backdrop-blur"
    >
      {TAB_TICKERS.map((t) => {
        const isActive = t === active;
        return (
          <button
            key={t}
            role="tab"
            aria-selected={isActive}
            onClick={() => handleTabClick(t)}
            className={cn(
              "flex-1 rounded-full px-4 py-2 text-sm font-semibold tracking-wide transition-all",
              isActive
                ? "bg-primary text-primary-foreground shadow-[0_0_24px_-6px_hsl(var(--primary))]"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {t}
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main>
        <Tabs value={active} className="w-full">
          {equityTickers.map((t) => (
            <TabsContent key={t} value={t} className="m-0">
              {active === t && <SipEquity tickerOverride={t} embedded tabsBarExtra={pillBar} />}
            </TabsContent>
          ))}
        </Tabs>
      </main>
    </div>
  );
};

export default SipEquityResearch;
