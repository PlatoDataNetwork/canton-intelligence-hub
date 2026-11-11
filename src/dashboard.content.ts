/* Copy for FG Communities Holdings Inc. (Nasdaq: FGC).
   Sourcing rule: every figure here names the filing, release, feed or audit it came from, and
   docs/research.md lists them all. Pillars and strategy phases carry `basis`: "sourced" where the
   framing is the company's own words from a filing, "editorial" where the dashboard team proposes it
   from the material in the analyst report of Oct 24, 2026 — a report that rates the company NOT RATED
   and describes itself as preliminary. Where a collection exists for something (risks, timeline,
   sites, actions), the prose points at it and does not list it again. */
import type { Content } from "@/dash/company";

const Q2 = "10-Q for the quarter ended Jun 30, 2026, filed Aug 12, 2026";
const Q3 = "10-Q for the quarter ended Sep 30, 2026, filed Nov 6, 2026";
const EK_FGC = "8-K filed Sep 23, 2026 (event Sep 17, 2026)";
const EK_NAME = "8-K filed Sep 25, 2026 (event Sep 24, 2026)";
const EK_SH = "8-K filed Sep 16, 2026 (event Sep 15, 2026)";
const EK_ACQ = "8-K filed Oct 15, 2026 (releases of Oct 12 and Oct 15, 2026)";
const PROXY = "DEF 14A filed Oct 9, 2026";
const GEO = "Botric GEO Agent report, Oct 24, 2026";
const ANALYST =
  "Institutional equity research report of Oct 24, 2026 supplied by Amjad; rated NOT RATED, self-described as preliminary";

