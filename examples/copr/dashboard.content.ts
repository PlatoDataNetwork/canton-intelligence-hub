/* COPR copy: Idaho Copper releases, filings, idaho-copper.com, and the Oct 14, 2026 COPR consolidated deep
   dive. Everything company-specific that is words, not data. The engine reads the default export. */
import type { Content } from "@/dash/company";

const PILLARS = [
  {
    t: "A redesigned project",
    say: "The updated PEA starts smaller, sorts the rock before the mill and mines the best material first.",
    proof: [
      "After-tax NPV8 US$1.88B, IRR 18.5% (preliminary)",
      "Initial capital US$1.17B + US$658M in Year 5",
      "Barr Engineering Co. directed the study",
    ],
    who: "Investors",
  },
  {
    t: "Sort before you grind",
    say: "Sensors reject waste rock early, so a smaller plant processes better feed.",
    proof: [
      "MineSense XRF testwork confirmed applicability (2024)",
      "Published test interval: 0.175% → 0.583% MoS₂ in the sorted feed",
      "Pilot-scale testing planned next",
    ],
    who: "Investors, industry",
  },
  {
    t: "Copper and molybdenum",
    say: "CuMo is a two-metal story, and molybdenum carries much of the value.",
    proof: [
      "41.6M lb Cu and 30.5M lb Mo a year, first 21 years",
      "China ~56% of world Mo output, U.S. ~18% (company-cited)",
      "Company backs adding Mo to the Critical Minerals List",
    ],
    who: "Generalist investors",
  },
  {
    t: "Domestic supply",
    say: "The U.S. imports a growing share of its copper while electrification needs more.",
    proof: [
      "Import reliance 46% in 2023, 37% in 2019 (company-cited)",
      "EVs use ~4× the copper of a conventional car",
      "A wind turbine uses nearly 5 tons",
    ],
    who: "Everyone",
  },
  {
    t: "Built in Idaho",
    say: "An Idaho project with an Idaho team, a new board and a clear next step.",
    proof: [
      "~2,640 acres in Boise County; 126 unpatented + 6 patented claims",
      "NYSE American since Jul 2, 2026",
      "Five independent directors, independent audit committee",
    ],
    who: "Investors, community",
  },
];
const FACTS: [string, string, string][] = [
  [
    "US$1.88B",
    "After-tax NPV at an 8% discount rate, updated PEA base case. Pre-tax US$2.31B.",
    "Release, Oct 14, 2026",
  ],
  ["18.5%", "After-tax IRR, base case. Pre-tax 19.8%.", "Release, Oct 14, 2026"],
  [
    "US$1.17B",
    "Initial pre-production capital, plus US$658M of expansion capital in Year 5.",
    "Release, Oct 14, 2026",
  ],
  ["5.9 yrs", "Payback from the start of production.", "Release, Oct 14, 2026"],
  ["46 yrs", "Mine life in the updated PEA.", "Release, Oct 14, 2026"],
  [
    "41.6M lb",
    "Average annual copper, first 21 years. Molybdenum 30.5M lb, silver 1.36M oz.",
    "Release, Oct 14, 2026",
  ],
  [
    "$5 · $25 · $50",
    "Price deck: copper $/lb, molybdenum $/lb, silver $/oz. State it with any economic figure.",
    "Release, Oct 14, 2026",
  ],
  [
    "−US$4.30/lb",
    "Copper C1 cash cost, by-product basis (AISC −US$3.91/lb). Credits from molybdenum and silver.",
    "Release, Oct 14, 2026",
  ],
  ["2028", "Targeted Prefeasibility Study completion; most work in 2027.", "Release, Oct 14, 2026"],
  [
    "~2,640 acres",
    "CuMo land position: 126 unpatented federal lode claims and 6 patented claims.",
    "Sep 1 and Sep 22, 2026 releases",
  ],
  [
    "15,000 ft",
    "Exploration drilling targeted this season under the USFS approval. Exploration only.",
    "Release, Sep 22, 2026",
  ],
  [
    "~US$18.0M",
    "Gross proceeds of the July 2026 underwritten offering at $4.85.",
    "Closing release, Jul 6, 2026",
  ],
  [
    "US$12.1M",
    "Cash at July 31, 2026. Revenue $0; six-month net loss US$3.7M; at least US$20M more needed over 12 months. Always together.",
    "10-Q, quarter ended Jul 31, 2026",
  ],
  [
    "46%",
    "U.S. copper import reliance in 2023 (37% in 2019). Company-cited; add the USGS citation.",
    "idaho-copper.com/about",
  ],
];
const CLAIMS: [string, [string, string], string][] = [
  [
    "Updated PEA economics (NPV, IRR, capex)",
    ["Company study", "good"],
    "Use with 'preliminary', the price deck, and 'includes inferred resources'.",
  ],
  [
    "'One of the largest undeveloped copper deposits in the western hemisphere'",
    ["Company claim, 2020", "warn"],
    "Attribute to the company and the superseded 2020 PEA, or leave it out.",
  ],
  [
    "Negative copper cash cost",
    ["By-product accounting", "warn"],
    "Explain the credits. Never 'free copper'.",
  ],
  [
    "2020 vs 2026 comparison",
    ["Not like-for-like", "warn"],
    "Different price decks, cost years and scope. Never credit the whole gap to sorting.",
  ],
  [
    "USFS approval",
    ["Exploration only", "warn"],
    "Never 'permitted mine'. Mention the court challenge when permits are the topic.",
  ],
  [
    "Ore sorting results",
    ["Test interval", "warn"],
    "One interval, not a project average. Pilot-scale proof is still to come.",
  ],
  [
    "Diamond Equity $22.75 / $22.60 valuation",
    ["Sponsored research", "bad"],
    "Never cite. The company pays $50,000 a year for it.",
  ],
  [
    "Molybdenum drives the value",
    ["Deep dive arithmetic", "good"],
    "Say it plainly. The ~73% figure needs company sign-off first.",
  ],
];
const RULES = {
  do: [
    "Use figures from the approved facts, with the date and source.",
    "Put 'preliminary' and the price deck next to every NPV, IRR or capex figure.",
    "Link the release, the filing or ir.idaho-copper.com in every investor post.",
    "Write 'NYSE American: COPR' to separate the company from Coppernico Metals.",
    "Put cash, the net loss and the stated funding need together whenever money comes up.",
    "Wait until a release is public before posting anything from it.",
  ],
  dont: [
    "Mention the share price, volume, targets or 'upside'; no 'buy', 'undervalued', rockets or charts.",
    "Cite sponsored research valuations, or any valuation.",
    "Call the exploration approval a mine permit, or the PEA a feasibility study.",
    "Describe the court case as resolved, or say the challenge 'lacks merit' as fact.",
    "Promise drilling, pilot or PFS dates the company has not published.",
    "Post investor content in a quiet period counsel sets before a filing.",
  ],
};
const TOUCH: [string, string, string, string, string][] = [
  [
    "1",
    "IR email alert + deck refresh",
    "Every subscriber gets the PEA on release day; the deck matches the new study.",
    "Company · MZ Group",
    "live",
  ],
  [
    "2",
    "PEA webinar with the CEO",
    "Live walk-through and Q&A; replay on YouTube and the IR site.",
    "MZ Group",
    "planned",
  ],
  [
    "4",
    "Ask the CEO on X Spaces",
    "Retail questions answered from public information.",
    "Campaign team · counsel",
    "planned",
  ],
  [
    "5",
    "Supply-and-demand one-pager",
    "A one-page handout for conferences and one-on-ones.",
    "Campaign team",
    "planned",
  ],
  [
    "7",
    "Technical report alert",
    "Subscribers and followers get the filed report the day it is public.",
    "Company",
    "planned",
  ],
  [
    "8",
    "Investor FAQ page",
    "The FAQ below, published on the IR site.",
    "Company · MZ Group",
    "planned",
  ],
  [
    "9",
    "Conference and one-on-one requests",
    "Institutional meetings after the study and the filing.",
    "MZ Group",
    "planned",
  ],
  ["10", "Quarterly update", "10-Q summary with cash and funding needs.", "Company", "planned"],
  [
    "12",
    "CEO year-end letter",
    "2026 recap and 2027 plan to every subscriber.",
    "Company",
    "planned",
  ],
];
const FAQ: [string, string, string][] = [
  [
    "What did the updated PEA find?",
    "In the base case, an after-tax NPV of US$1.88 billion at an 8% discount rate, an 18.5% after-tax IRR, initial capital of US$1.17 billion plus US$658 million in Year 5, a 5.9-year payback and a 46-year mine life. It assumes copper at $5.00/lb, molybdenum at $25/lb and silver at $50/oz.",
    "Release, Oct 14, 2026",
  ],
  [
    "Is this a reserve or a feasibility study?",
    "No. A PEA is the earliest economic study. It includes inferred resources, which are too speculative geologically to be classified as reserves, and its results may not be realized. The next study is the Prefeasibility Study, with completion targeted for 2028.",
    "Release, Oct 14, 2026",
  ],
  [
    "What changed from the 2020 study?",
    "A smaller first-phase plant, sensor-based ore sorting ahead of the mill, and a re-sequenced mine plan. The 2026 study, directed by Barr Engineering Co., supersedes the 2020 PEA. The two use different prices and cost years.",
    "Release, Oct 14, 2026",
  ],
  [
    "Why is the copper cash cost negative?",
    "Revenue from molybdenum and silver is credited against the cost of producing copper. Mining and processing still cost money; the figure shows how much the by-products are expected to contribute at the assumed prices.",
    "Release, Oct 14, 2026",
  ],
  [
    "Is the project permitted?",
    "The U.S. Forest Service has approved exploration drilling under a Plan of Operations; that approval is being challenged in federal court. A producing mine needs separate permits that have not been applied for yet.",
    "Release, Sep 22, 2026; court records",
  ],
  [
    "How is the company funded?",
    "Idaho Copper raised about US$18.0 million gross in July 2026 and had US$12.1 million in cash at July 31. It has no revenue and said it needs at least US$20 million more over the next 12 months. Building a mine would need separate, much larger financing.",
    "Jul 6, 2026 release; 10-Q for the quarter ended Jul 31, 2026",
  ],
  [
    "Which COPR is this?",
    "Idaho Copper Corporation, listed on the NYSE American since July 2, 2026, with warrants as COPR WS. Coppernico Metals uses the same symbol in Canada.",
    "Jul 1, 2026 release",
  ],
  [
    "Where do I get updates?",
    "Sign up for email alerts at ir.idaho-copper.com. Releases go out on GlobeNewswire; filings are on SEC EDGAR.",
    "ir.idaho-copper.com",
  ],
];
const DD = {
  plus: [
    "Professional engineering (Barr) behind new economics",
    "Successful July financing and NYSE American listing",
    "Exploration approval and an independent board",
    "A reconcilable basic share bridge and disclosed sponsored research",
  ],
  minus: [
    "Construction capital is large relative to the company",
    "Economics lean on molybdenum and by-product credits",
    "Commercial-scale sorting not yet proven; resource data dates to 2012 drilling",
    "Litigation, cap-table reconciliation questions, ineffective disclosure controls",
  ],
};
const KPIDEFS: [string, string, string, string][] = [
  [
    "Views",
    "Impressions or views as each platform reports them, live posts only",
    "Platform analytics",
    "Track; no target in weeks 1–2",
  ],
  [
    "Engagement rate",
    "(Likes + reposts + replies + clicks) ÷ views",
    "Platform analytics",
    "2% LinkedIn, 1% X and Facebook",
  ],
  [
    "IR site visits",
    "Tagged sessions on ir.idaho-copper.com",
    "IR site analytics (MZ)",
    "+50% on the weeks 1–2 baseline by week 12",
  ],
  [
    "Alert sign-ups",
    "New email-alert subscribers in the period",
    "MZ IR platform",
    "Weekly; target after baseline",
  ],
  [
    "Webinar registrations",
    "Registrations and live attendees, weeks 2 and 4",
    "Webinar platform",
    "Report both",
  ],
  [
    "PR pickups",
    "Pages carrying the release, one per URL; syndication marked",
    "Sweep at T+3",
    "10+ per major release",
  ],
  [
    "Followers",
    "Followers per account at each weekly reading",
    "Platform analytics",
    "Baseline on the first reading",
  ],
];
const ROLES: [string, string, string][] = [
  [
    "Idaho Copper",
    "Owns the accounts, approves every post and every figure not already published",
    "info@idaho-copper.com · +1 208-274-9220",
  ],
  [
    "MZ Group (IR)",
    "Investor site, alerts, webinar, conferences and one-on-ones",
    "Lucas A. Zimmerman, Managing Director · (262) 357-2918",
  ],
  [
    "Counsel",
    "Reviews numbers, forward-looking language, AMA briefing, quiet periods",
    "Through the company",
  ],
  [
    "Campaign team",
    "Drafts, tagged links, scheduling, PR sweeps, this dashboard and weekly reports",
    "Through this dashboard",
  ],
];
const STRATEGY: { t: string; w: string; why: string; items: [string, string, string][] }[] = [
  {
    t: "1 · Fix the plumbing",
    w: "Oct – Nov 2026",
    why: "Investors who look for COPR should find the right company, current data and a working IR site.",
    items: [
      [
        "Correct the data vendors",
        "StockTwits still lists COPR as an OTC stock and carries Coppernico Metals posts under $COPR. Send corrections to StockTwits, Yahoo, Google Finance, Koyfin, TradingView and S&P Capital IQ: NYSE American, CIK 1263364, COPR WS.",
        "Vendors showing NYSE American: 6 of 6",
      ],
      [
        "Repair the IR site",
        "The press-release and events pages on ir.idaho-copper.com render placeholder dashes. Every release, filing and presentation must be one click away; every post links there.",
        "IR pages with content: all",
      ],
      [
        "Work with the Designated Market Maker",
        "Ask the NYSE American DMM for quoted-spread and depth reports, and review them monthly. Thin, wide markets push small investors away and make every order move the price.",
        "Quoted spread, displayed depth",
      ],
      [
        "Make the stock buyable",
        "Check that major retail brokers allow purchases without restrictions and that the warrants are mapped correctly at each broker.",
        "Brokers checked: top 10",
      ],
    ],
  },
  {
    t: "2 · Close the information gap",
    w: "Oct 2026 – Jan 2027",
    why: "The PEA-day sell-off says investors could not bridge US$1.17B of capital to a ~$50M company. Answer that directly.",
    items: [
      [
        "File the technical report early",
        "Publish it before the 45-day limit, with a plain-English summary of sensitivities, the resource categories and the sorting assumptions.",
        "Filed by Nov 28",
      ],
      [
        "Explain the financing path",
        "Set out how PFS work is funded and how construction could be financed: strategic partner, project-level investment, streams, government programs. Show what each means for current holders. This is the question the market priced on Oct 14.",
        "Funding-path release or deck section",
      ],
      [
        "Clean up the cap table",
        "Publish one reconciled share, warrant and option table. The deep dive found the offering-warrant count and the $5.75 tranche differ by 1,011,287. Uncertainty about supply is priced as a discount.",
        "Reconciled table in the 10-Q",
      ],
      [
        "Keep a steady cadence",
        "One factual milestone every two to four weeks (filing, drilling, pilot design, team), not clusters followed by silence.",
        "News gaps over 30 days: 0",
      ],
    ],
  },
  {
    t: "3 · Broaden the holder base",
    w: "Nov 2026 – Mar 2027",
    why: "StockAnalysis shows 0% institutional ownership and the float is ~8.4M shares. More holders who know the asset means more two-way trading.",
    items: [
      [
        "Institutional roadshows",
        "Non-deal roadshows with resource specialists and small-cap generalists through MZ Group; follow up after the technical report.",
        "Meetings held; new 13F holders",
      ],
      [
        "Conferences",
        "The Vancouver Resource Investment Conference (January) and PDAC (Toronto, March), plus small-cap events where the CEO presents the redesigned project.",
        "Presentations; replays posted",
      ],
      [
        "Independent coverage",
        "Pursue analysts who are not paid by the company. Keep Diamond Equity's paid coverage clearly labelled as paid.",
        "Unpaid analysts covering: from 0",
      ],
      [
        "Retail access, done straight",
        "Webinars and Q&A sessions from the 12-week program, with replays. Grow IR email alerts; they are the audience the company owns.",
        "Alert subscribers; webinar attendees",
      ],
    ],
  },
  {
    t: "4 · Index and ETF eligibility",
    w: "By the 2027 reconstitution",
    why: "Index inclusion brings buyers who must hold the stock regardless of news.",
    items: [
      [
        "Russell Microcap and Russell 2000",
        "Confirm eligibility with FTSE Russell: U.S. listing, price above $1 on rank day, minimum float and market cap. Rank day is typically April 30. Plan disclosures so float and ownership data are current by then.",
        "Eligibility confirmed in writing",
      ],
      [
        "Sector ETFs",
        "Review the inclusion rules of copper, critical-minerals and junior-miner ETFs and what market cap and liquidity they require.",
        "Gap to each threshold",
      ],
    ],
  },
  {
    t: "5 · Manage supply",
    w: "Every financing",
    why: "The post-offering slide (−32 pts against COPX in ten sessions) shows what a discounted unit raise does to a thin stock.",
    items: [
      [
        "Prefer non-dilutive and project-level capital",
        "A strategic partner, a project-level investment, a stream or a royalty, or a government award, all on documented terms, before more discounted common shares with warrants.",
        "Share of funding from non-dilutive sources",
      ],
      [
        "If equity, structure it for the float",
        "Avoid deep discounts and full warrant coverage. Consider registered direct sales to long-term holders. Respect ThinkEquity's right of first refusal and the Reg M restricted periods.",
        "Discount to market; warrant coverage",
      ],
      [
        "Report exercises and issuances",
        "Disclose warrant exercises and new share issuance each quarter, so supply is never a surprise.",
        "Quarterly supply table",
      ],
      [
        "Insider purchases, only by the book",
        "Open-market purchases by directors and officers in open trading windows, or under 10b5-1 plans, are reported on Form 4 and read as a signal. They are personal decisions and are never timed to company news.",
        "Form 4s filed",
      ],
    ],
  },
];
const NEVER = [
  "Run or pay for promotion meant to raise the share price. Coordinated campaigns to move a stock are manipulation under Exchange Act Section 9(a)(2) and Rule 10b-5.",
  "Pay for coverage, articles or posts without the Section 17(b) disclosure in the content itself: who paid, how much and in what form.",
  "Time news, posts or paid placements to trading, financings, insider sales or warrant exercises.",
  "Talk price, targets, 'squeeze' or 'undervalued' in any channel; cite sponsored valuations; or share non-public information with anyone (Reg FD).",
  "Promote the stock during an offering's restricted period (Reg M) or a quiet period counsel sets before a filing.",
];

