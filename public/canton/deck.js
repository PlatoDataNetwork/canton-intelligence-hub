/* Interactive decks built from the whitepapers. Route: #/whitepapers/<slug>/deck[/n] */
(function () {
  const DECKS = {
    'canton-network-ecosystem-deep-dive': {
  "short": "Canton Ecosystem Deck",
  "kicker": "Canton Signals · Reviewed Ecosystem Deck",
  "paper": "The Canton Network Ecosystem",
  "slides": [
    {
      "cover": true,
      "t": "The Canton Network<br>Ecosystem",
      "s": "Reviewed institutional research · capabilities, evidence and practical diligence",
      "m": [
        "30 slides",
        "Canton Signals Deep Dive",
        "Reviewed Dec 2, 2026"
      ]
    },
    {
      "k": "Executive summary",
      "t": "Capabilities are not the same as adoption",
      "inv": "Verify dates and scope before relying on a claim.",
      "com": "Read the paper and original sources for context.",
      "b": [
        "Privacy-preserving synchronization for independently operated applications",
        "Institutional participation supported by named announcements",
        "Application deployment and token-market evidence must be evaluated separately"
      ]
    },
    {
      "k": "Evidence",
      "t": "Read each measurement in its own units",
      "inv": "Verify dates and scope before relying on a claim.",
      "com": "Read the paper and original sources for context.",
      "b": [
        "Turnover is not unique assets held",
        "Custody inventory is not already-tokenized supply",
        "CC market capitalization is not institutional asset backing"
      ]
    },
    {
      "k": "1 · Network and app economics",
      "t": "Revenue: distinguish burns from app income",
      "networkSt": [["$48,857,312", "30-day network fee burns [N1]"], ["$1,734,855", "24-hour network fee burns [N1]"]],
      "st": [
        [
          "$193,515.61",
          "30-day app revenue [R1]"
        ],
        [
          "$5,978.09",
          "24-hour app revenue [R2]"
        ]
      ],
      "inv": "Network revenue means fee burns, not operator cash income. Dates differ: do not compare periods.",
      "com": "Network: historical CoinDuck snapshot. Apps: reconciled DefiLlama daily values.",
      "notes": [
        "[N1] Historical: source updated Sep 30, 2026 09:20:51 UTC; retrieved Dec 2, 2026. Exact rolling-window dates unavailable; NOT current Dec 2 totals.",
        "[R1] Nov 2, 2026 00:00 UTC → Dec 2, 2026 00:00 UTC (end excluded).",
        "[R2] Dec 1, 2026 00:00 UTC → Dec 2, 2026 00:00 UTC (end excluded).",
        "Apps retrieved Dec 2, 2026 09:08 UTC; current-day bucket excluded."
      ],
      "links": [
        ["Network source and limitations", "https://canton.w3ai.io/canton/data/canton-network-revenue-observation.json"],
        [
          "Source and dated daily values",
          "https://canton.w3ai.io/canton/data/canton-economics-review-2026-12-02.json"
        ]
      ]
    },
    {
      "k": "1 · Tokenomics",
      "t": "Issuance, activity and burning are separate steps",
      "inv": "Verify dates and scope before relying on a claim.",
      "com": "Source: docs.canton.network · Canton Coin tokenomics.",
      "b": [
        "New minting rounds begin every 10 minutes by default; governance can change this",
        "CC is burned to purchase traffic; issuance follows a documented schedule",
        "Maximum minting curve limits issuance rate, not a fixed terminal supply"
      ]
    },
    {
      "k": "2 · Foundation",
      "t": "Canton Foundation governs through distinct roles",
      "inv": "Digital Asset confirmed a $355M raise on June 11, 2026; no valuation disclosed.",
      "com": "65 SV nodes / 756 total validators: Foundation homepage observation, Dec 2, 2026.",
      "b": [
        "Current organization: Canton Foundation — canton.foundation",
        "Membership, investment and Super Validator operation are different roles",
        "DSO operational proposals and votes follow documented confirmation rules"
      ]
    },
    {
      "k": "3 · Daml",
      "t": "Immutable instances, explicit authorization",
      "inv": "Verify dates and scope before relying on a claim.",
      "com": "Daml is a language; Canton is the executing and synchronizing infrastructure.",
      "b": [
        "A template defines contract data, signatories, observers and choices",
        "Consuming choices archive their contract; nonconsuming choices leave it active",
        "Controllers may depend on contract data and choice arguments"
      ]
    },
    {
      "k": "3 · Privacy",
      "t": "Visibility follows roles, not blanket secrecy",
      "inv": "Verify dates and scope before relying on a claim.",
      "com": "Read the paper and original sources for context.",
      "b": [
        "Participants process the views their hosted parties are entitled to see",
        "Sequencers and mediators handle encrypted messages and operational metadata",
        "Application disclosure, hosting and authorization still require security review"
      ]
    },
    {
      "k": "4 · Builders",
      "t": "One technical documentation site; distinct learning resources",
      "inv": "Sponsors, allowlisting and environment requirements must be checked.",
      "com": "Open local development is not the same as unrestricted MainNet onboarding.",
      "b": [
        "docs.canton.network — canonical technical documentation",
        "guide.canton.foundation — onboarding and Development Fund guide",
        "Awesome Canton — community-curated resources, not official documentation"
      ]
    },
    {
      "k": "5 · Institutional tokenization",
      "t": "An announcement is not a full production rollout",
      "inv": "Verify dates and scope before relying on a claim.",
      "com": "Read the paper and original sources for context.",
      "b": [
        "DTCC partnership announced December 17, 2025 for a subset of DTC Treasuries",
        "Initial MVP and subsequent expansion have distinct deployment stages",
        "More than $100T in custody inventory describes opportunity, not Canton issuance"
      ]
    },
    {
      "k": "6 · Directories",
      "t": "Research coverage is not official certification",
      "inv": "Verify dates and scope before relying on a claim.",
      "com": "No sync.global source is required; use the current Foundation resources.",
      "b": [
        "Canton ecosystem directory: cantonecosystem.com",
        "Canton Foundation: current membership and SV information",
        "Canton Signals Project Registry: community research coverage"
      ]
    },
    {
      "k": "7 · Payments",
      "t": "Stablecoins, deposits and CBDCs are different instruments",
      "inv": "Verify dates and scope before relying on a claim.",
      "com": "Read the paper and original sources for context.",
      "b": [
        "Issuer terms determine backing, redemption and user eligibility",
        "SG-FORGE coverage describes a Canton stablecoin and collateral initiative",
        "Atomic workflows do not establish balances or universal regulatory permission"
      ]
    },
    {
      "k": "8 · Regulation",
      "t": "A conditional staff position, not blanket approval",
      "inv": "Verify dates and scope before relying on a claim.",
      "com": "Read the response and linked incoming submission at the SEC.",
      "b": [
        "SEC Canton Coin staff response dated November 3, 2026",
        "Relies on representations; different facts could change the position",
        "Explicitly an enforcement position, not a legal conclusion"
      ]
    },
    {
      "k": "9 · Evidence map",
      "t": "Four layers of evidence",
      "inv": "Do not infer token cash flows from protocol capabilities.",
      "com": "Registry inclusion is not Foundation endorsement.",
      "figure": "/canton/figures/canton-evidence-layers.svg",
      "figureAlt": "Protocol, organizations, applications and markets require different evidence."
    },
    {
      "k": "10 · Settlement",
      "t": "Atomicity starts with the included trade",
      "inv": "Reassignment is preparation; the trade commits atomically after it.",
      "com": "Conceptual example, not timing data. Source: official cross-synchronizer DvP example.",
      "figure": "/canton/figures/canton-dvp-flow.svg",
      "figureAlt": "Prepare, align, authorize and commit the included cash and securities legs."
    },
    {
      "k": "11 · Information design",
      "t": "Build a visibility and authorization matrix",
      "inv": "Verify dates and scope before relying on a claim.",
      "com": "Source: official ledger-model privacy and integrity references.",
      "b": [
        "Identify hosting participants and entitled readers",
        "Separate observation rights from choice authority",
        "Specify auditor access and retention explicitly"
      ]
    },
    {
      "k": "12 · Validator roles",
      "t": "Validators process; SVs synchronize",
      "figure": "/canton/figures/canton-validator-roles.svg",
      "figureAlt": "Validators validate entitled views; SVs run shared sequencing and mediation.",
      "inv": "Ordinary validator license is not an SV governance vote.",
      "com": "Source: official architecture and governance; reviewed Dec 2, 2026."
    },
    {
      "k": "12 · Operator economics",
      "t": "Activity rewards are not passive yield",
      "figure": "/canton/figures/canton-validator-economics.svg",
      "figureAlt": "Liveness rewards capped at zero; activity and approved SV rights remain distinct.",
      "inv": "Validator liveness cap $0 effective Apr 30, 2026 (CIP-0096).",
      "com": "No guaranteed APY or identical SV payout. Sources: tokenomics, traffic, SV rewards."
    },
    {
      "k": "12 · Processing and stats",
      "t": "Dated network observations",
      "figure": "/canton/figures/canton-validator-stats.svg",
      "figureAlt": "65 SV nodes and 756 total validators observed Dec 2, 2026.",
      "inv": "10-minute round starts are not transaction latency.",
      "com": "Foundation figures observed Dec 2, 2026."
    },
    {
      "k": "13 · Builder evidence",
      "t": "A dated research snapshot, not a network census",
      "inv": "Registry dated Nov 10; repository/developer statistics dated Nov 25, 2026.",
      "com": "Public company repositories are not all Canton-specific; private code is unobserved.",
      "figure": "/canton/figures/canton-research-coverage.svg",
      "figureAlt": "764 Registry projects; 11,908 tracked repositories; 725 analysed; 2,280 developers."
    },
    {
      "k": "14 · Research trail",
      "t": "Signals are evidence pointers, not a market oracle",
      "inv": "Verify dates and scope before relying on a claim.",
      "com": "Read the paper and original sources for context.",
      "b": [
        "Read the original source before repeating a deployment claim",
        "Distinguish publication, collection and rewrite timestamps",
        "Compare company context with later updates and public activity"
      ],
      "st": [
        [
          "11,908",
          "GitHub repositories tracked · Nov 25, 2026"
        ]
      ]
    },
    {
      "k": "CIPX Index",
      "t": "What the Canton Index Protocol is",
      "inv": "CIPX is a modeled index — not a token offering, fund or verified reserve.",
      "com": "Methodology and live dashboard: canton.w3ai.io/cip-index and /index.",
      "b": [
        "A rules-based index tracking Canton Coin and Canton-anchored projects",
        "Weights: 50% Canton Coin, 40% criteria-met projects, 5% Registry-only, 5% selected small caps",
        "Observed daily market snapshots at midnight UTC; constituents marked at current prices",
        "Designed as a transparent benchmark for ecosystem exposure, with published membership rules"
      ]
    },
    {
      "k": "15 · Market interpretation",
      "t": "CIPX is modeled exposure, not verified reserves",
      "inv": "No verified custody, backing or issuance is represented.",
      "com": "Current modeled targets; membership and missing-price rules require the methodology.",
      "st": [
        [
          "50%",
          "Canton Coin target"
        ],
        [
          "40%",
          "Qualifying-token target"
        ],
        [
          "5% + 5%",
          "Registry-only + named group"
        ]
      ]
    },
    {
      "k": "16 · Diligence",
      "t": "A checklist instead of an unsupported score",
      "inv": "An unresolved evidence field must remain unresolved.",
      "com": "Research priorities are proposals, not claims that answers already exist.",
      "b": [
        "Verify affiliation and named deployment environment",
        "Review asset rights, authorization and resilience",
        "Separate economics, security and jurisdiction-specific legal scope"
      ]
    },
    {
      "k": "Application resources",
      "t": "Discover, read and cross-check",
      "inv": "Verify dates and scope before relying on a claim.",
      "com": "Canton Signals / Infiniti Markets LLC tools; not Foundation certification.",
      "links": [
        [
          "Project Registry",
          "https://canton.w3ai.io/registry"
        ],
        [
          "Signals",
          "https://canton.w3ai.io/signals"
        ],
        [
          "Research",
          "https://canton.w3ai.io/research"
        ],
        [
          "Sources",
          "https://canton.w3ai.io/coverage"
        ],
        [
          "Validators",
          "https://canton.w3ai.io/validators"
        ],
        [
          "Explorer",
          "https://canton.w3ai.io/explorer"
        ]
      ]
    },
    {
      "k": "Application resources",
      "t": "Explore the network research environment",
      "inv": "Verify dates and scope before relying on a claim.",
      "com": "Current pages may show later data than the paper’s dated snapshots.",
      "links": [
        [
          "GitHub",
          "https://canton.w3ai.io/github"
        ],
        [
          "Developers",
          "https://canton.w3ai.io/developers"
        ],
        [
          "Graph",
          "https://canton.w3ai.io/network"
        ],
        [
          "Calendar",
          "https://canton.w3ai.io/calendar"
        ],
        [
          "CIPX Index",
          "https://canton.w3ai.io/index"
        ],
        [
          "Network Analytics",
          "https://canton.w3ai.io/network/analytics"
        ]
      ]
    },
    {
      "k": "Sources",
      "t": "Reproduce the research; preserve its limits",
      "inv": "Verify dates and scope before relying on a claim.",
      "com": "The white paper contains full original-source citations and internal resources.",
      "links": [
        [
          "Canton Foundation",
          "https://canton.foundation/"
        ],
        [
          "Technical documentation",
          "https://docs.canton.network"
        ],
        [
          "Foundation guide",
          "https://guide.canton.foundation"
        ],
        [
          "API documentation",
          "https://canton.w3ai.io/api"
        ],
        [
          "Data Exports",
          "https://canton.w3ai.io/exports"
        ],
        [
          "Dated coverage statistics",
          "https://canton.w3ai.io/canton/data/site-stats.json"
        ]
      ]
    },
    {
      "k": "Conclusion",
      "t": "A specific thesis, with measurable boundaries",
      "inv": "Verify dates and scope before relying on a claim.",
      "com": "Read the paper and original sources for context.",
      "b": [
        "Privacy and multi-party authorization support institutional workflows",
        "Named evidence and deployment stages matter more than headline totals",
        "Next: comparable application metrics, operator independence and verified rights"
      ],
      "end": true
    },
    {
      "k": "Disclaimer",
      "t": "Infiniti Markets LLC — full disclosure",
      "inv": "Verify dates and scope before relying on a claim.",
      "com": "No endorsement by or affiliation with Canton, Digital Asset or named companies.",
      "b": [
        "Open informational research; not investment, legal or tax advice",
        "No offer, custody, asset management or verified reserve backing",
        "AI-assisted public-source research; verify original sources"
      ]
    },
    {
      "k": "Thank you",
      "t": "Thank you",
      "thanks": true,
      "email": "zephr@w3ai.io",
      "s": "Questions, corrections and rights requests",
      "b": [
        "Open informational research published by Infiniti Markets LLC — not investment, legal or tax advice",
        "No offer or solicitation, no custody or asset management, no verified reserve backing",
        "AI-assisted public-source research; verify every figure at its original publisher"
      ]
    }
  ]
},
    'canton-index-protocol': {
      short: 'CIPX Deck', kicker: 'Canton Index Protocol · Deck', paper: 'Canton Index Protocol (CIPX)',
      slides: [
        { cover: true, t: 'Canton Index Protocol<br>(CIPX)', s: 'Open intelligence for the Canton Network — for investors and the community', m: ['17 slides', 'Based on the CIPX white paper', 'Token not issued'] },
        { k: 'What is CIPX?', t: 'One number that tracks the Canton ecosystem', b: ['A reference basket of Canton-connected public tokens', 'Canton Coin anchored at 50%; the rest split equally', 'Reset every day at 00:00 UTC'], inv: 'A benchmark for Canton-wide exposure.', com: 'An easy way to see how the ecosystem is doing.' },
        { k: '1 · Approach', t: 'A fixed native anchor, not a cap weight', b: ['Canton Coin always holds 50% of the basket', 'Market-cap weighting would let one token dominate', 'A fixed anchor keeps the index about Canton itself'], inv: 'Exposure stays centered on the network’s native asset.', com: 'Canton Coin is the heart of the index.' },
        { k: '1 · Approach', t: 'Equal dollars across the ecosystem, reset daily', b: ['Every other constituent holds the same dollar weight', 'Small and large projects count the same', 'Observation, not simulation: built from real published prices'], inv: 'Broad ecosystem signal, not a few large caps.', com: 'Every eligible project gets an equal voice.' },
        { k: '2 · Universe', t: 'From the Canton registry to the basket', st: [['35', 'candidates assessed at inception'], ['26', 'constituents in the basket'], ['2.0000%', 'each ecosystem asset']], inv: 'Universe comes from documented Canton connections.', com: 'Projects can enter as they qualify.' },
        { k: '2 · Eligibility', t: 'Four tests every candidate must pass', tb: [['1', 'Priceable', 'public USD quote'], ['2', 'Liquidity', '≥ $100,000 / 24h'], ['3', 'Size', '≥ $1,000,000 mkt cap'], ['4', 'Not a stablecoin', 'excluded by class']], th: ['#', 'Test', 'Threshold'], inv: 'Screens keep the basket executable in principle.', com: 'Canton-native assets are exempt from tests 2 and 3.' },
        { k: '2 · Daily cycle', t: 'Value first, then reweight', b: ['Basket is valued before it is reweighted', 'The reset is self-financing: value is re-divided, never added', 'If a held asset has no price, the reset pauses that day'], inv: 'Performance is attributed to the holdings that earned it.', com: 'No fake −100% days from missing prices.' },
        { k: '3 · Mathematics', t: 'How the index moves', b: ['Each day: index × weighted average of constituent returns', 'If Canton Coin rises 10% and others are flat, CIPX rises 5%', 'Weights drift between resets, then snap back at 00:00 UTC'], inv: 'Transparent, reproducible math anyone can check.', com: 'Canton Coin moves explain half of every day’s change.' },
        { k: '3 · Contribution', t: 'Every move can be explained', b: ['Daily change decomposes into each constituent’s contribution', 'Contribution = weight × return', 'The dashboard shows contribution bars for every asset'], inv: 'See exactly what drove performance.', com: 'No black box: every point is accounted for.' },
        { k: '4 · Economic model', t: 'Modelled NAV on a 100,000,000 token float', st: [['100M', 'modelled token float'], ['$1M', 'implied basket capital'], ['$0.01', 'NAV per token at inception']], inv: 'NAV is modelled — not proof of backing.', com: 'No CIPX token has been issued.' },
        { k: '4 · Capacity', t: 'Liquidity is the binding constraint', st: [['$4.17M', 'basket size at ¼ of Canton Coin daily volume'], ['$4.19M', 'basket size at ¼ of FRAX daily volume'], ['1.5×', 'capacity gain from the 50% anchor']], inv: 'Replicable up to single-digit millions.', com: 'As a measurement, CIPX works at any size.' },
        { k: '4 · Size vs weight', t: 'Weight is independent of size', b: ['A tiny project weighs as much as a large one', 'This is a design choice for ecosystem breadth', 'Thin assets set the ceiling for a real portfolio'], inv: 'Know the trade-off before replicating.', com: 'Breadth means smaller builders are visible.' },
        { k: '5 · Architecture', t: 'Open data, feeds and programmatic access', b: ['Durable daily snapshots of observed market prices', 'Public endpoints for researchers and AI assistants', 'Deterministic: same inputs always give the same index'], inv: 'Auditable history for every reset.', com: 'Anyone can pull the data and verify it.' },
        { k: 'Status', t: 'What CIPX is — and is not — today', b: ['A reference basket and measurement instrument', 'Token not issued; reserves and supply unverified', 'Historical comparison lines are not reconstructed CIPX performance'], inv: 'Not investment advice; no custody connected.', com: 'Status is structural, not a disclaimer.' },
        { k: 'Conclusion', t: 'A transparent benchmark for the Canton economy', b: ['50% Canton Coin, 50% equal-weighted ecosystem', 'Daily self-financing reset with published math', 'Built in the open under CC-BY-4.0'], inv: 'Track the ecosystem with one honest number.', com: 'Read the full white paper and explore the index.', end: true },
        { k: 'Disclaimer', t: 'Infiniti Markets LLC — full disclosure', b: ['Published by Infiniti Markets LLC as open research — informational only, not investment, legal or tax advice', 'No offer or solicitation to buy, sell or hold any asset, token or security', 'Infiniti Markets LLC does not manage money, hold client assets, or act as a broker, adviser or exchange', 'AI-assisted research from public sources; verify figures at the original publishers'], inv: 'Modelled NAV and basket values are illustrative — not proof of backing.', com: 'No endorsement by or affiliation with Canton, Digital Asset, or anyone named.' },
        { k: 'Thank you', t: 'Thank you', thanks: true, email: 'zephr@w3ai.io', s: 'Questions, corrections and rights requests', b: ['Open informational research published by Infiniti Markets LLC — not investment, legal or tax advice', 'No offer or solicitation, no custody or asset management, no verified reserve backing', 'AI-assisted public-source research; verify every figure at its original publisher'] },
      ],
    },
    'canton-issued-carbon-credits': {
      short: 'Carbon Credits Deck', kicker: 'Canton Signals · Carbon Markets Deck', paper: 'Canton Issued Carbon Credits',
      slides: [
        { cover: true, t: 'Canton Issued<br>Carbon Credits', s: 'The carbon credit market and Canton\'s approach to high-value market infrastructure', m: ['17 slides', 'Based on the Carbon Credits white paper', 'Nov 2026'] },
        { k: 'Executive summary', t: 'A huge market held back by its plumbing', b: ['Compliance carbon markets already trade hundreds of billions a year', 'The voluntary market is projected at $50–100B by 2030', 'Registries are fragmented, settlement is slow, double counting persists'], inv: 'Infrastructure, not demand, is the bottleneck.', com: 'Better rails mean more trustworthy climate claims.' },
        { k: '1 · Compliance demand', t: 'Mandatory markets prove the demand is real', st: [['~24%', 'of global emissions under carbon pricing'], ['$100B+', 'public revenue raised in 2024'], ['€55–100', 'EU allowance price range 2023–25']], inv: 'Policy-driven demand is durable, not cyclical.', com: 'Carbon is already a balance-sheet asset.' },
        { k: '1 · Voluntary market', t: 'Small today, structural tomorrow', st: [['$1–2B', 'traded in 2023–24'], ['$50–100B', 'projected annually by 2030'], ['2027', 'CORSIA becomes mandatory']], inv: 'Integrity reforms are restoring buyer confidence.', com: '4,000+ companies have net-zero targets to meet.' },
        { k: '2 · Why carbon fits', t: 'The profile of a high-value market', b: ['High unit values with institutional counterparties', 'Multi-party workflows across jurisdictions', 'Growing use as collateral and in forward financing', 'Auditability is a legal requirement, not a feature'], inv: 'Carbon converges with securities-market requirements.', com: 'This is the same profile as repo and tokenized bonds.' },
        { k: '3 · What is broken', t: 'Fragmented registries and manual reconciliation', b: ['Credits live on siloed registries: Verra, Gold Standard, ACR, Article 6.4', 'Issuance to retirement can touch four or five systems', 'Reconciliation still happens by email and spreadsheet'], inv: 'Fragmentation is a direct cost on every trade.', com: 'One tonne, five databases, no shared truth.' },
        { k: '3 · What is broken', t: 'Double counting and slow, opaque settlement', b: ['The same tonne can be claimed by a country and sold to a corporate', 'OTC trades settle bilaterally, weeks after execution', 'The same credit can trade at a 30–50% spread across venues'], inv: 'Settlement risk and poor price discovery tax the market.', com: 'Article 6 makes precise accounting a legal duty.' },
        { k: '4 · Why Canton', t: 'Sub-transaction privacy is the unlock', b: ['Trade terms — price, volume, counterparty — stay visible only to stakeholders', 'A single consistent record without broadcasting positions', 'Auditors and regulators get the views they are entitled to'], inv: 'Banks and utilities can finally trade on shared rails.', com: 'Privacy is why institutions can participate at all.' },
        { k: '4 · Why Canton', t: 'Atomic settlement across a network of networks', b: ['Credit transfer, cash leg, fees and registry attestation settle all-or-nothing', 'Independent registry, venue, custody and financing apps interoperate', 'The same architecture already settles trillions in repo and securities'], inv: 'Delivery-versus-payment removes settlement risk.', com: 'No single operator owns the market.' },
        { k: '5 · The blueprint', t: 'Registry-anchored, not registry-replacing', b: ['Integrity stays with standards bodies and independent verification', 'Credits are locked on the source registry and represented on Canton', 'Vintage, methodology and verification hashes travel with the token'], inv: 'One-way bridging prevents double issuance by construction.', com: 'Environmental integrity is not negotiated.' },
        { k: '5 · The blueprint', t: 'Programmable retirement and financing', b: ['Retirement is an irreversible on-ledger action written back to the registry', 'Retirement certificates are verifiable records for audited disclosures', 'Credits can be pledged as collateral or forward-sold for project finance'], inv: 'A collateral-eligible carbon asset opens market-making.', com: 'Developers get paid faster and cheaper.' },
        { k: '6 · Lifecycle', t: 'From verified tonne to audited claim', tb: [['Issuance', 'Registry entry', 'Anchored token with metadata'], ['Trading', 'OTC, weeks to settle', 'Atomic DvP in seconds'], ['Retirement', 'Email + PDF', 'Irreversible on-ledger record']], th: ['Stage', 'Today', 'On Canton'], inv: 'Every stage compresses cost and risk.', com: 'The claim history is cryptographically verifiable.' },
        { k: '6 · Guardrails', t: 'Integrity first, no double counting by design', b: ['Only ICVCM-grade credits eligible for tokenization', 'Corresponding-adjustment flags enforced in the issuance contract', 'Open access for project developers in the Global South'], inv: 'Infrastructure must not launder low-quality supply.', com: 'Guardrails are code, not policy memos.' },
        { k: '7 · Roadmap', t: 'Three phases to market scale', b: ['Phase 1: pilot a bounded pool of CORSIA-eligible credits with one registry partner', 'Phase 2: connect venues and custody, add forward and financing contracts', 'Phase 3: Article 6 linkage — Canton as the settlement layer between markets'], inv: 'Start narrow, prove DvP, then scale.', com: 'Each phase is measurable and public.' },
        { k: 'Conclusion', t: 'The next high-value market on institutional rails', b: ['Carbon value touching institutional settlement could reach trillions this decade', 'Canton already runs the rails: privacy, atomicity, interoperability', 'Carbon credits are the natural adjacent asset class'], inv: 'The settlement layer position is the prize.', com: 'Read the full white paper for every source.', end: true },
        { k: 'Disclaimer', t: 'Infiniti Markets LLC — full disclosure', b: ['Published by Infiniti Markets LLC as open research — informational only, not investment, legal or tax advice', 'No offer or solicitation to buy, sell or hold any asset, token or security', 'Infiniti Markets LLC does not manage money, hold client assets, or act as a broker, adviser or exchange', 'AI-assisted research from public sources; verify figures at the original publishers'], inv: 'Market projections are third-party estimates, not forecasts by Infiniti Markets LLC.', com: 'No endorsement by or affiliation with Canton, Digital Asset, or anyone named.' },
        { k: 'Thank you', t: 'Thank you', thanks: true, email: 'zephr@w3ai.io', s: 'Questions, corrections and rights requests', b: ['Open informational research published by Infiniti Markets LLC — not investment, legal or tax advice', 'No offer or solicitation, no custody or asset management, no verified reserve backing', 'AI-assisted public-source research; verify every figure at its original publisher'] },
      ],
    },
  };

  let cleanup = null;
  function destroy() { if (cleanup) cleanup(); cleanup = null; }

  // Canton Signals orb + wordmark, same artwork as the home page header.
  const BRAND = `<div class="wp-brand dk-brand notranslate" translate="no"><svg class="dk-orb" viewBox="0 0 512 512" aria-hidden="true"><circle cx="256" cy="256" r="240" fill="#e6ff6a" fill-opacity=".14"/><g style="mix-blend-mode:screen">${[0,22.5,45,67.5,90,112.5,135,157.5].map(a => `<ellipse cx="256" cy="256" rx="72" ry="224" fill="#e6ff6a" fill-opacity=".3" transform="rotate(${a} 256 256)"/>`).join('')}</g></svg><span class="dk-wordmark"><b>Canton</b>Signals</span></div>`;
  // Disclaimer always sits on slide 2, right after the cover.
  function ordered(slides) {
    const d = slides.findIndex(x => x.k === 'Disclaimer');
    if (d < 0) return slides;
    const rest = slides.filter((_, j) => j !== d);
    return [rest[0], slides[d], ...rest.slice(1)];
  }
  function slideHTML(D, s, i, n, esc, slug) {
    const editorial = slug === 'canton-network-ecosystem-deep-dive' && i >= 17 && i <= 20;
    const editorialBodies = {
      '12 · Validator roles': `<div class="dk-role-comparison"><div><span class="dk-editorial-label">APPLICATION LAYER</span><h3>Validators</h3><p>Host parties and local ledger views</p><p>Execute and validate entitled Daml views</p><p>Send confirmation or rejection</p></div><div><span class="dk-editorial-label">SHARED INFRASTRUCTURE</span><h3>Super Validators</h3><p>Sequencers order encrypted messages</p><p>Mediators coordinate confirmations</p><p>Participate in DSO operational governance</p></div></div><div class="dk-process-strip"><span>Encrypted views</span><b>→</b><span>Ordered delivery</span><b>→</b><span>Participant checks</span><b>→</b><span>Coordinated result</span></div><p class="dk-editorial-caveat">Neither role receives every application's business plaintext simply by operating a node.</p>`,
      '12 · Operator economics': `<div class="dk-economics-headline"><strong>$0</strong><div><span class="dk-editorial-label">LIVENESS-ONLY REWARD CAP</span><p>Effective April 30, 2026 · CIP-0096</p></div></div><div class="dk-economic-ledger"><div><span class="dk-editorial-label">ELIGIBLE INFLOWS</span><h3>Activity + approved rights</h3><p>Validator activity rewards</p><p>Governed SV minting rights</p><p>Contracted service income, where applicable</p></div><b class="dk-ledger-minus">−</b><div><span class="dk-editorial-label">REAL OPERATING COSTS</span><h3>Traffic + operations</h3><p>Hosting, storage and paid traffic</p><p>Staffing and operational overhead</p><p>Beneficiary distributions, where applicable</p></div></div><p class="dk-editorial-caveat">Net economics depend on realized rewards and costs — not a promised staking APY.</p>`,
      '12 · Processing and stats': `<div class="dk-observation-grid"><div><strong>65</strong><h3>Super Validator nodes</h3><p>Foundation homepage · Dec 2, 2026</p></div><div><strong>756</strong><h3>Total validators</h3><p>Same dated homepage observation</p></div><div><strong>10<span> min</span></strong><h3>Default round starts</h3><p>Governance-adjustable accounting interval</p></div><div><strong>1</strong><h3>Global Synchronizer</h3><p>Shared infrastructure operated by Super Validators</p></div></div><p class="dk-editorial-caveat">Node counts ≠ independent operators. Round intervals ≠ settlement latency.</p>`,
      '13 · Builder evidence': `<div class="dk-coverage-lead"><strong>11,908</strong><div><span class="dk-editorial-label">TRACKED REPOSITORIES</span><p>Discovery inventory, not all Canton-specific code</p></div></div><div class="dk-coverage-grid"><div><strong>764</strong><h3>Registry projects</h3><p>Snapshot · Nov 10, 2026</p></div><div><strong>725</strong><h3>Analysed repositories</h3><p>Research subset · Nov 25, 2026</p></div><div><strong>2,280</strong><h3>Developer records</h3><p>Identity-merged · Nov 25, 2026</p></div></div><div class="dk-coverage-track"><span>Discover organizations</span><b>→</b><span>Inspect relevant code</span><b>→</b><span>Verify deployment evidence</span></div><p class="dk-editorial-caveat">Research coverage is not a census of production applications or employed engineers.</p>`,
    };
    const body = s.cover
      ? `<h1>${s.t}</h1><p class="dk-sub">${esc(s.s)}</p><div class="wp-cover-rule"></div><div class="wp-meta">${s.m.map(x => `<span>${esc(x)}</span>`).join('')}</div>`
      : s.thanks
      ? `<h1>${esc(s.t)}</h1><p class="dk-sub">${esc(s.s)}</p><div class="wp-cover-rule"></div><div class="dk-thanks-contacts"><a class="dk-thanks-mail" href="mailto:${esc(s.email)}">${esc(s.email)}</a><a class="dk-thanks-site" href="https://canton.w3ai.io" target="_blank" rel="noopener noreferrer">canton.w3ai.io</a></div><div class="dk-thanks-disclosure">${s.b.map(x => `<p>${esc(x)}</p>`).join('')}</div>`
      : `<div class="wp-kicker">${esc(String(s.k).replace(/^\d+\s*·\s*/, ''))}</div><h2>${esc(s.t)}</h2>
        ${s.b ? `<ul class="dk-list">${s.b.map(x => `<li class="dk-z">${esc(x)}</li>`).join('')}</ul>` : ''}
        ${editorial ? `<div class="dk-editorial-body">${editorialBodies[s.k] || ''}</div>` : s.figure ? `<img class="dk-research-figure" src="${esc(s.figure)}" alt="${esc(s.figureAlt)}" width="900" height="480">` : ''}
        ${s.links ? `<nav class="dk-resources" aria-label="Research resources">${s.links.map(([label, url]) => `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`).join('')}</nav>` : ''}
        ${s.networkSt ? `<h3 class="dk-metric-label">Network Revenue · historical fee burns</h3><div class="dk-stats">${s.networkSt.map(x => `<div class="dk-stat dk-z"><b>${esc(x[0])}</b><span>${esc(x[1])}</span></div>`).join('')}</div><h3 class="dk-metric-label">App Statistics · tracked app revenue</h3>` : ''}
        ${s.st ? `<div class="dk-stats">${s.st.map(x => `<div class="dk-stat dk-z"><b>${esc(x[0])}</b><span>${esc(x[1])}</span></div>`).join('')}</div>` : ''}
        ${s.tb ? `<table class="dk-table dk-z"><thead><tr>${s.th.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${s.tb.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>` : ''}
        ${s.notes ? `<div class="dk-source-notes">${s.notes.map(note => `<p>${esc(note)}</p>`).join('')}</div>` : ''}
        <div class="dk-aud"><div class="dk-z"><em>For investors</em>${esc(s.inv)}</div><div class="dk-z"><em>For the community</em>${esc(s.com)}</div></div>
        `;
    return `<section class="dk-slide wp-cover${s.cover ? ' dk-cover' : ''}${s.networkSt ? ' dk-revenue-slide' : ''}${editorial ? ' dk-editorial-slide' : ''}${s.thanks ? ' dk-thanks-slide' : ''}">
      ${BRAND}
      ${body}
      <div class="dk-foot"><span>${esc(D.paper)}</span><span>${i + 1} / ${n}</span></div></section>`;
  }

  function render({ view, esc, slug, n, isolated = false }) {
    if (!isolated) destroy();
    const D0 = DECKS[slug] || DECKS['canton-network-ecosystem-deep-dive'], D = { ...D0, slides: ordered(D0.slides) };
    const key = DECKS[slug] ? slug : 'canton-network-ecosystem-deep-dive';
    const total = D.slides.length;
    let i = Math.min(Math.max((parseInt(n, 10) || 1) - 1, 0), total - 1);
    view.innerHTML = `<div class="dk-page">
      <div class="dk-top"><a class="src" href="#/whitepapers/${key}">← ${esc(D.paper)}</a><div class="eyebrow">${esc(D.kicker)}</div></div>
      <div class="dk-stage" id="dkStage"><div class="dk-frame" id="dkFrame"></div></div>
      <div class="dk-bar"><button class="action-btn" id="dkPrev2">← Prev</button>
        <div class="dk-dots">${D.slides.map((_, j) => `<button data-j="${j}" aria-label="Slide ${j + 1}">${j + 1}</button>`).join('')}</div>
        <button class="action-btn" id="dkNext2">Next →</button><button class="action-btn" id="dkZoom"${isolated ? ' hidden' : ''}>Zoom ⤢</button><button class="action-btn" id="dkPdf"${isolated ? ' hidden' : ''}>Download PDF ↓</button></div>
      <p class="dk-hint">Use ← → keys, swipe, or the numbers. Zoom opens full screen; Esc to close.</p>
    </div><div class="dk-zoom" id="dkZoomLayer" hidden><div class="dk-zframe" id="dkZFrame"></div><button class="dk-close" id="dkClose" aria-label="Close zoom">✕</button>
      <button class="dk-arrow l" id="dkZPrev" aria-label="Previous slide">‹</button><button class="dk-arrow r" id="dkZNext" aria-label="Next slide">›</button></div>`;
    const $ = id => view.querySelector('#' + id), layer = $('dkZoomLayer');
    const scroller = view.closest('.document-dialog-scroll') || (window.CIH?.scroller?.contains(view) ? window.CIH.scroller : null);
    const draw = () => {
      const html = slideHTML(D, D.slides[i], i, total, esc, key);
      $('dkFrame').innerHTML = html; $('dkZFrame').innerHTML = html;
      view.querySelectorAll('.dk-dots button').forEach((b, j) => b.classList.toggle('on', j === i));
      const h = `#/whitepapers/${key}/deck/${i + 1}`;
      if (!isolated) {
        if (CIH.hash !== h) CIH.quiet(h);
        try { if (parent !== window) parent.postMessage({ type: 'ci:route', path: h.replace(/^#\/?/, '') }, location.origin); } catch (e) {}
      }
    };
    const go = d => { i = Math.min(Math.max(i + d, 0), total - 1); draw(); };
    const open = () => { layer.hidden = false; document.body.style.overflow = 'hidden'; };
    const close = () => { layer.hidden = true; document.body.style.overflow = ''; };
    $('dkPrev2').onclick = $('dkZPrev').onclick = e => { e.stopPropagation(); go(-1); };
    $('dkNext2').onclick = $('dkZNext').onclick = e => { e.stopPropagation(); go(1); };
    view.querySelectorAll('.dk-dots button').forEach(b => b.onclick = () => { i = +b.dataset.j; draw(); });
    $('dkZoom').onclick = open;
    $('dkPdf').onclick = () => window.CantonPDF?.deck({ title: D.paper, slides: D.slides.map((s, j) => slideHTML(D, s, j, total, esc, key)) });
    $('dkClose').onclick = close;
    $('dkZFrame').onclick = e => {
      if (e.target.closest('a')) return;
      const z = e.target.closest('.dk-z'), was = z?.classList.contains('focus');
      view.querySelectorAll('#dkZFrame .dk-z').forEach(x => x.classList.remove('focus'));
      $('dkZFrame').classList.toggle('focusing', !!z && !was);
      if (z && !was) z.classList.add('focus');
    };
    const key$ = e => {
      if (e.target.closest('input,textarea,select,[contenteditable]') || (isolated && !view.closest('.document-dialog'))) return;
      if (e.key === ' ' && e.target.closest('button,a')) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
      else if (scroller && ['PageDown', 'PageUp', 'Home', 'End', ' '].includes(e.key)) {
        e.preventDefault();
        const top = e.key === 'Home' ? 0 : e.key === 'End' ? scroller.scrollHeight : scroller.scrollTop + (e.key === 'PageUp' || (e.key === ' ' && e.shiftKey) ? -1 : 1) * scroller.clientHeight * .85;
        scroller.scrollTo({ top, behavior: 'auto' });
      }
      else if (e.key === 'Escape') close();
    };
    let touch = null, lastWheel = 0;
    const ts = e => { const point = e.touches[0]; touch = point ? { x: point.clientX, y: point.clientY } : null; };
    const te = e => {
      const point = e.changedTouches[0], start = touch; touch = null;
      if (!point || !start) return;
      const dx = point.clientX - start.x, dy = point.clientY - start.y;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1);
    };
    const wheel = e => {
      // A fitting slide has nothing to scroll: wheel through slides instead.
      // Long slides retain native scrolling all the way to their controls.
      if (e.ctrlKey || Math.abs(e.deltaY) < 12 || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      if (scroller && scroller.scrollHeight > scroller.clientHeight + 2) return;
      e.preventDefault();
      if (performance.now() - lastWheel < 700) return;
      lastWheel = performance.now(); go(e.deltaY > 0 ? 1 : -1);
    };
    document.addEventListener('keydown', key$); view.addEventListener('touchstart', ts, { passive: true }); view.addEventListener('touchend', te); $('dkStage').addEventListener('wheel', wheel, { passive: false });
    const dispose = () => { document.removeEventListener('keydown', key$); view.removeEventListener('touchstart', ts); view.removeEventListener('touchend', te); $('dkStage')?.removeEventListener('wheel', wheel); if (!isolated) document.body.style.overflow = ''; };
    if (!isolated) cleanup = dispose;
    draw();
    return dispose;
  }

  async function download(slug, esc, disclosure = []) {
    const D0 = DECKS[slug];
    if (!D0 || !window.CantonPDF) throw new Error('The deck is still loading. Please try again.');
    const appendix = [];
    for (let i = 0; i < disclosure.length; i += 2) {
      appendix.push({ k: 'Research Disclaimer & Important Disclosures', t: 'Infiniti Markets LLC — full disclosure', b: disclosure.slice(i, i + 2), inv: 'Information only. Not investment advice.', com: 'Canton Signals · canton.w3ai.io' });
    }
    const slides = [...ordered(D0.slides), ...appendix];
    slides[0] = { ...slides[0], m: [`${slides.length} slides including disclosures`, 'Canton Signals Deep Dive', D0.slides[0].m[D0.slides[0].m.length - 1]] };
    return window.CantonPDF.deck({ title: D0.paper + ' Dark', slides: slides.map((s, i) => slideHTML(D0, s, i, slides.length, esc, slug)) });
  }
  window.CantonDeck = { render, destroy, download, has: s => !!DECKS[s] };
})();
document.addEventListener('click', e => { const d = e.target.closest && e.target.closest('[data-deck]'); if (d) { e.preventDefault(); e.stopPropagation(); CIH.hash = '#/whitepapers/' + d.dataset.deck + '/deck'; } }, true);
