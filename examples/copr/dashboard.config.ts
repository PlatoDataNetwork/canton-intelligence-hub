/* Brand and config for one company. Everything the engine needs to know that is not data or copy:
   names, ticker, mark tiles, hero figures, market ids, the reference line, link-builder destinations and
   the footer. See docs/data-contract.md#config. */
import type { Config } from "@/dash/company";

const config: Config = {
  key: "copr",
  company: {
    name: "Idaho Copper",
    legal: "Idaho Copper Corporation",
    ticker: "COPR",
    exchange: "NYSE American",
    site: "idaho-copper.com",
    tagline: "Developing a World Class Copper Project in the USA.",
  },
  title: "Idaho Copper COPR Campaign",
  description:
    "Campaign and market intelligence dashboard for Idaho Copper Corporation (NYSE American: COPR) and the CuMo project.",
  mark: ["Cu", "Mo", "Ag"],
  accent: { dark: "#FF9A5C", light: "#F97316" },
  hero: {
    eyebrow: "Updated PEA · first 21 years, average per year",
    tiles: [
      { z: "29", sym: "Cu", name: "Copper", q: "41.6M", u: "lb / yr" },
      { z: "42", sym: "Mo", name: "Molybdenum", q: "30.5M", u: "lb / yr" },
      { z: "47", sym: "Ag", name: "Silver", q: "1.36M", u: "oz / yr" },
    ],
    figures: [
      { v: "US$1.88B", l: "After-tax NPV (8%)" },
      { v: "18.5%", l: "After-tax IRR" },
      { v: "US$1.17B", l: "Initial capital, + $658M in Year 5" },
      { v: "46 yrs", l: "Mine life · 5.9-yr payback" },
    ],
    note: "Preliminary study released Oct 14, 2026. Includes inferred resources; not reserves. Cu $5.00/lb, Mo $25/lb, Ag $50/oz.",
  },
  market: {
    main: "copr",
    benchmark: { id: "copx", label: "COPX", name: "copper miners" },
    extras: [
      { id: "coprws", label: "COPR WS" },
      { id: "hg", label: "copper", unit: "/lb" },
    ],
    since: { date: "2026-07-02", label: "Since listing" },
    reference: { value: 4.85, label: "offer" },
  },
  funnel: [
    ["IR site visits", "ir.idaho-copper.com", "site_sessions"],
    ["Alert sign-ups", "Email alerts", "alert_signups"],
    ["Webinar sign-ups", "Weeks 2 and 4", "webinar_regs"],
  ],
  links: {
    destinations: [
      { url: "https://ir.idaho-copper.com/", label: "Investor site · ir.idaho-copper.com" },
      { url: "https://ir.idaho-copper.com/resources/email-alerts/", label: "Email alerts sign-up" },
      { url: "https://ir.idaho-copper.com/press-releases/", label: "Press releases" },
      { url: "https://www.idaho-copper.com/cumo-project/", label: "CuMo project page" },
      { url: "https://www.idaho-copper.com/white-papers/", label: "White papers" },
    ],
    sources: ["linkedin", "x", "youtube", "facebook", "stocktwits", "newsletter", "webinar"],
    mediums: ["organic", "paid", "email", "pr", "partner"],
  },
  footer: {
    disclaimers: [
      "Idaho Copper Corporation trades on the NYSE American as COPR (common) and COPR WS (warrants). It is not Coppernico Metals, which also uses COPR in Canada.",
      "The updated PEA is preliminary in nature and includes inferred mineral resources that are considered too speculative geologically to have economic considerations applied to them to be categorized as mineral reserves; there is no certainty its results will be realized. Company figures are from Idaho Copper releases, SEC filings and idaho-copper.com and include forward-looking statements subject to the risks in its filings. Diligence notes are from the COPR consolidated deep dive of October 14, 2026. Nothing here is investment advice.",
    ],
    sources:
      "Sources: idaho-copper.com, ir.idaho-copper.com, releases June 23 to October 14, 2026, the 10-Q for the quarter ended July 31, 2026, and the October 14 deep dive.",
  },
};

export default config;