const content: Content = {
  hero: {
    kicker: "Investor awareness program",
    headline: "A very different CuMo.",
    summary:
      "Content, investor engagement and social distribution for Idaho Copper Corporation (NYSE American: COPR) and the CuMo copper-molybdenum-silver project in Boise County, Idaho.",
  },
  intros: {
    schedule:
      "One theme a week, one hero asset, one investor action. Pick a week for its plan, channel mix and drafted posts.",
    library:
      "Drafted posts for every week. Each number comes from an Idaho Copper release, filing or the company website, cited on the card. Flags say what to check first. Nothing posts until Idaho Copper approves it.",
    social:
      "The official channels this program posts to, whether each is connected to the scheduler yet, and every planned and live post. Links come from idaho-copper.com.",
    investors:
      "The investor touchpoints in the program, the funnel that measures them, and the answers investors ask for most. Share price is not a campaign metric.",
    visibility:
      "How often AI answer engines name Idaho Copper when investors ask about copper and molybdenum, who they name instead, and the fixes that close the gap.",
    backlinks:
      "Wire releases, syndication, finance portals, editorial coverage and filings that carry the news. Syndication is republication, not independent coverage. Sponsored items are labelled.",
    narrative:
      "What Idaho Copper already says about itself, the pillars the program builds on, the figures posts may use, and the lines it does not cross. Checked against the October 14 consolidated deep dive.",
    intel:
      "Daily prices since the July 2 listing, every capital-market event set against the market's reaction, retail attention next to trading, and the supply that sits above the stock. Returns are measured against COPX, the copper-miners ETF, so a copper-wide move is not credited to the company.",
    peers:
      "Idaho Copper against listed copper developers: returns over the same window, liquidity, and how each differs.",
    calendar:
      "Every dated thing in the programme: the weekly posts, the releases, the filing calendar and the quiet periods around them.",
    strategy:
      "Price is the outcome; the company controls what feeds it: the information investors have, who can reach the stock, and how much new supply arrives and how. The plan works on those inputs, in order, and measures liquidity every month.",
    company:
      "What the company is, what it owns, the milestones that matter and the risks the program never hides.",
  },
  touch: TOUCH,
  faq: FAQ,
  story: {
    paragraphs: [
      'Idaho Copper\'s own line is "Developing a World Class Copper Project in the USA." CuMo is a large copper-molybdenum-silver deposit on about 2,640 acres in Boise County, Idaho, discovered in the 1960s and last drilled in 2012. In 2026 the company listed on the NYSE American, raised about $18 million, rebuilt its board, won U.S. Forest Service approval to start exploration drilling, and released an updated PEA that redesigns the project around a smaller first plant and ore sorting.',
    ],
    quote: "This is a very different project from the one that was described in 2020.",
    quoteBy: "the CEO's",
    phases: [
      {
        when: "Oct 2026 · now",
        t: "Updated PEA",
        d: "Smaller first plant, ore sorting, re-sequenced mine plan. Preliminary.",
      },
      {
        when: "2026–2027",
        t: "Drill and test",
        d: "Exploration drilling under the USFS approval; pilot-scale sorting.",
      },
      {
        when: "2027–2028",
        t: "Prefeasibility Study",
        d: "Most work in 2027, completion targeted for 2028.",
      },
      {
        when: "Later",
        t: "Feasibility, permits, financing",
        d: "Mine permitting and construction funding are separate steps not yet started.",
      },
    ],
    sources:
      "Sources: idaho-copper.com; releases of Sep 1, Sep 22 and Oct 14, 2026. Dates after today are company targets.",
  },
  pillars: PILLARS,
  facts: FACTS,
  claims: CLAIMS,
  rules: RULES,
  guardrails: {
    note: "COPR is a development-stage company with no revenue. Promotion of small listed issuers is read closely. These rules keep the program factual.",
    paid: "Anyone paid to publish about COPR, directly or through an agency, discloses it in the content itself under Section 17(b) of the Securities Act. Diamond Equity Research already discloses a $50,000 annual fee from the company; its valuations are sponsored and never appear in this program.",
    disclosure:
      "[Publisher] has been compensated [amount and form: cash or securities] by Idaho Copper Corporation for this content about Idaho Copper Corporation (NYSE American: COPR). This is not investment advice. See the company's SEC filings at sec.gov for risk factors.",
  },
  verdict: {
    eyebrow: "Deep dive conclusion",
    q: "The updated PEA improves the conceptual thesis, but a bankable, financed and permitted outcome remains several proof points away. Posts describe progress; they never imply it is done.",
    note: "COPR consolidated deep dive, Oct 14, 2026. No price target endorsed.",
    plus: DD.plus,
    minus: DD.minus,
  },
  kpidefs: KPIDEFS,
  roles: ROLES,
  intel: {
    // Dates from COPR's own data: NYSE American listing Jul 2, offering lockup ended Oct 4 (intel
    // calendar), updated PEA Oct 14 (release).
    periods: [
      {
        label: "Listing to lockup end",
        from: "2026-07-02",
        to: "2026-10-04",
        note: "From the Jul 2 listing; the 90-day lockup ran from the Jul 6 closing to Oct 4.",
      },
      {
        label: "After the lockup",
        from: "2026-10-05",
        note: "Lockup ended Oct 4 (capital-markets calendar).",
      },
      { label: "Since the updated PEA", from: "2026-10-14", note: "PEA released Oct 14." },
    ],
    headline: ["What the tape says.", "What PR did, and what moves liquidity."],
    social: {
      otherIssuer: "$COPR posts about Coppernico",
      otherIssuerNote: "Symbol collision",
      venueWarning:
        "The stock moved to the NYSE American on July 2; request a correction (strategy step 1).",
    },
    targets: {
      "20-day average volume": "200K shares a day",
      "20-day average $ volume": "$0.75M a day",
      "Daily float turnover": "2%+",
      "Institutional ownership": "5%+ across 5+ holders",
      "Unpaid analysts covering": "1+",
      "Short interest": "Track; no target",
      "StockTwits watchers": "1,000",
      "IR alert sign-ups (program)": "Set after baseline",
      "Est. spread (high/low)": "Set with the DMM",
    },
    // COPR's scorecard, as it was before scorecards became content: the default computed measures plus
    // its one stated value (no unpaid analyst covers COPR; coverage list).
    scorecard: [
      { measure: "20-day average volume", compute: "adv20" },
      { measure: "20-day average $ volume", compute: "dadv20" },
      { measure: "Daily float turnover", compute: "turnover" },
      { measure: "Institutional ownership", compute: "inst" },
      { measure: "Unpaid analysts covering", value: "0", source: "Coverage list" },
      { measure: "Short interest", compute: "short" },
      { measure: "StockTwits watchers", compute: "watchers" },
      { measure: "IR alert sign-ups (program)", compute: "alerts" },
      { measure: "Short share of volume (20d)", compute: "shortVolShare" },
      { measure: "Est. spread (high/low)", compute: "spread" },
    ],
    targetBy: "Mar 31, 2027",
    sources: { "IR alert sign-ups (program)": "MZ IR platform" },
    strategy: STRATEGY,
    never: NEVER,
  },
};

export default content;
