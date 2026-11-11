/**
 * The prompt set behind the analyst console's card grid.
 *
 * One pill per research area, matching what this dashboard actually carries, so every prompt has a
 * dataset behind it rather than being a generic question about a small-cap holding company. The eyebrow
 * on each card reads "FGC <TAG>", where the tag names the thing being asked about — the same two-part
 * label the design uses.
 *
 * These are questions, not answers. Each one is written so that the honest reply is reachable from
 * `src/dashboard.data.json` plus live web results, and several are written so that the honest reply is
 * "the filing does not say" — a console that can only ask answerable questions teaches the reader that
 * everything is known.
 *
 * Three things about FGC that the wording has to respect, because getting them wrong is how this page
 * would mislead someone:
 *
 * - **FG Communities Holdings Inc. (Nasdaq: FGC) is not FG Group Holdings, and not FG Communities, Inc.**
 *   The first is a separate, deregistered filer; the second is the private North Carolina operator the
 *   issuer holds a minority stake in. Prompts name the entity they mean.
 * - **The digital-asset business is gone**, sold in full by June 30 2026 and reported as discontinued
 *   operations. A crypto question here is a question about something the company has exited.
 * - **The site audit in this dataset measures fg.group**, the legacy site, not the issuer's own
 *   ir.fgcommunities.com. The digital prompts are written so that fact surfaces rather than being
 *   papered over.
 */

export type Area = {
  key: string;
  label: string;
  /** Shown under the headline when this area is selected. */
  blurb: string;
};

export type Prompt = {
  area: string;
  /** The eyebrow's second word: what the question is about. */
  tag: string;
  q: string;
};

export const AREAS: Area[] = [
  {
    key: "snapshot",
    label: "Snapshot",
    blurb: "What this company now is, after three names and an exited business.",
  },
  {
    key: "financials",
    label: "Financials",
    blurb: "Cash, losses and a balance sheet that shrank on purpose.",
  },
  {
    key: "capital",
    label: "Capital",
    blurb: "A share count cut by buyback, and the preferred sitting above it.",
  },
  {
    key: "strategy",
    label: "Strategy",
    blurb: "Affordable housing: what has actually been bought, and with what.",
  },
  {
    key: "ownership",
    label: "Ownership",
    blurb: "Who holds the stock, who votes it, and what the proxy discloses.",
  },
  {
    key: "peers",
    label: "Peers",
    blurb: "Five manufactured-housing names, and whether they are comparable at all.",
  },
  {
    key: "risks",
    label: "Risks",
    blurb: "The register, and what a sceptical reader would raise first.",
  },
  {
    key: "market",
    label: "Market",
    blurb: "How FGC and FGCPP trade, and what the short data shows.",
  },
  {
    key: "digital",
    label: "Digital",
    blurb: "Whether the company can be found online — and which site was measured.",
  },
];