const content: Content = {
  rebranding: {
    title: "FG Communities Holdings",
    status: "Kit v1 delivered · company approval pending",
    summary:
      "Preserving and improving affordable housing. A proposed identity, creative system and launch programme for Nasdaq: FGC · FGCPP.",
    source:
      "RetailVolts brief for Mia Rishel · October 24, 2026; brand kit version 1 delivered November 5, 2026. Creative direction is proposed, not an approved company brand.",
    briefUrl: "/rebranding/FGC_Rebranding.docx",
    preview: {
      url: "https://voltdispatch.com/fgc-preview/",
      name: "FGC website preview",
      note: "External sample for review, not an approved company website. The sample still says no direct acquisition has been completed; the supplied October 24 brief describes Garner and Mars Hill acquisitions. Resolve this, the portfolio counts and contact addresses before approval.",
    },
    sections: [
      {
        id: "identity",
        title: "Identity",
        intro:
          "Institutional, calm and resident-focused. Warmth comes from real community photography, not promotional language.",
        rows: [
          [
            "Name and tickers",
            "FG Nexus Inc. became FG Communities Holdings Inc.; current common FGC and Series A preferred FGCPP from market open September 28, 2026.",
            "Name-change release, September 24, 2026; historical tickers are not current symbols.",
          ],
          [
            "Story",
            "The housing crisis is real; manufactured-housing communities are part of the answer; explain the team’s capital allocation through its filings.",
            "Proposed messaging spine · RetailVolts brief, October 24, 2026.",
          ],
          [
            "Two companies",
            "Keep public FG Communities Holdings Inc. separate from private FG Communities, Inc. Never attribute the private operator’s entire portfolio to public shareholders.",
            "Private-company footprint figures differ across the deck and releases; withhold current counts until reconciled.",
          ],
          [
            "Photography",
            "Wooded communities, Blue Ridge and Piedmont landscapes, refreshed interiors, community entrances and drone views. Caption private-company properties as theirs.",
            "Request original deck photography. No identifiable residents without releases or street numbers on social.",
          ],
        ],
      },
      {
        id: "direction",
        title: "Brand direction",
        intro:
          "Reconcile the October ThinkEquity deck with the existing brand kit. These proposals do not recolour the dashboard.",
        rows: [
          [
            "Primary proposal",
            "Use the deck’s slate navy and forest green as the base, with brighter blue restricted to links and charts. Prepare a second direction for Kyle to compare.",
            "Superseded by the November 5 kit, which drops forest green and fixes seven colours. Kept here as the October record.",
          ],
          [
            "Logo lockup",
            "Define FG square, FG COMMUNITIES and HOLDINGS together, with clear space and minimum sizes for profiles, favicon and deck page mark.",
            "Proposed only; permission to use the private company’s mark for the issuer remains unresolved.",
          ],
          [
            "Typography",
            "Futura PT if licensed; otherwise Jost for web and Poppins for cards. Reconcile body typography with the investor deck.",
            "Brief requests at least 18px web body and 16px fine print; test contrast and readability on phones.",
          ],
          [
            "Brand sheet",
            "Primary and panel navy, accent blue, proof green, ink, two greys and paper; specify hex, RGB and contrast checks.",
            "Creative deliverable, not a completed or approved asset.",
          ],
        ],
      },
      {
        id: "assets",
        title: "Deliverables",
        rows: [
          [
            "Social templates",
            "X 1600 × 900; LinkedIn 1200 × 1200; Telegram 1280 × 720. Headline, statistic and photo/caption layouts with fixed source and disclosure positions.",
            "Draft specification · numbers must come from FACTS.md and carry the primary source line.",
          ],
          [
            "Profile set",
            "X avatar/header; LinkedIn logo, cover and premium banner; Telegram avatar/pinned image; Reddit icon/banner; website favicon.",
            "One tagline: Preserving and improving affordable housing · NASDAQ: FGC · FGCPP.",
          ],
          [
            "Deck and website",
            "Reconcile the 14-slide Corporate Overview draft and website skin with the ThinkEquity deck; retain the website’s structure and add a suitable photo strip.",
            "Referenced decks, editable kit and original photography have not been supplied here.",
          ],
          [
            "Recurring announcements",
            "Plain filing/press-release link card, four-step acquire–improve–stabilize–grow-value card, no-cross-collateralization card, preferred-dividend template.",
            "Counsel-approved wording required; dividend template must not assume a monthly payment schedule.",
          ],
        ],
      },
      {
        id: "spec",
        title: "Brand specification",
        headers: ["Item", "What the specification sets", "Status / what is still open"],
        intro:
          "Version 1 of the specification, delivered 5 November 2026. It supersedes the October 1 fact sheet in the earlier kit and settles several items the October brief left open.",
        rows: [
          [
            "Colours",
            "Seven, and no others: navy #172D68, blue #2970E1, light blue #547EFF, ink #1B2333, grey #5B6475, paper #F7F9FD, white #FFFFFF. Backgrounds always light; no dark cards, no gradients.",
            "Settled. Supersedes the October brief's slate-navy-and-forest-green proposal; forest green is gone and no green appears in any delivered card.",
          ],
          [
            "Logo",
            "Stacked FG square with COMMUNITIES over HOLDINGS, top left on every card. Clear space half the FG square's height; minimum FG square 24px; below that the square alone. Never recoloured, stretched, outlined or retyped.",
            "Three files supplied below. The lettering is still open: the brand-direction sheet says FGC's own designers will set the final wordmark in Futura PT.",
          ],
          [
            "Type",
            "Poppins throughout: Bold for headlines and figures, Regular for body, SemiBold capitals with wide tracking for small labels. Headlines in sentence case; capitals only for small labels.",
            "Settled for cards. The October brief's Futura PT / Jost question now applies only to the logo wordmark.",
          ],
          [
            "Card anatomy",
            "Logo top left, a Nasdaq tag top right, label, headline, body, and a footer rule with the company line and source. Three sizes: X 1600×900, LinkedIn 1200×1200, Telegram 1280×720.",
            "Twelve HTML templates supplied, one per platform and layout. Eleven are rendered as samples; the Telegram filing card is not.",
          ],
          [
            "Photography",
            "Bright daylight, wooded communities, refreshed homes, Carolina landscapes. No identifiable residents and no street numbers.",
            "One aerial photograph is used in the three photo samples. Its rights and origin are not stated in the kit and need confirming before use.",
          ],
          [
            "Footer and caption",
            "Every card: “FG Communities Holdings Inc. (Nasdaq: FGC, FGCPP). Source: [source], [date].” Photographs of the operator's properties: “Photo: FG Communities, Inc., a separate privately held company.”",
            "Present and correct on all eleven rendered samples, checked card by card.",
          ],
        ],
      },
      {
        id: "voice",
        title: "What may be said",
        headers: ["Rule", "What the specification says", "How it sits with this dashboard"],
        intro:
          "The specification's content rules. They are stricter than the October brief and align with the guardrails this dashboard already applies.",
        rows: [
          [
            "Two companies",
            "FG Communities Holdings Inc. is public; FG Communities, Inc. is private and independently operated. The 100+ communities belong to the operator. Never “our communities” or “our portfolio”. The listed company directly owns Garner and Mars Hill only.",
            "Matches this dashboard's own rule. The stake percentage the kit attaches to it does not: see the reconciliation below.",
          ],
          [
            "Figures",
            "Only figures from the approved-facts sheet, each with its source on the card. State the fact; never say what it means for an investor.",
            "Sound in principle. Three of the sheet's figures need work before a card carries them: see the reconciliation below.",
          ],
          [
            "Never",
            "Stock price, price targets, returns, yield calculations, valuation, NAV, market cap, “undervalued”, predictions, emojis, exclamation marks, and any hashtag other than $FGC.",
            "Same list the dashboard's guardrails carry. The eleven rendered samples contain none of them.",
          ],
          [
            "Preferred dividends",
            "Always “when declared by the Board”. A dividend is never presented as a promise.",
            "Correct for a cumulative preferred; no sample card states a dividend.",
          ],
          [
            "People",
            "Joe Moglia and Michael Anise hold no title at the listed company and are not to be given one.",
            "Moglia is the largest disclosed holder at 13.7% of common as of the 1 October record date (DEF 14A), which is a holding, not an office.",
          ],
          [
            "Approval",
            "Nothing posts without approval. Kyle Cerminara approves and involves counsel as needed.",
            "Unchanged from the October brief. Nothing in this tab is company sign-off.",
          ],
        ],
      },
      {
        id: "launch",
        title: "Launch plan",
        intro:
          "Proposed dates from the supplied brief; they do not replace the existing campaign calendar.",
        rows: [
          [
            "October 24–26, 2026",
            "Read the kit and ThinkEquity deck; develop initial palette and lockup choices. Mo raises open questions with Kyle on October 26.",
            "Preparation · proposed.",
          ],
          [
            "October 27, 2026 · 9:00 a.m. ET",
            "Creative session with Mia; use Kyle’s answers to choose palette and lockup direction.",
            "Creative review · proposed.",
          ],
          [
            "October 28–30, 2026",
            "Produce brand sheet, profile set, templates, restyled cards, website skin and deck template; production target Friday October 30.",
            "Production · subject to review.",
          ],
          [
            "Week of November 2, 2026",
            "Kyle and counsel review, revisions, photography shortlist, icon set and first two weeks of draft content.",
            "Approval gate · not automatically published.",
          ],
          [
            "Week of November 9, 2026",
            "Identity reveal, mission and housing-problem content. Week two: capital allocation, Garner and Mars Hill, value playbook and no cross-collateralization.",
            "Campaign launch · proposed and approval-dependent.",
          ],
          [
            "November follow-through",
            "Refresh dated figures when Q3 filings arrive; prepare an annual-meeting card for November 30, 2026, 10:00 a.m. ET.",
            "Meeting: DEF 14A, October 9, 2026. Q3 publication date not confirmed here.",
          ],
        ],
      },
      {
        id: "facts",
        title: "The approved facts against the filings",
        headers: ["Figure", "What the approved-facts sheet says", "What the filings say"],
        intro:
          "Every figure in the approved-facts sheet was checked against the primary document it cites. Most hold. These do not, or do not yet, and each needs a decision before a card carries it. This is a comparison, not a correction: where the sheet and a filing differ, both are stated.",
        rows: [
          [
            "Stake in FG Communities, Inc.",
            "The sheet says “approximately 10% of its common stock”, cited to the Form 8-K filed 23 September 2026.",
            "That 8-K states the shares (1,818,182) and the price ($10,000,001, $5.50 a share) and no percentage at all. The Q3 10-Q, filed 6 November 2026, now states approximately 8.2% of the outstanding common stock of FGCI and approximately 1.5% of its effective voting securities, both at 30 September 2026. Those two are filed and may be published together, with their date. 10% is still nobody’s figure but the deck’s: do not publish it.",
          ],
          [
            "Why the voting figure has to travel with it",
            "The sheet gives one percentage and no voting figure.",
            "8.2% economic against 1.5% voting is a different relationship from either number alone, and 10% is the threshold readers test for influence. A card that states the stake states both, or states neither.",
          ],
          [
            "100+ communities and 4,000+ homesites",
            "The sheet says use 100+, approved by Kyle Cerminara on 27 October 2026, and specifically not 96, 102 or 103.",
            "The only filed figure is the subscription 8-K of 23 September 2026: “96 communities with over 4,000 home sites either owned or pending acquisition”. 100+ may well be current, but a CEO's approval is not a source a card can cite. Either attribute it to the company by name and date, or use the 8-K's words until a document carries the newer count.",
          ],
          [
            "Share repurchases, 46% and 31%",
            "Approximately 4.0 million common for about $48.0 million (46% of the pre-programme count) and about 275,000 preferred for about $6.9 million (31%), through 14 September 2026, per the release of 15 September.",
            "Superseded. The Q3 10-Q, filed 6 November 2026, reports about 48% of the common and about 33% of the preferred repurchased through 4 November 2026. The 46% and 31% cards are still correct for 14 September 2026, and their bars measure 46% and 31% of their tracks, but the newer filed pair is the one to publish.",
          ],
          [
            "Shares outstanding",
            "4,707,615 common and 619,357 preferred at 14 September 2026.",
            "Both are superseded. The Q3 10-Q, filed 6 November 2026, reports 4,594,068 common and 601,412 preferred at 30 September 2026, and 4,575,300 common and 598,547 preferred at 4 November 2026 — the pair this dashboard now uses. Both counts move with every repurchase, so always carry the date.",
          ],
          [
            "Garner and Mars Hill release dates",
            "Marked [confirm] in the sheet: Garner 49 homesites closed 8 October 2026, Mars Hill 29 closed 9 October 2026.",
            "Confirmed from the 8-K filed 15 October 2026 (event 8 October), which furnishes the Garner release of 12 October and the Mars Hill release of 15 October. 49 + 29 = 78, which matches the combined figure in the Q3 10-Q filed 6 November 2026.",
          ],
          [
            "FGCPP terms still marked [confirm]",
            "Cumulative, senior in liquidation, perpetual, redeemable at $25.00 plus accrued, not convertible, no regular vote.",
            "The 10-Q supports the 8.00% rate, the $25.00 liquidation preference and the quarterly dates. The rest belongs to the certificate of designation, which is not in the kit. Read it before any card states a term.",
          ],
          [
            "Colour of the brand-direction sheet itself",
            "The one-page PDF sets its own subheading in #CE6F23.",
            "That is not one of the seven approved colours, and it is within a shade of CSS “chocolate”. Harmless in a PDF, but the sheet that forbids other colours should not use one. Flagged for version 2.",
          ],
        ],
      },
      {
        id: "review",
        title: "Approval gates",
        rows: [
          [
            "Kyle: identity",
            "Confirm logo-use permission, HOLDINGS lockup and deck versus website palette authority.",
            "Open question in the supplied brief.",
          ],
          [
            "Kyle: facts and contacts",
            "Resolve private-company footprint counts, confirm issuer IR contact and choose the Telegram channel.",
            "Do not promote draft or legacy contacts to verified issuer details.",
          ],
          [
            "Kyle: photography",
            "Supply original drone files and confirm whether a Garner or Mars Hill shoot is possible in November.",
            "Asset rights and property attribution required.",
          ],
          [
            "Counsel: publishing",
            "Confirm approval owner and review workflow. Drafts go to Mo, then Kyle and counsel; no file publishes automatically.",
            "No approval action in this tab represents company sign-off.",
          ],
          [
            "Content guardrails",
            "No stock price, target, market cap, NAV, undervalued claims, hype, rockets or exclamation marks. No public-company title for Joe Moglia or Michael Anise.",
            "Use actual primary-source attribution; the rebranding brief is not financial verification.",
          ],
          [
            "Required disclosure",
            "FG Communities Holdings Inc. (Nasdaq: FGC, FGCPP). Source: company press release, <date>. Add approved forward-looking language to web and deck.",
            "Replace the date placeholder with the actual source date; exact long-form wording awaits MESSAGING.md and counsel.",
          ],
        ],
      },
    ],
    kit: {
      title: "Brand kit, version 1",
      status: "Delivered 5 November 2026",
      intro:
        "RetailVolts' first delivered kit: a palette, three logo files, twelve card templates, eleven rendered samples and an approved-facts sheet. It answers most of what the October brief left open. Everything here is the agency's work for review, not an approved company brand.",
      note: "Nothing in this kit has been posted, and no card may be published until the figures below are reconciled with the filings. Three of the approved-facts sheet's figures need a decision first, and the sheet's “approximately 10%” stake is not in the document it cites.",
      palette: [
        { name: "Navy", hex: "#172D68", use: "Logo, headlines, key figures" },
        { name: "Blue", hex: "#2970E1", use: "Small capital labels, links, thin lines. Never body text." },
        { name: "Light blue", hex: "#547EFF", use: "Accents only: progress bars, stripes. Never text." },
        { name: "Ink", hex: "#1B2333", use: "Body text" },
        { name: "Grey", hex: "#5B6475", use: "Footers and fine print" },
        { name: "Paper", hex: "#F7F9FD", use: "Card backgrounds" },
        { name: "White", hex: "#FFFFFF", use: "Page backgrounds and panels" },
      ],
      logos: [
        {
          name: "Stacked, navy",
          file: "/rebranding/logos/FGC_logo_stacked_navy.png",
          alt: "FG square with COMMUNITIES over HOLDINGS, navy on a light ground",
          bg: "#F7F9FD",
          note: "Primary. For light backgrounds, top left on every card. 960 × 196, transparent PNG.",
        },
        {
          name: "Stacked, white",
          file: "/rebranding/logos/FGC_logo_stacked_white.png",
          alt: "FG square with COMMUNITIES over HOLDINGS, white on navy",
          bg: "#172D68",
          note: "For navy backgrounds. 960 × 196, transparent PNG.",
        },
        {
          name: "FG square",
          file: "/rebranding/logos/FGC_logo_square_navy.png",
          alt: "The FG square mark alone, navy",
          bg: "#F7F9FD",
          note: "Avatars and favicons, and anywhere the stacked mark would fall below 24px. 516 × 516.",
        },
      ],
      cards: [
        {
          id: "x-headline",
          channel: "X · headline",
          size: "1600 × 900",
          image: "/rebranding/cards/x_headline.png",
          alt: "Headline card: To preserve and improve affordable housing in the United States",
          note: "The mission statement, sourced to the release of 16 September 2026. Nothing on it goes beyond that release.",
        },
        {
          id: "li-headline",
          channel: "LinkedIn · headline",
          size: "1200 × 1200",
          image: "/rebranding/cards/linkedin_headline.png",
          alt: "Square headline card with the same mission statement",
          note: "The same words in the square format. The headline wraps to three lines here and two on X.",
        },
        {
          id: "tg-headline",
          channel: "Telegram · headline",
          size: "1280 × 720",
          image: "/rebranding/cards/telegram_headline.png",
          alt: "Telegram headline card with the same mission statement",
          note: "Same content again. The three headline cards are identical in wording and source line.",
        },
        {
          id: "x-photo",
          channel: "X · photo",
          size: "1600 × 900",
          image: "/rebranding/cards/x_photo.jpg",
          alt: "Aerial photograph of a land-lease community beside a card about manufactured-home cost",
          note: "Photo right, copy left, with the operator caption over a dark scrim. Sourced to the Manufactured Housing Institute; shown here as JPEG, the delivered file is PNG.",
        },
        {
          id: "li-photo",
          channel: "LinkedIn · photo",
          size: "1200 × 1200",
          image: "/rebranding/cards/linkedin_photo.jpg",
          alt: "Square card with the aerial photograph above the copy",
          note: "Photo on top in the square format. The white caption runs over pale grass at the left and is the hardest line to read in the kit; it needs a stronger scrim.",
        },
        {
          id: "tg-photo",
          channel: "Telegram · photo",
          size: "1280 × 720",
          image: "/rebranding/cards/telegram_photo.jpg",
          alt: "Telegram card with the aerial photograph on the right",
          note: "Same split as X. The photograph's rights and origin are not stated anywhere in the kit.",
        },
        {
          id: "x-filing",
          channel: "X · filing",
          size: "1600 × 900",
          image: "/rebranding/cards/x_filing.png",
          alt: "Filing card announcing the Form 8-K of 25 September 2026",
          note: "The name and ticker change. “Read the filing on sec.gov” is styled as a link but carries no URL in the sample.",
        },
        {
          id: "li-filing",
          channel: "LinkedIn · filing",
          size: "1200 × 1200",
          image: "/rebranding/cards/linkedin_filing.png",
          alt: "Square filing card announcing the same Form 8-K",
          note: "The square filing card. The Telegram filing card has a template but no rendered sample, so eleven of the twelve layouts are shown here.",
        },
        {
          id: "reddit-stat-wide-blue",
          channel: "Reddit · statistic",
          size: "1920 × 1080",
          image: "/rebranding/cards/fgc_reddit_1920x1080_blue.png",
          alt: "Navy card: approximately 48% of common and 33% of preferred shares repurchased through November 4, 2026",
          note: "Supplied 8 November 2026. Newer figures than the kit's stat cards: 48% and 33% through 4 November 2026, and the Q3 10-Q filed 6 November 2026 bears both out. The navy background breaks the kit's own “backgrounds always light” rule; confirm that is now allowed before use.",
        },
        {
          id: "reddit-stat-wide-light",
          channel: "Reddit · statistic",
          size: "1920 × 1080",
          image: "/rebranding/cards/fgc_reddit_1920x1080_light.png",
          alt: "Light card with the same 48% and 33% repurchase figures",
          note: "The same figures on the paper background the kit prescribes. This is the version that follows the brand spec as written.",
        },
        {
          id: "reddit-stat-tall-blue",
          channel: "Reddit · statistic",
          size: "1080 × 1350",
          image: "/rebranding/cards/fgc_reddit_1080x1350_blue.png",
          alt: "Tall navy card with the same 48% and 33% repurchase figures",
          note: "The 4:5 feed format, navy version. Same rule question as the wide navy card.",
        },
        {
          id: "reddit-stat-tall-light",
          channel: "Reddit · statistic",
          size: "1080 × 1350",
          image: "/rebranding/cards/fgc_reddit_1080x1350_light.png",
          alt: "Tall light card with the same 48% and 33% repurchase figures",
          note: "The 4:5 feed format on paper. All four Reddit cards carry the same two figures and the same source line.",
        },
        {
          id: "x-stat-square-blue",
          channel: "X · statistic",
          size: "1200 × 1200",
          image: "/rebranding/cards/fgc_x_1200x1200_blue.png",
          alt: "Square navy card with the 48% and 33% repurchase figures",
          note: "Square format for X, navy. The figures are newer than the kit's own X stat card (46% and 31% through 14 September); the two must not run side by side.",
        },
        {
          id: "x-stat-square-light",
          channel: "X · statistic",
          size: "1200 × 1200",
          image: "/rebranding/cards/fgc_x_1200x1200_light.png",
          alt: "Square light card with the 48% and 33% repurchase figures",
          note: "Square format on paper. If these figures are adopted, the kit's September stat cards should be retired.",
        },
        {
          id: "x-stat-wide-blue",
          channel: "X · statistic",
          size: "1200 × 628",
          image: "/rebranding/cards/fgc_x_1200x628_blue.png",
          alt: "Wide navy card with the 48% and 33% repurchase figures",
          note: "X's wide format, navy. Same figures, same source line as the other seven.",
        },
        {
          id: "x-stat-wide-light",
          channel: "X · statistic",
          size: "1200 × 628",
          image: "/rebranding/cards/fgc_x_1200x628_light.png",
          alt: "Wide light card with the 48% and 33% repurchase figures",
          note: "X's wide format on paper. None of these eight has been posted; they are samples for review.",
        },
      ],
      files: [
        {
          name: "FGC_Brand_Direction.pdf",
          url: "/rebranding/FGC_Brand_Direction.pdf",
          note: "One-page summary of the direction: palette, logo, type, card anatomy and content rules.",
        },
        {
          name: "FGC_brand_spec.md",
          url: "/rebranding/FGC_brand_spec.md",
          note: "The full specification, version 1. Colours, logo rules, type, formats, footers and the voice rules.",
        },
        {
          name: "FGC_approved_facts.md",
          url: "/rebranding/FGC_approved_facts.md",
          note: "The approved-facts sheet. Supersedes the October 1 fact sheet; read it with the reconciliation above.",
        },
        {
          name: "FGC_Rebranding.docx",
          url: "/rebranding/FGC_Rebranding.docx",
          note: "The original brief of 24 October 2026, kept for the record.",
        },
        {
          name: "x_headline_1600x900.html",
          url: "/rebranding/templates/x_headline_1600x900.html",
          note: "Template. Placeholders: LABEL, HEADLINE, BODY, SOURCE.",
        },
        {
          name: "x_stat_1600x900.html",
          url: "/rebranding/templates/x_stat_1600x900.html",
          note: "Template. Two figures, each with qualifier, text and detail.",
        },
        {
          name: "x_photo_1600x900.html",
          url: "/rebranding/templates/x_photo_1600x900.html",
          note: "Template. PHOTO_URL plus the built-in operator caption.",
        },
        {
          name: "x_filing_1600x900.html",
          url: "/rebranding/templates/x_filing_1600x900.html",
          note: "Template. FORM, FILING_DATE and SUMMARY.",
        },
        {
          name: "linkedin_headline_1200x1200.html",
          url: "/rebranding/templates/linkedin_headline_1200x1200.html",
          note: "Template, square.",
        },
        {
          name: "linkedin_stat_1200x1200.html",
          url: "/rebranding/templates/linkedin_stat_1200x1200.html",
          note: "Template, square.",
        },
        {
          name: "linkedin_photo_1200x1200.html",
          url: "/rebranding/templates/linkedin_photo_1200x1200.html",
          note: "Template, square, photo above the copy.",
        },
        {
          name: "linkedin_filing_1200x1200.html",
          url: "/rebranding/templates/linkedin_filing_1200x1200.html",
          note: "Template, square.",
        },
        {
          name: "telegram_headline_1280x720.html",
          url: "/rebranding/templates/telegram_headline_1280x720.html",
          note: "Template.",
        },
        {
          name: "telegram_stat_1280x720.html",
          url: "/rebranding/templates/telegram_stat_1280x720.html",
          note: "Template.",
        },
        {
          name: "telegram_photo_1280x720.html",
          url: "/rebranding/templates/telegram_photo_1280x720.html",
          note: "Template.",
        },
        {
          name: "telegram_filing_1280x720.html",
          url: "/rebranding/templates/telegram_filing_1280x720.html",
          note: "Template. The only one of the twelve with no rendered sample in the kit.",
        },
      ],
    },
  },
  hero: {
    kicker: "Investor communications · 12 weeks",
    headline: "Say who the company is now",
    summary:
      "FG Communities Holdings took its name and its tickers on 28 September 2026. The record the market reads has not caught up.",
  },
  intros: {
    schedule:
      "Twelve weeks from 26 October 2026, anchored on dates that already exist: the Q3 results, the annual meeting of 30 November, and the preferred dividend of 15 December. Each week has one theme, one asset and one thing an investor is asked to do.",
    library:
      "Drafted posts, each carrying the filing it came from. Nothing here states a figure that is not in a filing, a release or a dated audit.",
    social:
      "Reported numbers appear here once posts go live. Nothing is live yet, so the panels that need reported figures are empty rather than filled with estimates.",
    presence:
      "The three accounts linked from the ir.fgcommunities.com footer. Follower counts have not been read, so none is stated; they are marked for verification instead.",
    investors:
      "The funnel runs from the investor-relations site to a vote at the annual meeting. The stages after link clicks are the ones this company can actually count.",
    visibility:
      "An answer-engine audit of 24 October 2026: 25 prompts asked of five engines, 125 answers. It was run against fg.group, the legacy site, which is why it describes a company that no longer exists — and why its own profile needs the corrections listed beneath it.",
    backlinks:
      "Pickups of this campaign's own releases will appear here. The campaign has not issued one yet.",
    narrative:
      "What the company is, in its own filed words, and what this programme is for. Risk severities, the corporate timeline and the site findings each live in their own section rather than being restated here.",
    intel:
      "Price, liquidity and capital structure for FGC, with the preferred (FGCPP) alongside. The price series is one continuous line across four corporate names and a reverse split, so the event table carries the era each event belongs to.",
    peers:
      "Listed manufactured-housing owners and builders, which is what the company's new exposure is to. FGC is not an operator — it holds a minority stake in one — so the 'how we differ' column matters more here than the return comparison.",
    calendar:
      "Filing dates, the annual meeting and the preferred dividend are the company's own; campaign items are this programme's. Anything not yet announced is hatched as to be confirmed.",
    strategy:
      "A liquidity and communications plan. The phases tagged editorial are proposed by the dashboard team from the analyst report, not announced by the company.",
    communities:
      "The agency\u2019s draft social launch pack for the new name, reported as the draft it is. Nothing in it has been posted, and the company and its counsel have not signed it off. Figures here are the deck\u2019s own; where they differ from the filings, the difference is set out at the end.",
    aisearch:
      "The same answer-engine run the AI-visibility section reports, read from the other side: not how often the engines name the company, but who they name and cite instead. The audit was run against fg.group, the legacy site, so the competitive set it found is the one that site describes.",
    site: "Three domains: the legacy FG Group Holdings site that is still live and still 2024, the operating company's site, and the issuer's own investor-relations site. Described, not reproduced.",
    company:
      "The filer, its names, its officers and what it reported holding at 30 June 2026. The five holdings that fg.group still lists are in the timeline as history, not here as assets.",
  },
  touch: [
    [
      "1",
      "Successor notice",
      "Puts a current description in front of legacy-name traffic",
      "IR",
      "Planned",
    ],
    [
      "2",
      "CVR explainer",
      "Separates what the company owns from what the trust holds",
      "IR",
      "Planned",
    ],
    ["3", "Capital summary", "One screen of dated balance-sheet figures", "CFO", "Planned"],
    [
      "4",
      "Portfolio page",
      "States the housing exposure as a stake, with the community count",
      "IR",
      "Planned",
    ],
    [
      "6",
      "Citable company description",
      "Gives answer engines a current source to quote",
      "IR",
      "Planned",
    ],
    [
      "7",
      "Governance summary",
      "Board, committees and the independent review process",
      "Counsel",
      "Planned",
    ],
    [
      "8",
      "Annual meeting",
      "The vote, and the outcome published within two business days",
      "Counsel",
      "Scheduled",
    ],
    ["11", "Second GEO reading", "Measures movement against the 32/100 baseline", "IR", "Planned"],
    [
      "12",
      "Fix-list scorecard",
      "Closes the twelve weeks against the published list",
      "IR",
      "Planned",
    ],
  ],
  faq: [
    [
      "Is FGC the same company as FGH?",
      "No. FGC is SEC filer CIK 0001591890, which has been called 1347 Property Insurance Holdings, FG Financial Group, Fundamental Global, FG Nexus and now FG Communities Holdings. FGH was FG Group Holdings Inc., a separate filer, CIK 0000946454, formerly Ballantyne Strong. FGH merged into a subsidiary of FG Financial Group on 29 February 2024 and filed Form 15-12G on 14 March 2024, ending its reporting obligations.",
      "SEC EDGAR, both filers' submissions data",
    ],
    [
      "What does the company actually do now?",
      "It is a real-estate focused operating company with a merchant-banking division, headquartered in Charlotte, North Carolina. Its stated mission is to preserve and improve affordable housing in the United States, pursued two ways: buying land-lease communities directly, and through an approximately 10% interest in FG Communities, Inc. Two community acquisitions were announced in October 2026, in Garner and Mars Hill, North Carolina. Everything the company ran before this strategy is reported as discontinued operations.",
      Q2 + "; " + EK_ACQ,
    ],
    [
      "Do shareholders own the five businesses listed on fg.group?",
      "Not as common shareholders. In August 2025 a significant portion of legacy assets was transferred to a CVR Trust for stockholders of record as of 8 August 2025. The CVRs are a contractual right to a pro rata share of net proceeds on future disposition of those assets, if any. The company's own interest in FG Communities was among the assets distributed to the trust.",
      Q2,
    ],
    [
      "What is the housing exposure, exactly?",
      "A subscription for 1,818,182 shares of FG Communities, Inc. at $5.50 a share, $10,000,001 in cash, which closed on 21 September 2026. FG Communities is a private, self-administered North Carolina real-estate company; the agreement describes its portfolio as 96 communities with over 4,000 home sites owned or pending acquisition. A Special Committee of solely independent directors is reviewing a potential wider business combination with it.",
      EK_FGC + "; " + Q2,
    ],
    [
      "Why did the share count move so much?",
      "Equity issuance through 2025 took common shares outstanding from 254 thousand at 31 December 2024 to 39,834,188 at 30 September 2025. A 1-for-5 reverse split took effect on 13 February 2026, leaving 6,555,124. Two repurchase programmes have since retired stock: through 4 November 2026 the company had bought back about 48% of the shares outstanding immediately before the programme began, and 4,575,300 were outstanding on that date.",
      Q3 + "; " + EK_SH,
    ],
    [
      "What is FGCPP?",
      "An 8.00% cumulative preferred, Series A, $25.00 par and liquidation value, listed on Nasdaq. It pays $2.00 a share a year, quarterly on the 15th of March, June, September and December when declared, and it ranks ahead of the common. 598,547 shares were outstanding at 4 November 2026, down from 888,884 at the end of 2025 under a repurchase programme of up to 894,580 shares, about 33% of it retired.",
      Q3 + "; " + EK_SH,
    ],
    [
      "When is the annual meeting?",
      "30 November 2026 at 10:00 a.m. Eastern, held virtually. Eight director nominees, ratification of BPM LLP as auditor for the year ending 31 December 2026, and two advisory votes on executive compensation. The record date was 1 October 2026.",
      PROXY,
    ],
    [
      "Why does this dashboard keep naming dates next to figures?",
      "Because the two most useful numbers here come from different documents. The last reported share count is as of 14 September 2026 and the last reported equity is as of 30 June 2026, and in between the company spent $10.0M on the FG Communities stake. Any ratio built from both mixes dates, so each input is shown with its own.",
      Q2 + "; " + EK_SH + "; " + EK_FGC,
    ],
  ],
  story: {
    paragraphs: [
      "One SEC filer, CIK 0001591890, has carried five names since December 2013: 1347 Property Insurance Holdings, FG Financial Group, Fundamental Global, FG Nexus and, since 25 September 2026, FG Communities Holdings. On 28 September 2026 its tickers changed with it — FGC for the common and FGCPP for the 8.00% Series A preferred, replacing FGNX and FGNXP.",
      "The business changed with each name. Reinsurance and merchant banking to 2024. A diversified holding company after the February 2024 merger with FG Group Holdings. Through 2026 the board wound down what it had been running and turned the company toward real estate: the housing strategy was approved on 16 September 2026, the FG Communities investment closed on 21 September, and the new tickers began trading on 28 September.",
      "The balance sheet behind the strategy is small and legible. At 30 September 2026: $35.1M of cash, $19.4M of equity holdings, $1.9M of property, $3.4M of other assets, $59.8M of total assets and $55.3M of stockholders' equity, against a $15.0M preferred claim that ranks ahead of the common. The $15.0M receivable from assets sold has been collected and assets of discontinued operations are now nil. Two repurchase programmes have retired about 48% of the common stock since September 2025.",
      "In September 2026 the company subscribed for $10.0M of stock in FG Communities, Inc., a private North Carolina owner of manufactured housing communities, and took its name. A Special Committee of solely independent directors is reviewing a potential wider combination. Two community acquisitions were announced in October.",
      "The problem this programme exists to solve is not the strategy. It is that the public record still describes the company that stopped existing in February 2024. fg.group presents five holdings in the present tense and its own structured data says it was last modified on 2 February 2024. Of 125 answer-engine responses on 24 October 2026, the fifteen that named the company all described cinema screens sold in September 2024, and no unbranded question named it at all.",
    ],
    quote: "operates a merchant banking business and holds real estate and equity holdings",
    quoteBy: "the company's own",
    phases: [
      {
        when: "2013-2024",
        t: "Insurance and merchant banking",
        d: "1347 Property Insurance Holdings, then FG Financial Group: collateralised and loss-capped reinsurance, asset management and merchant banking.",
      },
      {
        when: "Feb 2024",
        t: "Diversified holding company",
        d: "FG Group Holdings merged into a subsidiary on 29 February 2024; the surviving company became Fundamental Global. FG Group Holdings deregistered on 14 March 2024.",
      },
      {
        when: "2025 - Aug 2026",
        t: "Holding company, as FG Nexus",
        d: "Merchant banking alongside a treasury operation the board wound down during 2026. Everything it ran then is reported as discontinued operations.",
      },
      {
        when: "Sep 2026 -",
        t: "Manufactured housing",
        d: "A $10.0M stake in FG Communities, Inc., a new name and new tickers, two community acquisitions in October, and a Special Committee reviewing a wider combination.",
      },
    ],
    sources:
      "SEC EDGAR, CIK 0001591890: 10-K for 2025, 10-Q for Q1 and Q2 2026, the 8-Ks of 16, 23 and 25 September and 15 October 2026, and the DEF 14A of 9 October 2026.",
  },
  pillars: [
    {
      t: "One filer, five names, and a predecessor that is not the same company",
      say: "Everything published here is keyed to SEC filer CIK 0001591890. The predecessor whose website still ranks for the old name is a different filer that deregistered in March 2024.",
      proof: [
        "EDGAR records five conformed names on CIK 0001591890 since 6 December 2013, each with its own effective date.",
        "FG Group Holdings (CIK 0000946454) filed Form 15-12G on 14 March 2024 and has no ticker and no exchange on EDGAR today.",
        "The corporate timeline carries every change with the filing that records it.",
      ],
      who: "IR",
      basis: "sourced",
    },
    {
      t: "What current common shareholders own is the balance sheet, not the old portfolio",
      say: "A significant portion of legacy assets sits in a CVR Trust for holders of record as of 8 August 2025, as a pro rata right to net proceeds on future disposition, if any.",
      proof: [
        'The 10-Q filed 12 August 2026 describes the August 2025 Asset Transfer and the CVR Trust in those terms, including the words "if any".',
        "The same filing states that the company's own ownership interest in FG Communities was distributed to the CVR Trust in August 2025.",
        "At 30 September 2026 the balance sheet carried $59.8M of total assets and no assets of discontinued operations, against $133.3M of them at 31 December 2025.",
      ],
      who: "CFO",
      basis: "sourced",
    },
    {
      t: "The housing exposure is a minority stake in an operator, stated as one",
      say: "The company holds 1,818,182 shares of FG Communities, Inc. for $10,000,001. FG Communities owns and operates the communities.",
      proof: [
        "The subscription agreement of 17 September 2026 closed on 21 September 2026 at $5.50 a share.",
        "The same 8-K describes FG Communities' portfolio as 96 communities with over 4,000 home sites owned or pending acquisition.",
        "It also discloses that the chairman and chief executive is President and Chairman of FG Communities, and that a Special Committee of solely independent directors and an independent financial advisor reviewed and recommended the transaction.",
      ],
      who: "CEO",
      basis: "sourced",
    },
    {
      t: "Per-share value is the measure, and the inputs come from different dates",
      say: "Equity of $55.3M at 30 September 2026, less a $15.0M preferred claim, over 4,575,300 shares at 4 November 2026 — about $8.80 a share. The arithmetic is simple; the date spread is the caveat, and it includes the $10.0M FG Communities purchase.",
      proof: [
        "Every input is a filed figure and each is shown with its own date in Capital at a glance.",
        "The analyst report's conclusion is that reconstructing the balance sheet and fully diluted capitalisation, then calculating adjusted NAV and the premium or discount, is the most important outstanding task.",
        "This dashboard shows the inputs and the date mismatch rather than asserting one NAV figure.",
      ],
      who: "CFO",
      basis: "editorial",
    },
    {
      t: "The gap between the filings and the public record is measurable, so measure it",
      say: "Three readings of the same 25 prompts across the same five engines over twelve weeks, against a published baseline of 32 out of 100.",
      proof: [
        "Baseline of 24 October 2026: 15 of 125 answers named the company, every one of them describing Strong/MDI cinema screens, which became a subsidiary of Saltire Holdings on 25 September 2024.",
        "Zero of the 22 unbranded prompts named the company.",
        "fg.group's own structured data gives dateModified 2024-02-02, 27 days before the merger that ended the company it describes.",
      ],
      who: "IR",
      basis: "editorial",
    },
  ],
  facts: [
    ["4,575,300", "Common shares outstanding", "As of Nov 4, 2026. " + Q3],
    [
      "598,547",
      "Series A preferred shares outstanding, $25.00 par and liquidation value",
      "As of Nov 4, 2026. " + Q3,
    ],
    ["$35.1M", "Cash and cash equivalents", "At Sep 30, 2026. " + Q3],
    ["$59.8M", "Total assets", "At Sep 30, 2026. " + Q3],
    ["$55.3M", "Total stockholders' equity", "At Sep 30, 2026. " + Q3],
    [
      "$15.0M",
      "Preferred liquidation claim ranking ahead of the common",
      "598,547 shares at $25.00 as of Nov 4, 2026. " + Q3,
    ],
    [
      "about 48%",
      "Of the common stock outstanding before the programme, repurchased",
      "Through Nov 4, 2026. " + Q3,
    ],
    [
      "$10,000,001",
      "Paid for 1,818,182 FG Communities shares at $5.50, closed Sep 21, 2026",
      EK_FGC,
    ],
    [
      "96 communities",
      "FG Communities' portfolio, owned or pending acquisition, with over 4,000 home sites",
      EK_FGC,
    ],
    ["2", "Communities acquired in October 2026: Garner and Mars Hill, North Carolina", EK_ACQ],
    [
      "Charlotte, NC",
      "Head office. A real-estate focused operating company with a merchant-banking division",
      Q2,
    ],
    ["32/100", "AI-visibility score, grade F: 15 of 125 answers named the company", GEO],
    [
      "2024-02-02",
      "fg.group's own last-modified date, 27 days before the merger that ended FG Group Holdings",
      "fg.group structured data, read Oct 25, 2026",
    ],
    ["Nov 30, 2026", "Annual meeting, 10:00 a.m. ET, virtual; record date Oct 1, 2026", PROXY],
  ],
  claims: [
    [
      "FGC is the successor to FG Nexus, Fundamental Global and FG Financial Group, on one SEC filer",
      ["Filed", "good"],
      "Use freely. EDGAR's formerNames on CIK 0001591890 is the citation.",
    ],
    [
      "FG Group Holdings is a different filer and deregistered in March 2024",
      ["Filed", "good"],
      "Use freely, and say 'different filer' rather than 'unrelated' — the two companies merged.",
    ],
    [
      "A real-estate focused operating company with a merchant-banking division",
      ["Filed", "good"],
      "The 10-Q's own description of the business. Use freely.",
    ],
    [
      "Legacy assets sit in a CVR Trust for holders of record as of Aug 8, 2025",
      ["Filed", "good"],
      "Use with the filing's own qualifier: proceeds on future disposition, if any.",
    ],
    [
      "The company has repurchased about 48% of its common stock",
      ["Filed", "good"],
      "Always carry 'through Nov 4, 2026' and 'of the shares outstanding immediately before the programme began'.",
    ],
    [
      "FG Communities' portfolio is 96 communities with over 4,000 home sites",
      ["Filed, about another company", "warn"],
      "Attribute it to FG Communities, Inc., not to FGC. FGC holds a minority stake in it.",
    ],
    [
      "FGC trades at a discount to its last reported book equity",
      ["Derived from filed figures at different dates", "warn"],
      "Only with all four inputs and their dates shown, and only as book equity — not as 'net asset value', which nobody has published.",
    ],
    [
      "The company is a manufactured-housing company",
      ["Not yet demonstrated in a reported period", "warn"],
      "Say what it is: a holding company with a minority stake in a manufactured-housing operator. No full quarter has been reported under the new strategy.",
    ],
    [
      "The related-party transaction was improper",
      ["Not supported", "bad"],
      "Never. The 8-K discloses the overlap and the independent review process. The analyst report's own words are 'analytical risk assessments, not findings of misconduct'.",
    ],
    [
      "Any figure for current NAV",
      ["No source", "bad"],
      "Never. No NAV bridge has been published. FG Communities, Inc.'s own figures are a different question: the operator files Regulation Crowdfunding annual reports as CIK 0001959407, so they exist \u2014 but they are the operator's and not the issuer's, and its FY2025 report closes nine months before the stake was bought.",
    ],
  ],
  rules: {
    do: [
      "Put a date next to every figure, every time, because the share count and the balance sheet come from different documents.",
      "Name the filer when naming the company: CIK 0001591890.",
      "Say 'a minority stake in FG Communities, Inc.' rather than 'our communities'.",
      "Carry the CVR Trust qualifier — 'if any' — whenever legacy assets come up.",
      "State the independent review process whenever the FG Communities transaction is mentioned.",
      "Link to EDGAR, not to fg.group.",
    ],
    dont: [
      "Don't present the five fg.group holdings as current assets.",
      "Don't use FGH, FGNX or FGNXP as live tickers.",
      "Don't publish a single NAV-per-share number until the company publishes the bridge.",
      "Don't describe the housing business as the company's operations.",
      "Don't project revenue or returns from the housing strategy.",
      "Don't restate the analyst report's risk severities as findings.",
    ],
  },
  guardrails: {
    note: "This dashboard is an investor-communications working tool, not a disclosure document. Every figure is a filed or published figure with its source beside it; nothing is estimated, modelled or projected. Where the dashboard team has graded something rather than measured it, the row carries an editorial tag.",
    paid: "No paid promotion is planned or in place for this programme. If any paid amplification is bought, every placement will be marked sponsored in the pickups table and named in the campaign report.",
    disclosure:
      "Nobody involved in building this dashboard is compensated by FG Communities Holdings Inc. for publishing or promoting its securities, so no Section 17(b) disclosure is required. If that ever changes, the compensation, its source and its amount will be stated on every item before anything else is published.",
  },
  verdict: {
    eyebrow: "Where this stands",
    q: "Can the public record be made to match the filings in twelve weeks?",
    note: "The filings are clear and recent. The problem is distribution: a legacy domain that still ranks, answer engines quoting a business sold in 2024, and no published bridge from the balance sheet to a per-share figure. All three are fixable with content, not with a transaction.",
    plus: [
      "A simple, recent balance sheet: $35.1M cash and $59.8M of total assets at Sep 30, 2026, against $1.8M of debt.",
      "A stated strategy with two completed acquisitions behind it and a Special Committee review in progress.",
      "4,575,300 shares outstanding after retiring about 48% of the stock — a shrinking count, which is unusual at this size.",
      "Every fact needed to correct the record is already filed and public.",
    ],
    minus: [
      "Three changes of business in under three years, and no full reported period under the current one.",
      "A $15.0M preferred claim paying 8.00% in cash ahead of the common, against $35.1M of cash.",
      "Net cash used in operating activities of $11.3M in the nine months to Sep 30, 2026.",
      "An answer-engine baseline of 32/100 where no unbranded question names the company at all.",
      "A legacy site, still live, that presents five holdings the CVR Trust has a claim on.",
    ],
  },
  kpidefs: [
    [
      "Legacy-name traffic reaching a current page",
      "Sessions arriving on a former-name query that land on an ir.fgcommunities.com page published in this programme",
      "Site analytics, once connected",
      "Baseline to be set in week 1",
    ],
    [
      "Unbranded prompts naming FGC",
      "Of the 22 unbranded prompts in the audit set, how many name the company in at least one engine's answer",
      GEO,
      "Above 0 by week 11",
    ],
    [
      "AI-visibility score",
      "The audit tool's own 0-100 score across 25 prompts and five engines",
      GEO,
      "Above the 32/100 baseline of Oct 24, 2026",
    ],
    [
      "Fix-list items closed",
      "Items marked done out of the 15 published on Oct 25, 2026",
      "This dashboard's fix list",
      "10 of 15 by week 12",
    ],
    [
      "Proxy votes cast",
      "Shares voted at the 30 November annual meeting",
      "Inspector of elections report",
      "Above the one-third quorum",
    ],
    [
      "Alert sign-ups",
      "New investor email-alert registrations on the IR site",
      "IR platform, once connected",
      "Baseline to be set in week 1",
    ],
  ],
  roles: [
    [
      "IR",
      "Owns the successor notice, the ticker-history page, the GEO re-runs and the fix list",
      "ir.fgcommunities.com, Contact & Alerts",
    ],
    [
      "CFO",
      "Owns every balance-sheet figure and the capital summary",
      "Mark D. Roberson, Chief Financial Officer",
    ],
    [
      "CEO",
      "Owns the housing strategy narrative",
      "D. Kyle Cerminara, Chairman and Chief Executive Officer",
    ],
    [
      "Counsel",
      "Owns the proxy, the meeting and the related-party disclosure language",
      "Company counsel",
    ],
    [
      "Dashboard team",
      "Maintains this page, the sourcing and the editorial tags",
      "This repository",
    ],
  ],
  communities: {
    title: "Social launch review",
    status: "Draft · nothing has been posted",
    summary:
      "An X profile and twelve launch posts, a LinkedIn company page and eight cards, a Telegram channel and a Reddit community. Prepared by RetailVolts for review by the company and its counsel.",
    source:
      "FGC_Social_Launch_Review_DRAFT.pdf, prepared by RetailVolts, dated October 2026 and marked CONFIDENTIAL · DRAFT FOR REVIEW. Every line below is the deck's own wording, reported here rather than adopted.",
    pdf: "/communities/FGC-social-launch-review-draft.pdf",
    pdfLabel: "Download the draft (PDF, 2.2 MB, 20 pages)",
    framing: [
      "Every post, card and page in the pack speaks for the Nasdaq-listed company, FG Communities Holdings Inc. (FGC, FGCPP).",
      "FG Communities, Inc. is described as a separate, privately held and independently operated company. FG Communities Holdings holds approximately 10% of its common stock, a $10 million investment that closed on September 21, 2026.",
      "The 96 communities and 4,000+ home sites are described as owned or pending acquisition by FG Communities, Inc. Nothing in the pack says the listed company owns them.",
      "Direct acquisitions by the listed company are described as a plan.",
      "The deck states this follows the company press releases of September 16 and 24, 2026 and the Form 8-K filed September 23, 2026.",
    ],
    asks: [
      "Confirm this framing, or say how the two companies should be described.",
      "Confirm the logo. The only public mark reads “FG Communities”.",
      "Give an investor-relations email to show. The public ones are still on fgnexus.io.",
      "Say whether counsel reviews before anything posts.",
    ],
    excluded: ["Stock price", "Valuation", "NAV", "Forecasts", "Hashtags", "Emojis"],
    setups: [
      {
        id: "x-profile",
        channel: "X",
        title: "@FGCommunities profile",
        image: "/communities/x-header.jpg",
        alt: "Draft X header: the FG Communities mark over a community photograph, with the line “Preserving and improving affordable housing” and NASDAQ: FGC · FGCPP.",
        rows: [
          ["Name", "FG Communities Holdings"],
          [
            "Bio",
            "FG Communities Holdings Inc. (Nasdaq: FGC, FGCPP). Our mission is to preserve and improve affordable housing in the United States. Formerly FG Nexus (FGNX).",
          ],
          ["Location", "Charlotte, NC"],
          ["Link", "New website once live"],
          ["Pinned", "Post 1"],
        ],
      },
      {
        id: "linkedin",
        channel: "LinkedIn",
        title: "Company page",
        rows: [
          [
            "Tagline",
            "Preserving and improving affordable housing in the United States. Nasdaq: FGC, FGCPP.",
          ],
          [
            "About",
            "FG Communities Holdings Inc. (Nasdaq: FGC, FGCPP), formerly FG Nexus Inc., is a merchant bank and real estate focused operating company headquartered in Charlotte, North Carolina. Our mission is to preserve and improve affordable housing in the United States. Our strategy is to acquire land-lease affordable housing communities directly and to participate in the sector through our approximately 10% interest in FG Communities, Inc., a separate, privately held and independently operated company with 96 communities and over 4,000 home sites owned or pending acquisition.",
          ],
          ["Cards", "Eight square cards, captions reusing the matching X post text"],
        ],
      },
      {
        id: "telegram",
        channel: "Telegram",
        title: "Channel",
        image: "/communities/telegram.jpg",
        alt: "Draft Telegram card showing FGNX becoming FGC and FGNXP becoming FGCPP, effective Sept 28, 2026.",
        rows: [
          ["Name", "FG Communities Holdings | $FGC News"],
          [
            "Description",
            "Official news channel for FG Communities Holdings Inc. (Nasdaq: FGC, FGCPP), formerly FG Nexus (FGNX). Press releases, SEC filings and company updates. Managed by RetailVolts. Not investment advice.",
          ],
          [
            "First message",
            "FG Nexus Inc. is now FG Communities Holdings Inc. Nasdaq tickers changed on September 28, 2026: FGNX is now FGC, FGNXP is now FGCPP (8.00% Cumulative Preferred Stock, Series A).",
          ],
          [
            "Press release linked",
            "globenewswire.com — FG Nexus Inc. announces name change to FG Communities Holdings Inc., September 24, 2026",
          ],
        ],
      },
      {
        id: "reddit",
        channel: "Reddit",
        title: "r/FGCommunities",
        rows: [
          ["Title", "FG Communities Holdings (Nasdaq: FGC)"],
          [
            "Description",
            "Discussion of FG Communities Holdings Inc. (Nasdaq: FGC, FGCPP), formerly FG Nexus. Land-lease affordable housing. Company news, filings and questions. Moderated by RetailVolts on behalf of the company.",
          ],
          [
            "Rules",
            "1) Cite a source for any number. 2) No price targets or pump posts. 3) Be civil. 4) No personal information. 5) Nothing here is investment advice.",
          ],
          [
            "Pinned post",
            "Start here: FG Nexus is now FG Communities Holdings ($FGC). What changed and what did not.",
          ],
        ],
      },
    ],
    posts: [
      {
        id: "x1",
        channel: "X",
        n: "Post 1 of 12",
        image: "/communities/x-post-01.jpg",
        alt: "Draft card: FG Nexus Inc. is now FG Communities Holdings Inc., trading on Nasdaq as FGC and FGCPP since Sept 28, 2026.",
        text: [
          "FG Nexus Inc. is now FG Communities Holdings Inc.",
          "Our common stock trades on Nasdaq as $FGC. Our 8.00% Cumulative Preferred Stock, Series A trades as FGCPP.",
          "This is our official account. Company news will be posted here.",
        ],
      },
      {
        id: "x2",
        channel: "X",
        n: "Post 2 of 12",
        image: "/communities/x-post-02.jpg",
        alt: "Draft card showing the ticker change from FGNX to FGC and FGNXP to FGCPP.",
        text: [
          "What changed on September 28, 2026:",
          "FGNX is now FGC (common stock)",
          "FGNXP is now FGCPP (Series A preferred)",
          "Both trade on The Nasdaq Stock Market.",
        ],
      },
      {
        id: "x3",
        channel: "X",
        n: "Post 3 of 12",
        image: "/communities/x-post-03.jpg",
        alt: "Draft card on the mission to preserve and improve affordable housing.",
        text: [
          "Our mission is to preserve and improve affordable housing in the United States.",
          "The new name reflects where the company is going: land-lease affordable housing communities.",
        ],
      },
      {
        id: "x4",
        channel: "X",
        n: "Post 4 of 12",
        image: "/communities/x-post-04.jpg",
        alt: "Draft card setting out the two-part real estate strategy approved on September 16, 2026.",
        text: [
          "Our Board approved a two-part real estate strategy on September 16, 2026:",
          "1. Direct acquisitions of land-lease affordable housing communities",
          "2. An investment in FG Communities, Inc., a separate privately held operator",
        ],
      },
      {
        id: "x5",
        channel: "X",
        n: "Post 5 of 12",
        image: "/communities/x-post-05.jpg",
        alt: "Draft card on the $10 million investment for approximately 10% of FG Communities, Inc.",
        text: [
          "We invested $10 million in FG Communities, Inc. for approximately 10% of its common stock. The investment closed September 21, 2026.",
          "FG Communities, Inc. remains a separate, independently operated company.",
        ],
      },
      {
        id: "x6",
        channel: "X",
        n: "Post 6 of 12",
        image: "/communities/x-post-06.jpg",
        alt: "Draft card: 96 communities with over 4,000 home sites owned or pending acquisition across the Southeast.",
        text: [
          "FG Communities, Inc. has 96 communities with over 4,000 home sites owned or pending acquisition across the Southeast.",
          "FG Communities Holdings holds an approximately 10% interest in that company.",
        ],
      },
      {
        id: "x7",
        channel: "X",
        n: "Post 7 of 12",
        image: "/communities/x-post-07.jpg",
        alt: "Draft card explaining land-lease communities, quoting the chairman and chief executive.",
        text: [
          "Why land-lease communities.",
          "Residents own their homes and lease the site. Chairman and CEO Kyle Cerminara has described the sector as offering “durable cash flow, intrinsic asset value, and long-term demand tailwinds.”",
        ],
      },
      {
        id: "x8",
        channel: "X",
        n: "Post 8 of 12",
        image: "/communities/x-post-08.jpg",
        alt: "Draft card on the shortage of affordable rental homes for extremely low-income renters.",
        cite: "The deck cites the National Low Income Housing Coalition, The Gap 2026.",
        text: [
          "The U.S. has a shortage of 7.2 million affordable and available rental homes for extremely low-income renters. That is 35 homes for every 100 households that need one.",
          "Source: National Low Income Housing Coalition, The Gap 2026.",
        ],
      },
      {
        id: "x9",
        channel: "X",
        n: "Post 9 of 12",
        image: "/communities/x-post-09.jpg",
        alt: "Draft card on median home prices and cost-burdened renters.",
        cite: "The deck cites Harvard's Joint Center for Housing Studies.",
        text: [
          "Median U.S. home prices are above $400,000 and the number of cost-burdened renters is at a record high, according to Harvard’s Joint Center for Housing Studies.",
        ],
      },
      {
        id: "x10",
        channel: "X",
        n: "Post 10 of 12",
        image: "/communities/x-post-10.jpg",
        alt: "Draft card on the size of the U.S. affordable housing community market.",
        cite: "The deck attributes this to management, not to a third party.",
        text: [
          "Management estimates the U.S. affordable housing community market at more than $500 billion.",
          "It is large and fragmented. Our strategy is to acquire and improve communities over time.",
        ],
      },
      {
        id: "x11",
        channel: "X",
        n: "Post 11 of 12",
        image: "/communities/x-post-11.jpg",
        alt: "Draft card with the capital allocation update through September 14, 2026.",
        text: [
          "Capital allocation update, through September 14, 2026:",
          "Approx. 4.0 million common shares repurchased, about 46% of shares outstanding before the program",
          "Approx. 275,000 preferred shares repurchased, about 31%",
        ],
      },
      {
        id: "x12",
        channel: "X",
        n: "Post 12 of 12",
        image: "/communities/x-post-12.jpg",
        alt: "Draft card with the timeline from July 1 to September 28, 2026.",
        text: [
          "The path here:",
          "Jul 1: Board authorizes real estate subsidiary, exit from digital assets",
          "Sep 16: Affordable housing strategy approved",
          "Sep 21: $10M FG Communities, Inc. investment closes",
          "Sep 28: $FGC begins trading",
        ],
      },
    ],
    checks: [
      {
        what: "Common stock repurchased",
        deck: "About 46% of shares outstanding before the programme, through September 14, 2026",
        filings:
          "About 48% through November 4, 2026 (10-Q filed Nov 6, 2026), which overtakes the deck. The deck's 46% was correct for September 14, 2026; cite the newer filed figure and its date.",
      },
      {
        what: "Preferred repurchased",
        deck: "Approx. 275,000 shares, about 31%",
        filings:
          "Preferred outstanding fell from 888,884 at Dec 31, 2025 to 601,412 at Sep 30, 2026 and 598,547 at Nov 4, 2026, a fall of 290,337 or about 33% of the programme’s starting count (10-Q filed Nov 6, 2026).",
      },
      {
        what: "Size of the FG Communities stake",
        deck: "Approximately 10% of its common stock",
        filings:
          "The 8-K filed Sep 23, 2026 states 1,818,182 shares for $10,000,001 at $5.50 and does not give a percentage. The 10% is the deck's figure.",
      },
      {
        what: "The July 1 timeline entry",
        deck: "Jul 1: Board authorizes real estate subsidiary, exit from digital assets",
        filings:
          "The 10-Q filed Aug 12, 2026 dates that board authorisation to June 2026, and says the disposal completed before Jun 30, 2026 \u2014 a quarter earlier than the deck\u2019s July 1. Ask RetailVolts to restate this line; it is their wording, quoted here unchanged.",
      },
    ],
  },
  aisearch: {
    selfLabel: "fg.group",
    // Derived the same way as every competitor's: mentions over the 265 mentions counted across the
    // brands in this run. The audit exports no share figure of its own.
    selfSov: 5.6,
    competitorNote:
      "Two things to hold in mind reading this table. Firefly is scored here as the strongest competitor, and Firefly was one of FG Group Holdings' own portfolio holdings, not a rival \u2014 the audit found it on the legacy site and read it as competition. And the set as a whole is drawn from the businesses that site describes, so it measures competition for cinema screens and taxi advertising, which the company no longer owns. Share of voice is derived, not exported: each brand's mentions as a share of all mentions counted across these brands.",
    gapsNote:
      "The audit compared fg.group against cinema-screen and taxi-advertising competitors, so most of these ask for content about businesses the company sold or transferred. They are findings about the legacy site, not a plan for the company today \u2014 which is why the fix list in the Campaign view carries a different, edited set with owners and weeks.",
    suggestedNote:
      "The audit tool's own recommendations, as it states them, kept separate from the dashboard's fix list so the two are never confused. Read them against the note on content gaps above: several address a business the company no longer runs.",
  },
  visibility: {
    corrections: [
      'The audit profiles the subject as "FG Group Holdings … a mainstream diversified holding company" with services in cinema products, digital out-of-home advertising and reinsurance. That is a correct reading of fg.group and an out-of-date description of the company: the digital-asset business was exited in June 2026 and the name became FG Communities Holdings in September 2026.',
      "Firefly is scored as competitor C1, the highest of the 80 found, with a GEO score of 49. Firefly was one of FG Group Holdings' own portfolio holdings, not a rival.",
      "The competitor set is drawn from the operating businesses the legacy site describes — cinema screens (Harkness, Severtson, Stewart Filmscreen) and taxi advertising (AdQuick, Blue Line Media, Vugo, Curb). None of those is a competitor of the company today, which is why the Peers section uses listed manufactured-housing names instead.",
      "The site audit's summary block reports an average score of 99 and a grade of B while its own grade distribution records all 100 pages as grade A. Those three cannot all be right, so this dashboard cites the site-health figure of 89 and the cap reason the audit states for it: a high-priority issue on 36 of 100 pages.",
      "The eighteen gap findings compare fg.group with cinema-screen and taxi-advertising competitors, so most of them ask for content about businesses the company no longer owns. They are not carried into the fix list; the fix list addresses the identity, the broken link and the crawlability findings instead.",
    ],
  },
  intel: {
    periods: [
      {
        label: "Fundamental Global",
        from: "2024-02-29",
        to: "2025-08-11",
        note: "After the FG Group Holdings merger closed.",
      },
      {
        label: "FG Nexus",
        from: "2025-08-12",
        to: "2026-09-25",
        note: "Holding company, before the housing strategy.",
      },
      {
        label: "FG Communities Holdings",
        from: "2026-09-26",
        note: "Tickers FGC and FGCPP from market open Sep 28, 2026.",
      },
      { label: "Last 30 days", days: 30 },
    ],
    headline: ["Price, liquidity and capital", "for one filer that has had five names"],
    social: {
      otherIssuer: "Not about FGC",
      otherIssuerNote:
        "Messages that use the symbol but discuss another issuer. FGC has only carried this symbol since 28 September 2026, so the stream is short and may still be indexed under FGNX.",
      venueWarning:
        "StockTwits may still list this symbol under the former FGNX name or the wrong venue. No StockTwits data has been collected for FGC, so nothing is shown rather than something mislabelled.",
    },
    scorecard: [
      { measure: "Average daily volume (20d)", compute: "adv20", target: "Above 100,000 shares" },
      { measure: "Dollar volume a day (20d)", compute: "dadv20", target: "Above $500,000" },
      {
        measure: "Turnover against shares outstanding",
        compute: "turnover",
        target: "Above 1% a day",
      },
      { measure: "Estimated spread", compute: "spread", target: "Under 1%" },
      {
        measure: "Sessions to place $100,000",
        compute: "sessionsTo100k",
        participation: 0.1,
        target: "Under 2 sessions",
      },
      { measure: "Short share of volume (20d)", compute: "shortVolShare", target: "Under 30%" },
      { measure: "Warrants outstanding", compute: "warrantsOut", target: "No new issuance" },
      { measure: "Options outstanding", compute: "optionsOut", target: "No new issuance" },
      {
        measure: "Officers and directors as a group",
        value: "7.6% (356,997 shares, 10 individuals)",
        target: "No decrease",
        source: PROXY + "; holdings as of the Oct 1, 2026 record date",
      },
      {
        measure: "Institutional ownership",
        value:
          "Not disclosed; the only 5% institutional holder named is Vanguard Capital Management LLC at 7.5%",
        target: "Published figure",
        source:
          PROXY +
          ". No total institutional figure is disclosed, so none is stated or computed here.",
      },
      {
        measure: "Short interest",
        value: "289,039 shares",
        target: "Under 250,000 shares",
        source:
          "Nasdaq short interest, Sep 30, 2026 settlement, retrieved Oct 25, 2026. Days to cover is computed on this page from its own 20-session volume window, so it differs from the figure Nasdaq publishes beside the same share count.",
      },
    ],
    targets: {
      "Average daily volume (20d)": "Above 100,000 shares",
      "Dollar volume a day (20d)": "Above $500,000",
      "Turnover against shares outstanding": "Above 1% a day",
      "Estimated spread": "Under 1%",
      "Short share of volume (20d)": "Under 30%",
    },
    targetBy: "Week 12 of the programme, 17 January 2027",
    sources: {
      "Short share of volume (20d)":
        "FINRA Reg SHO daily short-sale volume, 20 sessions from Sep 28 to Oct 23, 2026. Short-sale volume, not short interest.",
    },
    strategy: [
      {
        t: "Make the record match the filings",
        w: "Weeks 1-3",
        why: "The company's filings are clear and recent. What a reader finds first is a site last modified on 2 February 2024 and answer engines describing a business sold in September 2024. Nothing about the balance sheet needs to change for this to be fixed.",
        items: [
          [
            "Successor notice",
            "Redirect fg.group to ir.fgcommunities.com, or put a banner on it naming FGC and FGCPP and explaining the CVR Trust",
            "Legacy-name traffic reaching a current page",
          ],
          [
            "Ticker-history page",
            "One page mapping FGH, FGF, FGNX, FGNXP to FGC and FGCPP, with each effective date",
            "Page views and time on page",
          ],
          [
            "Fix the 404",
            "The SEC filings link on the fg.group investor-relations page is broken, and the path is misspelled",
            "Broken-link count at zero",
          ],
        ],
        owner: "IR",
        basis: "editorial",
      },
      {
        t: "Publish what shareholders own",
        w: "Weeks 2-5",
        why: "The CVR Trust is the single thing most likely to be misread, and the company's own filing language is the clearest available explanation of it.",
        items: [
          [
            "CVR explainer",
            "Plain-language page carrying the August 2025 transfer, the 8 August 2025 record date and the filing's own 'if any'",
            "CVR page views",
          ],
          [
            "Capital summary",
            "Cash, equity, the preferred claim and the share count on one screen, each with its own date",
            "Time on the capital page",
          ],
          [
            "Share-count chart",
            "December 2024 to September 2026, every point dated to the filing that reported it",
            "Chart views",
          ],
        ],
        owner: "CFO",
        basis: "editorial",
      },
      {
        t: "Give answer engines something current to cite",
        w: "Weeks 6-9",
        why: "The audit's own blocker finding is that the site reads as a corporate brochure rather than a source an engine can quote. The material to publish — the stake, the community count, the exit — is already filed.",
        items: [
          [
            "Citable company description",
            "Current, structured, crawlable, on the IR domain, and the destination the successor notice points at",
            "Unbranded prompts naming FGC",
          ],
          [
            "Portfolio page",
            "The housing exposure as it is held, with FG Communities' 96 communities attributed to FG Communities",
            "Portfolio page views",
          ],
          [
            "llms.txt and schema",
            "Publish /llms.txt, add sameAs links and a contact point to the Organization schema",
            "AI-readiness score",
          ],
        ],
        owner: "IR",
        basis: "editorial",
      },
      {
        t: "Close the loop and publish the score",
        w: "Weeks 10-12",
        why: "A baseline nobody re-reads is a number, not a programme. Three readings of the same prompt set make the twelve weeks checkable by anyone.",
        items: [
          [
            "Second and third GEO readings",
            "Same 25 prompts, same five engines, published against the 32/100 baseline",
            "AI-visibility score",
          ],
          [
            "NAV bridge",
            "A quarterly bridge from reported equity to a per-share figure, with the preferred claim deducted and every date shown",
            "Published bridge",
          ],
          [
            "Fix-list scorecard",
            "Every one of the 15 items closed or still open, named",
            "Fix-list items closed",
          ],
        ],
        owner: "IR",
        basis: "editorial",
      },
    ],
    never: [
      "Never present the five fg.group holdings as assets of current common shareholders.",
      "Never use FGH, FGNX or FGNXP as a live ticker.",
      "Never publish a NAV-per-share figure without all four inputs and their dates beside it.",
      "Never state FG Communities, Inc.'s revenue, assets or net loss as the issuer's: they are the operator's, filed in its own Regulation Crowdfunding annual report (CIK 0001959407), and the issuer holds a minority stake it does not consolidate.",
      "Never project a return from the housing strategy.",
      "Never repeat the analyst report's risk severities as findings.",
      "Never let a figure on this page lose its date, because the two most-used figures here come from documents eleven weeks apart.",
    ],
  },
};

export default content;
