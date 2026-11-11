/* Brand and config for FG Communities Holdings Inc. (Nasdaq: FGC).
   Styled on QUCY: COPR's base palette, no `accent` and no `chrome`, so the page renders in the
   template's own colours. Every figure below is sourced in docs/research.md. */
import type { Config } from "@/dash/company";

const config: Config = {
  key: "fgc",
  company: {
    name: "FG Communities Holdings",
    legal: "FG Communities Holdings Inc.",
    ticker: "FGC",
    exchange: "Nasdaq",
    site: "ir.fgcommunities.com",
    tagline: "Merchant banking, real estate and a stake in manufactured housing.",
  },
  title: "FG Communities Holdings FGC Campaign",
  description:
    "Campaign and market-intelligence dashboard for FG Communities Holdings Inc. (Nasdaq: FGC), the successor to FG Nexus, Fundamental Global, FG Financial Group and FG Group Holdings.",
  // The three things the company is today, per Note 1 of the 10-Q filed Aug 12, 2026: a manufactured
  // housing stake, a merchant banking division, real estate and equity holdings. "FGC" is the solid
  // tile and the favicon.
  mark: ["FGC", "MH", "MB"],
  hero: {
    eyebrow: "Four names, one filer · CIK 0001591890",
    tiles: [
      {
        z: "Holding",
        sym: "MH",
        name: "FG Communities stake",
        q: "1,818,182 shares",
        u: "$10.0M, closed Sep 21",
      },
      {
        z: "Division",
        sym: "MB",
        name: "Merchant banking",
        q: "Charlotte, NC",
        u: "launched FGC, Saltire",
      },
      {
        z: "Acquiring",
        sym: "RE",
        name: "Community acquisitions",
        q: "Garner · Mars Hill",
        u: "announced Oct 2026",
      },
    ],
    figures: [
      { v: "4,575,300", l: "Common shares out, Nov 4 2026" },
      { v: "$35.1M", l: "Cash at Sep 30, 2026" },
      { v: "32/100", l: "GEO score, Oct 24 baseline" },
      { v: "0 of 22", l: "Unbranded AI prompts naming FGC" },
    ],
    note: "Share count and cash from the 10-Q for the quarter ended Sep 30, 2026, filed Nov 6, 2026; the stake from the 8-K filed Sep 23, 2026; the two community acquisitions from the 8-K filed Oct 15, 2026. AI-visibility baseline from the Botric GEO report of Oct 24, 2026: 25 prompts across Perplexity, Claude, ChatGPT, Gemini and Google AI Overview, of which 22 were unbranded.",
  },
  market: {
    main: "fgc",
    // Four businesses in five years of price history, so no sector ETF matches more than a fraction
    // of it. IWM is the neutral small-cap benchmark the template falls back to.
    benchmark: { id: "iwm", label: "IWM", name: "small caps (Russell 2000)" },
    extras: [{ id: "fgcpp", label: "FGCPP" }],
    since: { date: "2024-02-29", label: "Since the Feb 2024 merger" },
    // The price the company itself paid for FG Communities stock in September 2026. Not an offering
    // price and not an exchange minimum: the stock trades well above the $1 Nasdaq floor.
    reference: { value: 5.5, label: "FG Communities subscription price, Sep 2026" },
  },
  funnel: [
    ["Site visits", "ir.fgcommunities.com", "site_sessions"],
    ["Alert sign-ups", "Investor email alerts", "alert_signups"],
    ["Filing downloads", "SEC & Corporate Governance", "filing_downloads"],
    ["Proxy votes cast", "Annual meeting, Nov 30", "proxy_votes"],
  ],
  links: {
    destinations: [
      { url: "https://ir.fgcommunities.com", label: "Investor relations home" },
      {
        // The path ir.fgcommunities.com's own "SEC & Corporate Governance" nav item points to,
        // read from the live site on 2026-11-02. It shared the bare host with the IR home before,
        // which made two <option> rows with one key and silently dropped one from the link builder.
        url: "https://ir.fgcommunities.com/investor-relations/",
        label: "SEC and corporate governance",
      },
      { url: "https://fgcommunities.com", label: "FG Communities operating site" },
      {
        url: "https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=0001591890&type=&dateb=&owner=include&count=40",
        label: "SEC filings · CIK 0001591890",
      },
    ],
    sources: ["linkedin", "x", "facebook", "newsletter", "pr", "proxy"],
    mediums: ["organic", "email", "pr", "partner"],
  },
  footer: {
    disclaimers: [
      "FG Communities Holdings Inc. (Nasdaq: FGC) is the current name of SEC filer CIK 0001591890, formerly FG Nexus Inc., Fundamental Global Inc., FG Financial Group, Inc. and 1347 Property Insurance Holdings, Inc. It is not FG Group Holdings Inc. (CIK 0000946454, formerly Ballantyne Strong), a separate filer that merged into a subsidiary of FG Financial Group on Feb 29, 2024 and filed Form 15-12G on Mar 14, 2024. It is also not FG Communities, Inc., the private North Carolina operator in which the company holds a minority stake.",
      "A significant portion of legacy assets was transferred to a CVR Trust in August 2025 for stockholders of record as of Aug 8, 2025. The five holdings still listed on fg.group are shown here as history and must not be read as assets of current common shareholders. Market capitalisation on the quote strip multiplies the last reported share count (Nov 4, 2026) by whichever price is showing — the Nov 6 close, or the delayed intraday quote when one is carried — so it mixes two dates and moves during the session; the capital block states each input and its date, and the peer table prices every company at the Nov 6 close instead.",
      "Abnormal returns are market-adjusted against IWM; with one stock, few events and four changes of business over the period, they describe this history and do not predict. Risk severities tagged editorial are the assessment of the analyst report of Oct 24, 2026, which rates the company NOT RATED and describes itself as preliminary; they are analytical risk assessments, not findings of misconduct. Nothing here is investment advice.",
    ],
    sources:
      "Sources: SEC EDGAR (CIK 0001591890 and CIK 0000946454) — 10-K for 2025, 10-Q for Q1 and Q2 2026, 8-Ks of Sep 16, Sep 23, Sep 25 and Oct 15, 2026, and the DEF 14A of Oct 9, 2026; ir.fgcommunities.com, fgcommunities.com and fg.group read Oct 25, 2026; Yahoo Finance daily bars; FINRA Reg SHO; Nasdaq short interest; the Botric GEO and site audits of Oct 24, 2026; and the institutional equity research report of Oct 24, 2026 supplied by Amjad.",
  },
};

export default config;