export const PROMPTS: Prompt[] = [
  // ---------------------------------------------------------------- snapshot
  {
    area: "snapshot",
    tag: "IDENTITY",
    q: "This filer has carried five names and now trades as FGC and FGCPP. Walk through the renames with their dates, and say plainly which entity today's financial statements belong to.",
  },
  {
    area: "snapshot",
    tag: "CONFUSION",
    q: "FG Communities Holdings, FG Group Holdings and FG Communities, Inc. are three different things. What is each one, which does this dashboard report, and where would a careless reader mix them up?",
  },
  {
    area: "snapshot",
    tag: "BUSINESS",
    q: "The company describes itself as a merchant bank and real-estate focused operating company. What does it actually own today, and how much of that is operating business rather than securities?",
  },
  {
    area: "snapshot",
    tag: "EXIT",
    q: "All digital assets were sold by June 30 2026. What did that exit cost, how much of the H1 loss came from it, and what is left on the balance sheet from it?",
  },
  {
    area: "snapshot",
    tag: "TICKERS",
    q: "FGNX became FGC and FGNXP became FGCPP at the open on September 28 2026. Does any figure in this dataset straddle that change in a way that would confuse a chart?",
  },
  {
    area: "snapshot",
    tag: "SIZE",
    q: "With total assets of $59.8M and 4,575,300 common shares outstanding, what size of company is this, and what does that imply about index membership and analyst coverage?",
  },
  {
    area: "snapshot",
    tag: "MISSION",
    q: "The company states a mission to preserve and improve affordable housing in the United States. How much of its balance sheet is actually deployed against that mission today?",
  },
  {
    area: "snapshot",
    tag: "PEOPLE",
    q: "Kyle Cerminara is chairman and CEO and Mark D. Roberson is CFO. What do the filings in this dataset say about their other roles, and does the dataset support any claim about their track record?",
  },
  {
    area: "snapshot",
    tag: "CVR",
    q: "A CVR Trust was created in August 2025 for holders of record on August 8 2025. What is a current buyer of FGC not getting, and does this dataset say what the trust still holds?",
  },
  {
    area: "snapshot",
    tag: "CADENCE",
    q: "Which dated events does this dashboard know about between now and the end of the year, and which of them are confirmed rather than expected?",
  },
  {
    area: "snapshot",
    tag: "GAPS",
    q: "Which three things about this company does this dashboard carry no figure for, named as the missing figure rather than as a topic?",
  },
  {
    area: "snapshot",
    tag: "PITCH",
    q: "Compare the bull case and the bear case using only figures in this dataset, and say which figures each one depends on most.",
  },

  // -------------------------------------------------------------- financials
  {
    area: "financials",
    tag: "CASH",
    q: "Cash was $35.1M at September 30 2026 against an operating outflow of $11.3M for the nine months. At that rate, how long does the cash last, and what else is in the balance sheet that could fund operations?",
  },
  {
    area: "financials",
    tag: "LOSS",
    q: "The nine-month 2026 net loss was $57.3M, of which $43.7M is discontinued operations, and the third quarter alone lost only $0.4M. What does the $13.6M of continuing-operations loss tell you about the business being kept?",
  },
  {
    area: "financials",
    tag: "DEFICIT",
    q: "Accumulated deficit is $127.1M against additional paid-in capital of $217.1M. What does that pair say about how much capital has been raised and how much of it has been lost?",
  },
  {
    area: "financials",
    tag: "SHRINK",
    q: "Total liabilities fell from $20.4M to $4.5M and total assets are $59.8M. Was this balance sheet deliberately shrunk, and what does the dataset show was disposed of?",
  },
  {
    area: "financials",
    tag: "RECEIVABLE",
    q: "The $15.0M receivable from assets sold carried at June 30 2026 is gone and investing activities brought in $64.2M over the nine months. Was it collected in full, and does the dataset show anything still owed?",
  },
  {
    area: "financials",
    tag: "EQUITY",
    q: "Equity holdings went from $14.7M at December 31 2025 to $24.3M at June 30 2026 and back to $19.4M at September 30 2026, with an $8.2M loss on equity holdings over the nine months. What are these holdings, and does this dataset say whether the moves are purchases, disposals or marks?",
  },
  {
    area: "financials",
    tag: "DEBT",
    q: "Short-term debt, net is $1.8M. For a company with $35.1M of cash, is this debt worth attention at all, and what are its terms?",
  },
  {
    area: "financials",
    tag: "BOOK",
    q: "Total stockholders' equity is $55.3M. Explain what book value per common share comes to after the preferred's claim, and state every assumption that calculation needs.",
  },
  {
    area: "financials",
    tag: "QUALITY",
    q: "How much of the $55.3M of equity is cash and marketable securities, how much is harder to value, and which line items cannot be classified from this dataset at all?",
  },
  {
    area: "financials",
    tag: "Q3",
    q: "Q3 2026 results are expected around November 16 2026. Which specific line items would most change the picture this dashboard shows, and what would you watch for?",
  },
  {
    area: "financials",
    tag: "REVENUE",
    q: "What revenue does this company report from continuing operations, and what does it mean if this dataset carries no revenue figure at all?",
  },
  {
    area: "financials",
    tag: "SEGMENTS",
    q: "Does the dataset support a segment breakdown between the merchant-banking activity and the housing activity? If not, what would be needed to build one?",
  },

  // ----------------------------------------------------------------- capital
  {
    area: "capital",
    tag: "BUYBACK",
    q: "About 48% of the common stock was repurchased through November 4 2026 under a $200M programme. What did that cost, what is left of the authorisation, and who sold?",
  },
  {
    area: "capital",
    tag: "TREASURY",
    q: "Treasury stock stands at $41.4M. What average price per share does that imply against the shares repurchased, and how does it compare with where the stock trades now?",
  },
  {
    area: "capital",
    tag: "AUTHORISED",
    q: "The balance sheet states 180,000,000,000 common shares authorised against 4,594,068 outstanding. Is that a real authorisation or a filing artefact, and what would it permit if real?",
  },
  {
    area: "capital",
    tag: "PREFERRED",
    q: "There are 601,412 Series A preferred shares at $25.00, a $15.0M liquidation claim, paying $2.00 a share a year. What does that preferred cost the common each year, and where does it rank?",
  },
  {
    area: "capital",
    tag: "DIVIDEND",
    q: "The next Series A preferred dividend is payable December 15 2026. What is the quarterly cash cost, and is it covered by cash on hand and by earnings?",
  },
  {
    area: "capital",
    tag: "WARRANTS",
    q: "898,600 warrants are outstanding at a weighted average exercise price of $26.44. How far out of the money are they, and what would they do to the share count if exercised?",
  },
  {
    area: "capital",
    tag: "OPTIONS",
    q: "3,200 options are outstanding at $394.06 with an aggregate intrinsic value of $0. What does that exercise price tell you about this company's share-price history?",
  },
  {
    area: "capital",
    tag: "DILUTION",
    q: "Add up every instrument in this dataset that could become a common share. What is the fully diluted count, and how much of it is actually likely to convert?",
  },
  {
    area: "capital",
    tag: "COUNT",
    q: "The share count used here is as of September 14 2026. What has happened since that date that could have changed it, and how stale is the figure?",
  },
  {
    area: "capital",
    tag: "MARKETCAP",
    q: "This dashboard warns that market capitalisation mixes a September share count with an October close. How large is that mismatch in practice, and does it change any conclusion?",
  },
  {
    area: "capital",
    tag: "RETURNS",
    q: "Between the buyback and the preferred dividend, how much capital has been returned to security holders in 2026, and to which class of holder?",
  },
  {
    area: "capital",
    tag: "RAISE",
    q: "If this company needed capital tomorrow, what does the dataset suggest it could raise against, and what does the state of the warrants and options say about equity issuance?",
  },

  // ---------------------------------------------------------------- strategy
  {
    area: "strategy",
    tag: "PIVOT",
    q: "The company exited digital assets and moved to affordable housing in the same year. What evidence in this dataset shows the housing business is real rather than announced?",
  },
  {
    area: "strategy",
    tag: "ACQUIRED",
    q: "Two communities were acquired in October 2026, at Garner and Mars Hill, North Carolina. What did they cost, how many home sites do they carry, and does the filing say?",
  },
  {
    area: "strategy",
    tag: "STAKE",
    q: "The company put $10.0M into FG Communities, Inc. for about 1.8 million units. What does it own as a result, and does this dataset say what that stake is worth today?",
  },
  {
    area: "strategy",
    tag: "TWOTRACK",
    q: "Management describes a two-part strategy: direct acquisitions and the investment in FG Communities, Inc. Which of the two has more capital behind it today?",
  },
  {
    area: "strategy",
    tag: "TAM",
    q: "Management estimates the U.S. affordable-housing community market at more than $500 billion. How should a reader treat that number, and what is it a market for exactly?",
  },
  {
    area: "strategy",
    tag: "OPERATOR",
    q: "FG Communities, Inc. is described as operating 96 communities with over 4,000 home sites. Whose figure is that, which entity does it describe, and does the issuer consolidate it?",
  },
  {
    area: "strategy",
    tag: "PACE",
    q: "At two communities acquired in October, what acquisition pace would be needed for housing to dominate this balance sheet, and does the cash position support it?",
  },
  {
    area: "strategy",
    tag: "FUNDING",
    q: "How are these acquisitions being funded — cash, debt, equity, or the proceeds of the digital-asset sale — and can the money be traced through this dataset?",
  },
  {
    area: "strategy",
    tag: "MERCHANT",
    q: "What does the merchant-banking half of the description actually consist of now, and is there evidence of activity in 2026 beyond holding securities?",
  },
  {
    area: "strategy",
    tag: "MOAT",
    q: "What, if anything, in this dataset suggests this company can acquire land-lease communities on better terms than a larger REIT can?",
  },
  {
    area: "strategy",
    tag: "GEOGRAPHY",
    q: "Both acquisitions are in North Carolina and the company is headquartered in Charlotte. Is this a regional strategy by design, and does the dataset say?",
  },
  {
    area: "strategy",
    tag: "EXECUTION",
    q: "What would have to be true twelve months from now for this pivot to be judged a success, stated as figures this dashboard could actually check?",
  },

  // --------------------------------------------------------------- ownership
  {
    area: "ownership",
    tag: "INSIDERS",
    q: "Officers and directors as a group — ten individuals — hold 7.6%, or 356,997 shares, per the October 9 2026 proxy. Is that alignment meaningful at this size?",
  },
  {
    area: "ownership",
    tag: "INSTITUTIONS",
    q: "What does the proxy disclose about institutional holders above 5%, and what does this dashboard deliberately not state about total institutional ownership?",
  },
  {
    area: "ownership",
    tag: "FLOAT",
    q: "After a buyback of roughly 48% of the common, what is the free float, and why might this dashboard decline to state a float figure at all?",
  },
  {
    area: "ownership",
    tag: "CONTROL",
    q: "Does any holder or group control this company in practice, judged on the proxy's disclosed holdings rather than on inference?",
  },
  {
    area: "ownership",
    tag: "MEETING",
    q: "The annual meeting is on November 30 2026, virtual, at 10:00 a.m. ET. What is on the agenda, and which items would matter to a common holder?",
  },
  {
    area: "ownership",
    tag: "RECORD",
    q: "Proxy holdings are as of the October 1 2026 record date. What could have changed between that date and now, and how would a reader find out?",
  },
  {
    area: "ownership",
    tag: "BUYBACK",
    q: "A buyback of 48% of the shares concentrates every remaining holder. Did insiders' percentage ownership rise as a result, and does the dataset let you tell?",
  },
  {
    area: "ownership",
    tag: "PREFERRED",
    q: "Who holds the 601,412 Series A preferred shares, do they vote, and what does this dataset decline to disclose about them?",
  },
  {
    area: "ownership",
    tag: "ALIGNMENT",
    q: "Compare what management owns with what management is paid, as far as this dataset allows, and say which half of that comparison is missing.",
  },
  {
    area: "ownership",
    tag: "RELATED",
    q: "The issuer holds a stake in FG Communities, Inc., a private operator sharing its name. What related-party questions does that raise, and what does the dataset disclose?",
  },
  {
    area: "ownership",
    tag: "BOARD",
    q: "What does this dataset say about the board — size, independence, tenure — and what would you need the proxy itself to answer?",
  },
  {
    area: "ownership",
    tag: "SHORTS",
    q: "Short interest has been tracked across 24 bi-monthly settlements. Against a float this small, what does the short position represent in days of volume?",
  },

  // ------------------------------------------------------------------- peers
  {
    area: "peers",
    tag: "SET",
    q: "This dashboard benchmarks FGC against ELS, SUI, UMH, LEGH and CVCO. Are these genuinely comparable, and which is the weakest comparison?",
  },
  {
    area: "peers",
    tag: "SCALE",
    q: "How many orders of magnitude separate FGC from Equity LifeStyle and Sun Communities, and does any per-share comparison survive that gap?",
  },
  {
    area: "peers",
    tag: "UMH",
    q: "UMH Properties is the closest analogue by model. Compare it with FGC on the figures this dataset carries, and say where the comparison breaks down.",
  },
  {
    area: "peers",
    tag: "BUILDERS",
    q: "Legacy Housing and Cavco build manufactured homes rather than own communities. Why are they in this peer set, and what do they tell you that the REITs do not?",
  },
  {
    area: "peers",
    tag: "REIT",
    q: "The peer REITs are taxed as REITs; FGC is not a REIT. What does that structural difference do to a valuation comparison?",
  },
  {
    area: "peers",
    tag: "MULTIPLE",
    q: "On the figures available here, can any valuation multiple for FGC be computed that is comparable with the peers, and if not, exactly which inputs are missing?",
  },
  {
    area: "peers",
    tag: "RETURNS",
    q: "Compare FGC's share price performance with the peer set and with IWM over the window this dataset covers, and say what the comparison is worth given the corporate changes.",
  },
  {
    area: "peers",
    tag: "QUALITY",
    q: "Which of the five peers would a reader be most misled by if they assumed FGC was simply a smaller version of it?",
  },
  {
    area: "peers",
    tag: "ENTRY",
    q: "What do the peers' own disclosures suggest about cap rates and acquisition pricing for land-lease communities, and does this dataset carry any of that?",
  },
  {
    area: "peers",
    tag: "CONSOLIDATION",
    q: "Is the land-lease community market consolidating, what would that mean for a sub-scale acquirer like FGC, and which part of the answer comes from this dataset rather than from the web?",
  },
  {
    area: "peers",
    tag: "ABSENT",
    q: "Which comparable company is missing from this peer set, and what would adding it show that the current five do not?",
  },
  {
    area: "peers",
    tag: "BASIS",
    q: "The peer market capitalisations here are built from two dated inputs each rather than scraped. Why does that matter, and how stale are they?",
  },

  // ------------------------------------------------------------------- risks
  {
    area: "risks",
    tag: "TOP",
    q: "Of the risks this dashboard registers, which three would most change the investment case if they occurred, and how would you see them coming?",
  },
  {
    area: "risks",
    tag: "BASIS",
    q: "Some risk severities here are tagged as this dashboard's own judgement rather than sourced. Which are they, and should a reader weight them differently?",
  },
  {
    area: "risks",
    tag: "SCALE",
    q: "What are the risks specific to being this small — index exclusion, liquidity, coverage, listing standards — and which does the dataset actually evidence?",
  },
  {
    area: "risks",
    tag: "KEYMAN",
    q: "How dependent is this company on Kyle Cerminara specifically, and what does the dataset show rather than imply?",
  },
  {
    area: "risks",
    tag: "LISTING",
    q: "Does anything in this dataset bear on continued Nasdaq listing compliance — price, equity, holders — answering only from what is actually recorded?",
  },
  {
    area: "risks",
    tag: "EXECUTION",
    q: "The housing strategy is two acquisitions old. What is the execution risk in scaling it, and what evidence would retire that risk?",
  },
  {
    area: "risks",
    tag: "LEGACY",
    q: "What legacy exposures remain from the digital-asset business and the earlier insurance operations, and does the dataset show them as fully closed?",
  },
  {
    area: "risks",
    tag: "CONCENTRATION",
    q: "How concentrated is this balance sheet in a handful of positions, and what happens to book value if the largest is marked down by half?",
  },
  {
    area: "risks",
    tag: "GOVERNANCE",
    q: "What governance risks follow from an authorised share count of 180 billion against 4.7 million outstanding?",
  },
  {
    area: "risks",
    tag: "RELATED",
    q: "What is the risk in holding a stake in a private company that shares the issuer's name and is run in the same orbit, and by what mechanism would it bite?",
  },
  {
    area: "risks",
    tag: "DISCLOSURE",
    q: "Where does this dashboard flag a figure as uncertain, stale or unverified, and which of those flags matters most?",
  },
  {
    area: "risks",
    tag: "UNKNOWN",
    q: "What is the most important risk that would not appear anywhere in this dataset, and how would a reader go looking for it?",
  },

  // ------------------------------------------------------------------ market
  {
    area: "market",
    tag: "PRICE",
    q: "Explain how FGC has traded over the window this dataset covers, and what the corporate changes in that window do to the meaning of the line.",
  },
  {
    area: "market",
    tag: "SINCE",
    q: "This dashboard measures performance from the February 29 2024 merger rather than from the start of the price history. Why, and what would the other framing have shown?",
  },
  {
    area: "market",
    tag: "PREFERRED",
    q: "Compare FGCPP with FGC over the same window. What does the preferred's behaviour say about how the market prices this capital structure?",
  },
  {
    area: "market",
    tag: "BENCHMARK",
    q: "FGC is benchmarked against IWM. Is a small-cap index the right benchmark for a company that changed businesses twice, and what would be better?",
  },
  {
    area: "market",
    tag: "LIQUIDITY",
    q: "On the volume this dataset records, how long would it take to build or exit a $1M position without moving the price?",
  },
  {
    area: "market",
    tag: "SHORT",
    q: "Walk through the short-interest history across the 24 settlements recorded here. What is the trend, and what might explain it?",
  },
  {
    area: "market",
    tag: "DAYSCOVER",
    q: "This dashboard states the short share count but declines to state days-to-cover. Why does it decline, and what are the two figures that disagree?",
  },
  {
    area: "market",
    tag: "REGSHO",
    q: "Daily short volume is tracked across 20 sessions from FINRA Reg SHO. What does daily short volume actually measure, and how is it commonly misread?",
  },
  {
    area: "market",
    tag: "EVENTS",
    q: "Which corporate events in this dataset carry dates, and did the share price visibly respond to any of them?",
  },
  {
    area: "market",
    tag: "PEERMOVE",
    q: "Did FGC move with its manufactured-housing peers over this window, or independently? What does the answer suggest about how the market classifies it?",
  },
  {
    area: "market",
    tag: "NAV",
    q: "Can a defensible NAV per share be built from this dataset — with which inputs, at which dates — and why does this dashboard decline to publish a single figure?",
  },
  {
    area: "market",
    tag: "COVERAGE",
    q: "What does the dataset suggest about analyst and media coverage of FGC, and what does thin coverage do to price discovery at this size?",
  },

  // ----------------------------------------------------------------- digital
  {
    area: "digital",
    tag: "SUBJECT",
    q: "The AI-visibility audit in this dataset measures fg.group, not the issuer's own ir.fgcommunities.com. Whose digital footprint has actually been measured, and what follows for the reader?",
  },
  {
    area: "digital",
    tag: "SCORE",
    q: "The audited site scores 32 out of 100 on AI visibility. What does that score mean in the audit's own terms, and what is driving it down?",
  },
  {
    area: "digital",
    tag: "MISMATCH",
    q: "The audited site's profile is cinema screens, taxi advertising and reinsurance. Why does that not describe the company this dashboard reports, and what does the mismatch cost?",
  },
  {
    area: "digital",
    tag: "NAMING",
    q: "Across the prompts tested, how often do the AI engines name the company at all, and on which kinds of question do they name it?",
  },
  {
    area: "digital",
    tag: "CITED",
    q: "Being named and being cited are two different signals in this audit. Explain the difference, and say which one this company does worse on.",
  },
  {
    area: "digital",
    tag: "SOURCES",
    q: "Which domains are the assistants citing instead, and how many of them belong to competitors rather than to neutral sources?",
  },
  {
    area: "digital",
    tag: "OWNED",
    q: "How much of the citation footprint is the company's own site quoted back to it, rather than a third party vouching for it, and why does that distinction matter?",
  },
  {
    area: "digital",
    tag: "STALE",
    q: "The legacy site's own structured data says it was last modified before the merger that ended that company. What does a stale site do to how an AI engine describes the group today?",
  },
  {
    area: "digital",
    tag: "IR",
    q: "What does this dataset say about ir.fgcommunities.com and fgcommunities.com as properties, and what is not known about them because they were not audited?",
  },
  {
    area: "digital",
    tag: "READINESS",
    q: "The readiness read gives a trust-stack grade and a crawler check. Which components are weakest, and are the crawlers able to reach the site at all?",
  },
  {
    area: "digital",
    tag: "FIX",
    q: "Of the fixes the audit recommends, which would a company that no longer owns the audited businesses actually act on, and which are irrelevant?",
  },
  {
    area: "digital",
    tag: "PROJECTION",
    q: "The audit projects a score improvement if its recommendations are followed. How should a reader treat a vendor's projection of its own recommendations?",
  },
];

export const byArea = (area: string) => PROMPTS.filter((p) => p.area === area);

/**
 * Nine prompts for the grid, rotating by `seed` so "Regenerate prompts" shows a different nine rather
 * than reshuffling the same ones. Deterministic, so a reload does not silently change the page.
 */
export function pickPrompts(area: string, seed: number, n = 9): Prompt[] {
  const all = byArea(area);
  if (all.length <= n) return all;
  const start = (seed * n) % all.length;
  return Array.from({ length: n }, (_, i) => all[(start + i) % all.length]!);
}
