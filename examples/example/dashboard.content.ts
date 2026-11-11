/* Copy for the FICTIONAL example company. Same shape as a real dashboard's src/dashboard.content.ts:
   replace every line with sourced words for the real company. */
import type { Content } from "@/dash/company";

const content: Content = {
  hero: {
    kicker: "Investor awareness program",
    headline: "A lithium project, explained.",
    summary:
      "Content, investor engagement and social distribution for Example Lithium Corp. (NYSE American: EXLI). Every figure here is example data.",
  },
  intros: {
    schedule:
      "One theme a week, one hero asset, one investor action. Pick a week for its plan, channel mix and drafted posts.",
    library:
      "Drafted posts for every week. Each number comes from a company release, filing or the website, cited on the card. Flags say what to check first. Nothing posts until the company approves it.",
    social:
      "The official channels this program posts to, whether each is connected to the scheduler yet, and every planned and live post.",
    investors:
      "The investor touchpoints in the program, the funnel that measures them, and the answers investors ask for most. Share price is not a campaign metric.",
    visibility:
      "How often AI answer engines name Example Lithium when investors ask about U.S. lithium, who they name instead, and the fixes that close the gap.",
    backlinks:
      "Wire releases, syndication, finance portals, editorial coverage and filings that carry the news, then the outlets still being pitched. Sponsored items are labelled.",
    narrative:
      "What the company already says about itself, the pillars the program builds on, the figures posts may use, and the lines it does not cross.",
    intel:
      "Daily prices since the April listing, every capital-market event set against the market's reaction, peers, retail attention next to trading, and the supply that sits above the stock. Returns are measured against EXBM, a fictional lithium-miners index.",
    peers:
      "Example Lithium against five fictional lithium peers: returns over the same window, liquidity, and how each differs.",
    calendar:
      "The whole programme by date: the twelve weeks, the releases it is built around, and the filing dates it has to work around.",
    strategy:
      "What the company controls that feeds the price: what investors know, who can reach the stock, and how new supply arrives. Example copy.",
    company:
      "What the company is, what it owns, the milestones that matter and the risks the program never hides.",
  },
  touch: [
    [
      "1",
      "IR email alert + deck refresh",
      "Every subscriber gets the launch release.",
      "Company · IR",
      "live",
    ],
    ["3", "Webinar with the CEO", "Live walk-through and Q&A; replay on YouTube.", "IR", "planned"],
    [
      "4",
      "PEA release alert",
      "Subscribers get the PEA the day it is public.",
      "Company",
      "planned",
    ],
    [
      "7",
      "Investor FAQ page",
      "The FAQ below, published on the IR site.",
      "Company · IR",
      "planned",
    ],
    [
      "11",
      "Year-end AMA",
      "Retail questions answered from public information.",
      "Campaign team",
      "planned",
    ],
  ],
  faq: [
    [
      "What is Granite Flats?",
      "A fictional hard-rock spodumene project used to show the template.",
      "Example release",
    ],
    [
      "Is there a reserve?",
      "No. A PEA is the earliest economic study and includes inferred resources.",
      "Example release",
    ],
    [
      "How is the company funded?",
      "About $14.2M in cash at June 30 and roughly 15 months of runway (example figures).",
      "Example 10-Q",
    ],
    [
      "Where do I get updates?",
      "Sign up for email alerts on the investor site.",
      "example.com/investors",
    ],
  ],
  story: {
    paragraphs: [
      "Example Lithium is a fictional single-asset developer. Its Granite Flats project sits next to rail, power and water, has a maiden resource, and is finishing a PEA. In 2026 it listed on the NYSE American, signed a non-binding offtake MOU and a community agreement.",
    ],
    quote: "We would rather be boring and right than exciting and wrong.",
    quoteBy: "the CEO's",
    phases: [
      { when: "Oct 2026 · now", t: "PEA", d: "First economic study. Preliminary." },
      { when: "2027", t: "Prefeasibility", d: "Infill drilling, metallurgy, water." },
      { when: "2028", t: "Feasibility and permits", d: "Mine permits are separate steps." },
      { when: "Later", t: "Financing and build", d: "Not started; not promised." },
    ],
    sources: "Sources: fictional example releases. Dates after today are company targets.",
  },
  pillars: [
    {
      t: "A conventional flowsheet",
      say: "Spodumene, a proven route to battery-grade lithium.",
      proof: ["Example metallurgy results", "Example PEA"],
      who: "Investors",
    },
    {
      t: "Location",
      say: "Rail, power and water next to the deposit.",
      proof: ["12 km to rail (example)", "County road agreement"],
      who: "Everyone",
    },
    {
      t: "Honest money",
      say: "Cash, burn and the next raise, always together.",
      proof: ["$14.2M cash (example)", "~15 months runway"],
      who: "Investors",
    },
    {
      t: "Community",
      say: "Local hiring and roads, in writing.",
      proof: ["Signed community agreement (example)"],
      who: "Community",
    },
  ],
  facts: [
    ["US$640M", "After-tax NPV at 8%, example PEA.", "Example release"],
    ["24.1%", "After-tax IRR, example PEA.", "Example release"],
    ["US$410M", "Initial capital, example PEA.", "Example release"],
    ["$14.2M", "Cash at June 30; always with burn and runway.", "Example 10-Q"],
  ],
  claims: [
    ["PEA economics", ["Company study", "good"], "Use with 'preliminary' and the price deck."],
    ["'Largest lithium project in the state'", ["Unverified", "warn"], "Leave it out."],
    ["Paid research price target", ["Sponsored research", "bad"], "Never cite."],
  ],
  rules: {
    do: [
      "Use figures from the approved facts, with the date and source.",
      "Link the release or filing in every investor post.",
      "Label paid content.",
    ],
    dont: [
      "Mention the share price, targets or 'upside'.",
      "Cite sponsored valuations.",
      "Call the exploration approval a mine permit.",
    ],
  },
  guardrails: {
    note: "A development-stage company with no revenue. These rules keep the program factual.",
    paid: "Anyone paid to publish about EXLI discloses it in the content itself under Section 17(b) of the Securities Act.",
    disclosure:
      "[Publisher] has been compensated [amount and form] by Example Lithium Corp. for this content about Example Lithium Corp. (NYSE American: EXLI). This is not investment advice.",
  },
  verdict: {
    eyebrow: "Diligence conclusion",
    q: "A credible early-stage project with a funding gap. Posts describe progress; they never imply it is done.",
    note: "Example diligence note. No price target endorsed.",
    plus: [
      "Independent engineering behind the PEA",
      "Infrastructure next to the deposit",
      "Community agreement signed",
    ],
    minus: [
      "Funding needed for the PFS",
      "Lithium price has fallen",
      "Water rights not yet granted",
    ],
  },
  kpidefs: [
    [
      "Views",
      "Impressions as each platform reports them, live posts only",
      "Platform analytics",
      "Track; no target in weeks 1–2",
    ],
    [
      "Engagement rate",
      "(Likes + reposts + replies + clicks) ÷ views",
      "Platform analytics",
      "2% LinkedIn, 1% X",
    ],
    [
      "IR site visits",
      "Tagged sessions on the investor site",
      "IR site analytics",
      "+50% on the baseline by week 12",
    ],
    [
      "AI visibility",
      "Score across 12 prompts and 5 engines",
      "Answer-engine audit",
      "+15 points by week 12",
    ],
  ],
  roles: [
    ["Example Lithium", "Owns the accounts, approves every post", "ir@example.com"],
    ["Example IR Partners", "Investor site, alerts, webinar", "Through the company"],
    ["Campaign team", "Drafts, links, scheduling, this dashboard", "Through this dashboard"],
  ],
  visibility: {
    corrections: [
      "The audit lists the wrong CEO for Example Lithium; the company site names Jane Example (example).",
      "It calls Granite Flats a brine project; it is hard-rock spodumene (example).",
    ],
  },
  intel: {
    periods: [
      { label: "As Example Minerals", from: "2026-04-01", to: "2026-05-31" },
      { label: "As Example Lithium", from: "2026-06-01" },
      { label: "Since the offering", from: "2026-05-12" },
      { label: "Last 90 days", days: 90, note: "Rolling: counted back from the latest bar." },
    ],
    headline: ["What the tape says.", "What PR did, and what moves liquidity."],
    social: {
      otherIssuer: "$EXLI posts about another issuer",
      otherIssuerNote: "Symbol collision",
      venueWarning: "Request a correction from StockTwits.",
    },
    targets: {
      "20-day average volume": "250K shares a day",
      "20-day average $ volume": "$1M a day",
      "Daily float turnover": "1.5%+",
      "Institutional ownership": "10%+",
      "Unpaid analysts covering": "1+",
      "Short interest": "Track; no target",
      "StockTwits watchers": "1,000",
      "IR alert sign-ups (program)": "500",
      "Est. spread (high/low)": "Under 1.5%",
    },
    scorecard: [
      { measure: "20-day average volume", compute: "adv20" },
      { measure: "20-day average $ volume", compute: "dadv20" },
      { measure: "Median $ volume, 60 sessions", compute: "medDv60", target: "$1M a day" },
      { measure: "Sessions to trade 100K shares", compute: "sessionsTo100k", target: "Under 1" },
      { measure: "Daily float turnover", compute: "turnover" },
      { measure: "Institutional ownership", compute: "inst" },
      {
        measure: "Unpaid analysts covering",
        value: "0",
        source: "Coverage list (example)",
        target: "1+",
      },
      { measure: "Short interest", compute: "short" },
      { measure: "Short share of volume (20d)", compute: "shortVolShare" },
      { measure: "Closes under the offer price", compute: "refStreak", target: "None" },
      { measure: "Warrants outstanding", compute: "warrantsOut", target: "Track" },
      { measure: "Options outstanding", compute: "optionsOut", target: "Track" },
      { measure: "StockTwits watchers", compute: "watchers" },
      { measure: "IR alert sign-ups (program)", compute: "alerts" },
      { measure: "Est. spread (high/low)", compute: "spread" },
    ],
    targetBy: "Jun 30, 2027",
    strategy: [
      {
        t: "1 · Fix the plumbing",
        w: "Oct – Nov 2026",
        owner: "Campaign team",
        why: "Investors who look for EXLI should find current data and a working IR site.",
        items: [
          [
            "Correct the data vendors",
            "Show the NYSE American listing everywhere.",
            "Vendors correct: all",
          ],
          ["Repair the IR site", "Every release one click away.", "IR pages with content: all"],
        ],
      },
      {
        t: "2 · Close the information gap",
        w: "Oct 2026 – Jan 2027",
        why: "Explain the PEA and the funding path plainly.",
        items: [
          [
            "Explain the financing path",
            "How the PFS is funded and what it means for holders.",
            "Funding-path section in the deck",
          ],
          [
            "Keep a steady cadence",
            "One factual milestone every two to four weeks.",
            "News gaps over 30 days: 0",
          ],
        ],
      },
    ],
    never: [
      "Run or pay for promotion meant to raise the share price.",
      "Pay for coverage without the Section 17(b) disclosure in the content itself.",
      "Talk price, targets or 'undervalued' in any channel.",
    ],
  },
};

export default content;
