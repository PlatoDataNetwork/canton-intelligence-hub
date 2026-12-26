/**
 * Search title and description of each Core, Library, RWA and Validator article, keyed by article id.
 * Written from the article's own headline and summary in public/canton/research/*-2026.json, cut to the
 * length search results show (title up to 60 characters, description up to 160). Deep dives carry
 * their own in deepdives-2026.json. Add an entry here when an article joins one of those catalogs;
 * research-seo.test.ts fails until it has one.
 */
export type ResearchSeo = { title: string; description: string };

const T: Record<string, [title: string, description: string]> = {
  "canton-vs-chainlink-dvp": ["Canton vs. Chainlink: Two Models for Cross-Chain DvP", "How Canton and Chainlink approach cross-chain delivery versus payment (DvP), atomic settlement, privacy and institutional deployment."],
  "network-of-networks": ["Canton's Network of Networks: Not Another Generic DLT", "How Canton connects independent, privacy-preserving ledgers through shared coordination, and the trade-offs for institutional workflows."],
  "canton-vs-r3-corda": ["Canton vs. R3 Corda: Which Network Fits Global Banking?", "How Canton and R3 Corda compare for global banks: synchronized settlement, shared liquidity, privacy and consortium deployment."],
  "tokenization-platforms-2026": ["Top 5 Institutional Tokenization Platforms in 2026", "A comparison of the five leading platforms institutions use to issue and settle tokenized regulated securities in 2026."],
  "canton-vs-hyperledger-fabric": ["Canton vs. Hyperledger Fabric: Privacy and Governance", "How Canton and Hyperledger Fabric differ on privacy granularity, membership, governance and cross-network composability, and what decides the shortlist."],
  "sub-transaction-privacy-explained": ["Sub-Transaction Privacy on Canton: Who Sees What", "How one Canton transaction splits across counterparties, what sync-domain operators can and cannot learn, and where the privacy guarantees stop."],
  "canton-coin-economics-explained": ["Canton Coin Economics: Burn-and-Mint, Supply and Fees", "Where Canton Coin comes from, how usage fees are burned, and what the no-pre-mine design means for institutions evaluating the network."],
  "canton-ecosystem-by-the-numbers": ["Canton Ecosystem by the Numbers: Companies and Repos", "A snapshot of the Canton registry: what companies do, how far along they claim to be, and where the open-source activity actually sits."],
  "dtcc-tokenization-institutional-adoption": ["DTCC Tokenization on Canton: What Adoption Really Means", "DTCC's Canton launch marks service availability, not proven adoption at scale. What access agreements and eligible assets actually establish."],
  "broadridge-dlr-repo-market": ["Broadridge DLR on Canton: Repo Volume and Market Scale", "Broadridge's reported repo volume on Canton signals real activity. How to tell throughput from asset backing, deployment scope and measurable benefits."],
  "canton-institutional-adoption-scorecard": ["Measuring Institutional Adoption Across Canton", "A scorecard that separates reported ecosystem breadth from operational evidence: connections, pilots, production trades and recurring activity."],
  "canton-tokenized-treasury-collateral": ["Tokenized Treasuries on Canton: Custody to Collateral", "A framework for tokenized Treasuries on Canton: custody entitlements, token movement, collateral eligibility, actual financing use and settlement hours."],
  "canton-securities-lending": ["Securities Lending on Canton: Intraday Loans Explained", "Intraday securities lending on Canton: demonstrated transfers versus proposed lifecycle controls, collateral safeguards and the evidence still needed."],
  "canton-stablecoins-cash-leg": ["Canton's Cash Leg: USDCx and Institutional Settlement", "What USDCx brings to dollar settlement on Canton: USDC backing, transfer support, conversion access and the evidence of actual production use."],
  "canton-tokenized-deposits": ["Tokenized Deposits on Canton: Commercial-Bank Money", "Tokenized deposits on Canton assessed: reported execution, technical launches and planned availability, and what each means for institutional access."],
  "canton-cross-border-collateral": ["Cross-Border Collateral on Canton: Bonds and Currencies", "Demonstrated cross-border collateral workflows on Canton, with the currency haircuts, custody risks and institutional requirements behind them."],
  "canton-asset-manager-tokenization": ["Asset Managers on Canton: Tokenized Fund Issuance", "How Canton could reshape fund issuance, distribution and transfer agency, with Benji evidence and the line between integration and deployed products."],
  "canton-dvp-settlement-design": ["Designing DvP on Canton: Atomicity, Timing and Liquidity", "Designing delivery versus payment on Canton: atomicity versus speed, synchronizer dependencies, settlement timing, funding needs and netting."],
  "canton-daml-contract-engineering": ["Daml Contract Engineering: Authority and Lifecycle", "A guide to Daml authority, contract lifecycles and hypothetical financial workflows: visibility versus control, and archival versus data erasure."],
  "canton-global-synchronizer": ["The Global Synchronizer: Coordination Without Shared Data", "How Canton's Global Synchronizer separates private execution from shared coordination, and what to scrutinize on metadata, governance and resilience."],
  "canton-token-standard-interoperability": ["Canton Token Standards: Interfaces and Interoperability", "Canton token holdings, transfer instruction versions and context retrieval, plus the checks needed to assess interoperability in practice."],
  "canton-node-custody-key-management": ["Participant Custody on Canton: Keys, Hosting, Recovery", "A guide to Canton custody: key authority, hosting, encryption and authentication, versioned repair guidance and recovery boundaries."],
  "canton-smart-contract-upgrades": ["Upgrading Canton Apps Without Stranding Agreements", "Canton upgrades need separate judgments on compatibility, readiness, activation and recovery, with existing agreements central to release decisions."],
  "canton-compliance-selective-disclosure": ["Selective Disclosure on Canton: Regulatory Access", "Privacy, supervisory authority, reporting completeness and retention on Canton, and why technical access is not the same as legal compliance."],
  "canton-oracles-market-data": ["Oracles on Canton: External Prices, NAV and Evidence", "An evidence-based look at Canton's oracle integrations: external prices, fund NAV, reserve evidence and connectivity versus production adoption."],
  "canton-institutional-defi": ["Institutional DeFi on Canton: Controlled Composability", "How Canton connects institutional workflows without removing permissions, and how collateral mobility changes credit, cash and upgrade dependencies."],
  "canton-operational-resilience": ["Operational Resilience on Canton: Recovery Planning", "Canton recovery guidance on backup dependencies, conditional validator recovery and repair risks, and why continuous finance needs preparation."],
  "canton-collateral-risk-management": ["Collateral Risk on Canton: Haircuts, Margin and Default", "Canton collateral risk: reported milestones versus hypothetical haircut design, margin controls, currency exposure, concentration limits and default."],
  "canton-security-model": ["Canton Security Model: Privacy, Authorization, Finality", "How sub-transaction privacy, party-based authorization and deterministic finality work on Canton, and where institutional responsibility remains."],
  "rwa-canton-next-100-trillion": ["Canton and the Next $100 Trillion of Tokenized Assets", "Sizing the addressable pool, separating forecasts from live flow, and mapping ten sectors where Canton is already carrying real-world assets."],
  "rwa-institutional-evaluation-framework": ["RWA Tokenization Evaluation Framework for Canton", "A source-verified due diligence method for institutional RWA deployments on Canton: nine diagnostic lenses, a four-stage workflow and a risk matrix."],
  "rwa-us-treasuries-dtcc": ["U.S. Treasuries on Canton: DTCC Tokenized Securities", "How the SEC no-action letter and the DTCC–Digital Asset partnership put a subset of U.S. Treasuries on Canton, and what the first live moves show."],
  "rwa-repo-financing-broadridge": ["Repo on Canton: Broadridge DLR and Weekend Financing", "Canton's largest live workload by value: what Broadridge's $7–8 trillion monthly figures measure, and how stablecoin-funded weekend repo works."],
  "rwa-broadridge-canton-report": ["Broadridge and Canton: DLR Mechanics and CC Reserve", "How Broadridge's $7.6T-a-month repo platform uses Canton, how it earns Canton Coin as a Super Validator, and what its locked CC reserve consists of."],
  "rwa-money-market-funds": ["Tokenized Money Market Funds on Canton", "Hashnote USYC, Franklin Templeton's Benji and Calastone's tokenised distribution show how fund shares become collateral on Canton."],
  "rwa-stablecoins-payment-cash": ["USDCx on Canton: Settlement Cash for Tokenized Markets", "No tokenized asset market works without on-chain cash. How Circle's xReserve brought a USDC-backed dollar to Canton, and who is using it."],
  "rwa-digital-bond-issuance": ["Digital Bonds on Canton: Société Générale's U.S. First", "SG-FORGE, Broadridge and DRW issued and bought a SOFR-linked floating-rate note on Canton. What it proves about native issuance."],
  "rwa-private-credit": ["Private Credit on Canton: T-RIZE and Kairos Loan Notes", "A senior secured litigation-finance programme with a $50 million first tranche on Canton, and what permissioned controls look like in practice."],
  "rwa-public-equities": ["Public Equities on Canton: Fairmint, CNTN and TSV", "An SEC-registered transfer agent kept the official ownership record on Canton for a Nasdaq-listed company's shares, traded atomically on TSV."],
  "rwa-energy-commodities": ["Natural Gas Post-Trade on Canton: The Eleox Venture", "Physical gas trading involves confirmations, pipeline nominations and invoice reconciliation. A trader-owned joint venture runs them on Canton."],
  "rwa-precious-metals": ["Tokenized Gold and Silver on Canton: eXAU and eXAG", "Ember Protocol's eXAU and eXAG listed on Temple bring LBMA Good Delivery bullion on-chain alongside Treasuries and equities."],
  "rwa-collateral-securities-lending": ["Collateral Mobility on Canton: Repo and Lending in Hours", "Intraday lending of tokenized Treasuries, $10 million collateral moves and repos measured in hours: how Canton is used to mobilise collateral."],
  "rwa-24-7-trading-derivatives": ["24/7 Trading on Canton: Tokenized Assets and Perpetuals", "From Tradeweb's real-time Treasury trade to Canborsa's perpetuals on tokenized stocks, gold and oil: the trading layer forming on Canton."],
  "validators-canton-node-network-overview": ["How Canton's Validator Node Network Actually Works", "What a Canton validator is, how it differs from a proof-of-stake validator, and the layers that keep the Global Synchronizer running."],
  "validators-who-runs-canton": ["Who Runs Canton: Super Validators and App Providers", "A map of the operators behind the Global Synchronizer, from founding Super Validators to independent validators and featured application providers."],
  "validators-transaction-lifecycle": ["Inside a Canton Transaction: From Submission to Commit", "A Canton transaction step by step through sequencing, private routing, confirmation and mediation, and what each node sees along the way."],
  "validators-security-model": ["Canton Validator Security: Fault Tolerance and Keys", "How the network tolerates misbehaving operators, what an attacker could and could not learn, and the controls validator operators are responsible for."],
  "validators-incentives-rewards": ["Canton Validator Rewards: How Canton Coin Is Earned", "The Canton Coin mint curve, the split between Super Validators, validators and app providers, and why rewards follow activity rather than stake."],
  "validators-operating-costs": ["What It Costs to Run a Canton Validator", "Hardware, cloud, traffic fees, staff time and compliance: a practical cost picture for Canton validators and Super Validators."],
  "validators-governance": ["Global Synchronizer Governance: Votes, CIPs, Upgrades", "How Super Validators decide on parameters, new members and software upgrades, and the role of the Global Synchronizer Foundation."],
  "validators-risks-outlook": ["Canton Validator Network Risks and What to Watch Next", "Concentration, coin-price exposure, operational complexity and growth: the signals that will show whether Canton's node network is maturing."],
  "canton-for-dummies": ["Canton for Dummies: The Network Explained Simply", "A deep dive with no jargon. Stickers, secret notes and playground monitors explain how Canton, validators and Canton Coin work."],
};

export function researchSeo(id: string): ResearchSeo | null {
  const row = Object.hasOwn(T, id) ? T[id] : undefined;
  return row ? { title: row[0], description: row[1] } : null;
}

export const RESEARCH_SEO_IDS: readonly string[] = Object.keys(T);
