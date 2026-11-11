/* Brand and config for the FICTIONAL example company. Every module of the template is filled by this
   dataset; use it to preview the template and as the shape to copy for a real company. */
import type { Config } from "@/dash/company";

const config: Config = {
  key: "exli",
  company: {
    name: "Example Lithium",
    legal: "Example Lithium Corp.",
    ticker: "EXLI",
    exchange: "NYSE American",
    site: "example.com",
    tagline: "A fictional lithium developer, for the dashboard template.",
  },
  title: "Example Lithium EXLI Campaign",
  description:
    "Template preview: campaign and market intelligence dashboard for a fictional company, Example Lithium Corp. (NYSE American: EXLI).",
  mark: ["Li", "Ex", "26"],
  accent: { dark: "#38D6F5", light: "#0E7490" },
  hero: {
    eyebrow: "PEA base case · example figures",
    tiles: [
      { z: "3", sym: "Li", name: "Lithium", q: "210K", u: "t SC6 / yr" },
      { z: "Ta", sym: "Ta", name: "Tantalum", q: "95K", u: "lb / yr" },
      { z: "yrs", sym: "18", name: "Mine life", q: "18", u: "years" },
    ],
    figures: [
      { v: "US$640M", l: "After-tax NPV (8%), example" },
      { v: "24.1%", l: "After-tax IRR, example" },
      { v: "US$410M", l: "Initial capital, example" },
      { v: "3.2 yrs", l: "Payback, example" },
    ],
    note: "Fictional figures for the template. A real dashboard quotes the study, its date and its price deck here.",
  },
  market: {
    main: "exli",
    benchmark: { id: "exbm", label: "EXBM", name: "lithium miners" },
    extras: [{ id: "exliws", label: "EXLI WS" }],
    since: { date: "2026-04-01", label: "Since listing" },
    reference: { value: 3, label: "offer" },
  },
  funnel: [
    ["IR site visits", "example.com/investors", "site_sessions"],
    ["Alert sign-ups", "Email alerts", "alert_signups"],
    ["Webinar sign-ups", "Week 3", "webinar_regs"],
  ],
  links: {
    destinations: [
      { url: "https://example.com/investors", label: "Investor site · example.com/investors" },
      { url: "https://example.com/alerts", label: "Email alerts sign-up" },
      { url: "https://example.com/news", label: "Press releases" },
      { url: "https://example.com/granite-flats", label: "Granite Flats project page" },
    ],
    sources: ["linkedin", "x", "youtube", "stocktwits", "newsletter", "webinar"],
    mediums: ["organic", "paid", "email", "pr", "partner"],
  },
  footer: {
    disclaimers: [
      "Example Lithium Corp., EXLI, its peers, its benchmark and every number on this page are fictional. The dataset exists to show every module of the dashboard template filled in.",
      "A real dashboard puts the company's own disclaimers here: study caveats, forward-looking statements, and that nothing on the page is investment advice.",
    ],
    sources: "Sources: fictional example data from examples/example/generate.mjs.",
  },
};

export default config;
