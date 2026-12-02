# The Canton Network Ecosystem: A Deep Dive White Paper

Nov 11, 2026 · Canton Signals

**Fact and link review: December 2, 2026.** This revision distinguishes dated observations from current facts, announcements from production deployments, and institutional asset inventories from assets actually issued on Canton. The current organization is the Canton Foundation. The Global Synchronizer remains the name of the shared infrastructure, not the Foundation.

## Executive Summary

Canton Network connects independently operated applications through privacy-preserving transaction synchronization. Its institutional proposition is that organizations can retain control over their applications and data while transacting with other participants. Canton is not a ledger on which every node receives every application's full state: the protocol distributes transaction information according to the parties involved and their entitlements ([Canton privacy model](https://docs.canton.network/overview/learn/privacy-model)).

Institutional adoption is supported by identifiable announcements and operating applications, rather than by a single comparable measure of total value locked. Digital Asset announced a $355 million financing led by a16z crypto on June 11, 2026. DTCC and Digital Asset announced their Treasury-tokenization partnership on December 17, 2025, initially targeting a subset of DTC-custodied U.S. Treasuries. Neither the financing nor DTCC's overall custody inventory should be represented as capital deposited into Canton ([Digital Asset funding announcement](https://blog.digitalasset.com/press-release/digital-asset-355m-funding-canton-capital-markets); [DTCC partnership announcement](https://blog.digitalasset.com/press-release/dtcc-and-digital-asset-partner-to-tokenize-dtc-custodied-u.s.-treasury-securities-on-the-canton-network)).

The strongest analytical case is therefore specific: privacy, multi-party authorization, atomic settlement and institutional participation. The principal questions concern measurable adoption, access requirements, governance, application security and token economics. This report does not treat network activity as a promise of Canton Coin price appreciation, or an announcement as proof that an entire institution's business has moved on-chain.

## 1. Network Economics: Separate Fees, Volume, Assets and Token Price

Four measurements are often conflated in Canton coverage: the value of assets represented by applications, gross transaction or settlement volume over a period, fees or coin burns, and the market capitalization of Canton Coin (CC). These have different units and denominators. A repo asset may be reused in many transactions, so monthly turnover is not a measure of distinct assets locked. A financial institution's custody inventory is not automatically tokenized supply.

An April 30, 2026 Genfinity article reported Canton 24-hour revenue of $2.13 million, compared with $763,592 for Tron and $585,910 for Ethereum. These are historical figures from that article, not December readings. The ratio to Ethereum is approximately 3.6 times, and the ratio to Tron approximately 2.8 times. Comparing fees, revenue and burns requires the underlying provider's definitions; this report does not extrapolate that historical ranking to the present ([Genfinity, April 30, 2026](https://genfinity.io/2026/04/30/canton-network-tops-blockchain-revenue-65-million-fees/)).

| Measure | What it can show | What it does not establish |
| --- | --- | --- |
| Gross settlement or repo volume | Turnover during a stated period | Unique assets locked or token backing |
| Application asset value | Assets represented under that application's methodology | A directly comparable public-DeFi TVL figure |
| Traffic fees and CC burns | Consumption of synchronization services | Revenue distributed to CC holders |
| CC market capitalization | Market price multiplied by the provider's supply estimate | Institutional assets held by the network |

CC pricing and supply should be checked against a dated market observation. The earlier November price and inferred seven-month decline are removed because they were not backed by a reproducible observation in this paper. CoinGecko and DefiLlama remain useful reference pages, but their live readings must not be presented as the paper's fixed historical measurements ([CoinGecko](https://www.coingecko.com/en/coins/canton-network); [DefiLlama](https://defillama.com/chain/Canton)).

Canton Coin uses activity records and overlapping minting rounds. A new round begins every 10 minutes by default; that interval is a governance parameter, not an immutable protocol constant. Activity recording and minting are separate steps. Supply is dynamic: minting follows an issuance schedule and CC is burned to purchase traffic. The documentation describes traffic and holding fees and the changes introduced by CIP-0078; CIP-0096 discontinued validator liveness rewards. The maximum minting curve limits issuance rate, not a fixed terminal supply. The documentation also links the Canton Coin white paper for accounting details, so the earlier claim that issuance parameters are simply undisclosed was too strong ([Canton Coin tokenomics](https://docs.canton.network/overview/reference/canton-coin-tokenomics)).

## 2. Institutional Participation and Canton Foundation Governance

The current organization is the **Canton Foundation**, at **canton.foundation**. It fosters development of the Global Synchronizer and facilitates its governance. Its member directory and Super Validator directory describe different roles: Foundation membership, investment in Digital Asset, application operation and Super Validator operation must not be treated as interchangeable ([Canton Foundation](https://canton.foundation/); [About the Foundation](https://canton.foundation/about-the-foundation/)).

The Foundation homepage displayed 65 Super Validator nodes and 756 total validators during this December 2 review, with data attributed to The Tie. Those are dated homepage observations, not immutable counts or necessarily counts of unique organizations. Earlier references to 13 or 40 Super Validators mixed different reports and dates and have been replaced. The Foundation directory is the appropriate starting point for checking current named operators ([Canton Foundation](https://canton.foundation/)).

Digital Asset's June 11, 2026 release confirms the $355 million raise and names institutional and crypto investors including BNP Paribas, Broadridge, Citadel Securities, HSBC, Optiver and Tradeweb. It does not disclose a valuation, so this revision does not present the secondary-reported approximately $2 billion valuation as a company-confirmed fact. Capital raised by a separate treasury company is also not equivalent to funding for Digital Asset or the Foundation, and is not added to create a headline ecosystem-funding total ([Digital Asset funding announcement](https://blog.digitalasset.com/press-release/digital-asset-355m-funding-canton-capital-markets)).

Global Synchronizer governance is implemented through the DSO, or Decentralized Synchronizer Operations, party. Super Validators propose and vote on on-chain actions, with BFT confirmation thresholds. The Foundation participates through its own Super Validator node and cannot unilaterally change the network. Operational voting should be distinguished from Foundation membership and from reward weights: these are not the same mechanism ([Super Validator governance reference](https://docs.canton.network/overview/reference/sv-governance-reference)).

Canton should not be described simply as an invitation-only private chain, nor should documented onboarding requirements be hidden behind a blanket claim of unrestricted access. The Foundation's guide describes sponsor and allowlisting requirements for the shared DevNet, TestNet and MainNet environments. Local development is available before that onboarding. Open protocol development, application-level permissions and participation in the Global Synchronizer are distinct questions ([Foundation onboarding guide](https://guide.canton.foundation)).

## 3. Technical Architecture: Privacy, Daml and Atomic Settlement

Canton decomposes transactions into views and encrypts those views for entitled participants. In the documentation's simplified Alice-to-Bob-to-Charlie payment example, Alice sees her payment, Bob sees both payments, and Charlie sees his receipt. This illustrates sub-transaction privacy; it is not a universal promise that every workflow gives those parties exactly that visibility. The application's signatories, observers, choice informees and disclosure arrangements determine the actual information flow ([Canton privacy model](https://docs.canton.network/overview/learn/privacy-model)).

Sequencers order and distribute encrypted messages. Mediators aggregate the required participant confirmations and determine transaction outcomes. These operators can see addressing and operational metadata but are not given the plaintext transaction payload merely by operating synchronization infrastructure. Participant nodes hosting a party must process the views that party is entitled to see, so privacy still depends on the application's participant-hosting and disclosure choices ([Global Synchronizer architecture](https://docs.canton.network/overview/learn/global-synchronizer-architecture)).

**Daml is a smart-contract language, not a synonym for Canton or for the Global Synchronizer.** Canton is the protocol and network infrastructure that executes and synchronizes Daml-based application transactions. A Daml template defines a contract type, its data, signatories, observers and available choices. An individual contract is an immutable instance of that template. This is a different model from a Solidity contract account with mutable storage; the comparison is an analogy, not a one-to-one equivalence ([Daml language reference](https://docs.canton.network/appdev/reference/daml-language-reference)).

The earlier description implied that every action archives a contract and creates its replacement. That is not correct. A **consuming choice** archives the contract it is exercised on; a **nonconsuming choice** leaves that contract active. A consuming transfer may create a new contract with a new owner, but that is application logic, not a universal Daml rule. Ownership itself is not a mandatory built-in field in every template. Contract identifiers identify immutable instances; they are not EVM-style deployed account addresses ([Daml language reference](https://docs.canton.network/appdev/reference/daml-language-reference)).

Signatories must authorize creation of a contract. Observers receive visibility without thereby gaining the right to exercise all its choices. Controllers identify the parties whose authorization is required for a particular choice. Although these rules are declared in the template, controller expressions can depend on contract data and choice arguments: the authorized party is not necessarily a fixed identity known at compile time. Canton checks consistency, conformance to contract logic and authorization when validating ledger changes. Authorization can also flow through previously authorized contract choices; it does not require every signatory to submit a fresh signature for every nested action ([Daml language reference](https://docs.canton.network/appdev/reference/daml-language-reference); [Ledger integrity](https://docs.canton.network/overview/reference/ledger-model/integrity)).

Atomicity means an approved transaction's included operations commit together, rather than leaving only one leg completed. It does not mean arbitrary assets on unrelated synchronizers can settle atomically without configuration or reassignment. Parties, contracts and participant nodes must meet the protocol's synchronization and validation requirements ([Global Synchronizer architecture](https://docs.canton.network/overview/learn/global-synchronizer-architecture)).

Finally, privacy and immutable contracts change the threat model but do not make applications exploit-proof. The earlier claim that reentrancy, front-running and flash-loan amplification are all absent by design was overly broad. Reduced public visibility is not a guarantee against ordering abuse, incorrect authorization, economic attacks, compromised keys, oracle failures or integration vulnerabilities. Daml applications and any EVM-based integrations require their own security analysis. This paper does not claim a verified network-wide absence of incidents.

## 4. Developer Resources and Onboarding

The canonical technical documentation site is **docs.canton.network**. Its sections cover the network overview, app development, Global Synchronizer operations, integrations, SDKs and tools, and API references. The Foundation's **guide.canton.foundation** is a separate onboarding and development-fund guide, not a competing technical documentation site. **Awesome Canton**, maintained in the canton-network-devs GitHub organization, is a community-curated resource list rather than official protocol documentation ([Canton documentation](https://docs.canton.network); [Foundation guide](https://guide.canton.foundation); [Awesome Canton](https://github.com/canton-network-devs/Awesome-canton)).

The Foundation guide starts app builders with the Daml Package Manager, `dpm`, and local development. It then describes self-hosted or managed validator infrastructure, static egress IPs, a Super Validator sponsor and progression through DevNet, TestNet and MainNet. Validator-only operators can skip the app-building steps. The guide specifies separate allowlisted egress IPs for each network and Tokenomics Committee approval before a validator joins TestNet or MainNet. These requirements should be checked at the guide when onboarding; this report does not invent an approval-time guarantee ([Foundation guide](https://guide.canton.foundation)).

The same guide explains two Development Fund proposal paths. Its stated allocation targets 80% of the budget toward Foundation requests for proposals and reserves up to 20% for individual initiatives. Proposals proceed through roadmap alignment, a pull request, Special Interest Group feedback, review and voting, with milestone-based funding. This is a process description, not an assurance that an applicant will receive a grant ([Foundation guide](https://guide.canton.foundation)).

Developer education is also documented through Canton Core Academy. The official announcement describes an AngelHack-run program spanning learning, certification, an ideathon and mentorship. Such programs demonstrate investment in developer onboarding but do not establish the size of the active builder population. A small developer survey or hackathon registration count should not be substituted for a census of production developers ([Canton Core Academy announcement](https://www.canton.network/blog/angelhack-launches-canton-core-academy)).

## 5. Institutional Tokenization: Distinguish Deployment Stages

DTCC's December 17, 2025 announcement described a partnership to tokenize a subset of U.S. Treasury securities custodied at DTC and targeted an MVP in a controlled production environment in the first half of 2026. The currently linked Canton service page describes Treasury-focused initial activity and quotes a participant describing a production-like environment. It also describes broader rollout as expected in the second half of 2026. This does not substantiate the original paper's precise assertion that a full service launched in October ([DTCC partnership announcement](https://blog.digitalasset.com/press-release/dtcc-and-digital-asset-partner-to-tokenize-dtc-custodied-u.s.-treasury-securities-on-the-canton-network); [DTCC tokenization service on Canton](https://www.canton.network/dtcc-tokenization-service-on-canton)).

The service page refers to more than $100 trillion in DTCC asset inventory as an opportunity for convertible securities. That is potential scope, not assets already tokenized on Canton. Similarly, reported Broadridge repo turnover describes the activity of a particular application and period; it must not be added to custody inventories or market capitalizations to manufacture an ecosystem asset total.

A January 2026 MarketsMedia report describes cross-border intraday repo activity involving European government bonds and U.S. Treasuries with participants including Euroclear, Euronext, LSEG, TreasurySpring, Societe Generale, Tradeweb and Virtu Financial. This is evidence of a specific transaction initiative, not proof that all of those institutions' settlement operations have migrated to Canton ([MarketsMedia](https://www.marketsmedia.com/canton-network-expands-24-7-global-collateral-mobility/)).

Canton and public EVM ecosystems can serve complementary uses: private institutional workflows and public liquidity need not have identical operating models. Third-party EVM projects should be described as integrations with their own implementation and security assumptions, rather than as a replacement for Daml or a guarantee of universal bridge-free interoperability. Market-size forecasts likewise remain scenarios, not realized assets or a valuation model for CC.

## 6. Inside the Ecosystem Directory

The previous references to a current Global Synchronizer Foundation app list at sync.global were outdated; the cited sync.global page now resolves to a missing page on canton.foundation. The Foundation homepage presents app categories including explorers, bridges/oracles, custody, Daml development, analytics, DeFi, node services and tokenization. Its former canton-apps address now redirects to cantonecosystem.com, whose current directory offers role and network-utility filters. It is no longer accurately described as a seven-app, uncategorized directory ([Canton Foundation](https://canton.foundation/); [Canton ecosystem directory](https://www.cantonecosystem.com/)).

| Resource | Role | Scope caution |
| --- | --- | --- |
| Canton ecosystem directory | Partners filtered by role and network utility | A listing is not an independent security audit |
| Canton Foundation member and SV directory | Named members and Super Validator operators | Membership and node operation are different roles |
| Canton documentation | Technical concepts, development and operations | Not an exhaustive company census |
| Awesome Canton | Community-curated tools and learning links | Community inclusion is not Foundation endorsement |
| DefiLlama Canton page | Provider-defined DeFi metrics | Does not measure all institutional settlement activity |

The official ecosystem blog remains a useful historical introduction, but a sample of named projects in a blog cannot establish the ecosystem's total size today. Likewise, the Canton Signals Project Registry is a community research directory; it should not be confused with an official tally of production applications or Foundation-approved members. Counts require a date, a defined inclusion policy and a distinction among organizations, apps, nodes and repositories ([Canton ecosystem guide](https://www.canton.network/blog/the-ultimate-guide-to-canton-networks-ecosystem); [Foundation directories](https://canton.foundation/about-the-foundation/); [Awesome Canton](https://github.com/canton-network-devs/Awesome-canton)).

## 7. Stablecoins, Deposit Tokens and Payments

Stablecoins, bank deposit tokens and central bank digital currencies are different legal and economic instruments. A stablecoin's backing and redemption arrangements depend on its issuer; a deposit token represents a bank deposit under its own terms; a CBDC is issued by a central bank. A commercial-bank tokenization announcement does not establish a Canton CBDC deployment.

Societe Generale's SG-FORGE announced a Canton initiative involving EURCV and USDCV stablecoins and an Ecosystem Super Validator role. The available reporting discusses tokenized collateral and settlement uses. This paper does not infer Canton issuance balances, unrestricted U.S. availability or universal eligibility from that announcement ([Societe Generale coverage](https://cointelegraph.com/news/societe-generale-expands-tokenized-collateral-and-stablecoin-push-on-canton-network)).

Payment-versus-payment and delivery-versus-payment are application workflows that can benefit from atomic transactions. Privacy is determined by stakeholder and disclosure rules, not by assuming that all amounts are hidden from every operator or counterparty. Claims about specific payment products should identify their issuer, deployment stage, eligible users, supported assets and regulatory conditions, rather than borrowing those properties from Canton's protocol-level capabilities.

## 8. Regulatory Posture: Read the Actual Letters

On November 3, 2026, the SEC Division of Corporation Finance issued a Canton Coin staff response. Relying on the representations in the submitted letter, the Division expressed the view that CC is a digital commodity under the referenced interpretation and stated it would not recommend enforcement action for programmatic minting in the described circumstances without the specified registrations. The response explicitly says that different facts could change its position and that it is an enforcement position, **not a legal conclusion**. It is not blanket SEC approval of Canton, every application, every token sale or every transaction ([SEC Canton Coin response](https://www.sec.gov/rules-regulations/no-action-interpretive-exemptive-letters/division-corporation-finance-no-action/canton-coin-110326)).

The SEC page also links the October 30, 2026 incoming submission. The earlier assertion that the underlying legal submission was unavailable was incorrect. Readers can review both the request and the staff response rather than relying on a summary ([SEC Canton Coin response and linked submission](https://www.sec.gov/rules-regulations/no-action-interpretive-exemptive-letters/division-corporation-finance-no-action/canton-coin-110326)).

DTCC's separate tokenization no-action process concerns its described service, not a general regulator endorsement of the network. The Digital Asset/DTCC release should be read with that distinction in mind. An institution's banking, custody or payment authorization in a jurisdiction also does not automatically authorize all Canton applications. Compliance remains specific to the entity, asset, activity and applicable rules ([DTCC partnership announcement](https://blog.digitalasset.com/press-release/dtcc-and-digital-asset-partner-to-tokenize-dtc-custodied-u.s.-treasury-securities-on-the-canton-network)).

## 9. An Evidence Map: From Protocol Capability to Investable Claims

A credible ecosystem thesis needs an evidence ladder. Protocol documentation explains what the system can support; a company directory identifies organizations worth investigating; application evidence establishes whether a workflow has reached production; market observations show how a traded instrument is priced. Moving from one layer to the next requires additional evidence. Privacy documentation cannot establish a company's revenue, and a Registry profile cannot establish that its token captures fees.

![Figure 1 — Four evidence layers: protocol, organizations, applications and markets.](/canton/figures/canton-evidence-layers.svg)

The central insight is that **ecosystem breadth and economic adoption are related but different**. A larger discovery directory can improve research coverage without implying more settled assets. Conversely, one high-volume application can matter economically even if the directory count barely changes. Readers can start at the [Project Registry](https://canton.w3ai.io/registry), inspect company-level evidence, and compare those findings with the [Sources coverage page](https://canton.w3ai.io/coverage). These are Canton Signals research tools, not Foundation certifications.

For an institutional claim, record the named organization, application, instrument, environment, announcement date and latest evidence of use. If any field is missing, describe the gap rather than filling it with an estimate. The Foundation directory and canonical documentation remain the primary references for organization roles and protocol properties ([Foundation](https://canton.foundation/); [Canton documentation](https://docs.canton.network)).

## 10. Delivery-versus-Payment: Where Atomicity Starts and Stops

Delivery-versus-payment, or DvP, couples an asset transfer with its payment. The documented cross-synchronizer example begins with buyer cash and seller securities assigned to different synchronizers. A common settlement synchronizer is available to the required parties and signatories; eligible contracts are reassigned there before the DvP transaction. The included transfer legs then commit atomically. This is more precise than claiming every asset anywhere in the network is automatically available for simultaneous settlement ([1](https://docs.canton.network/overview/reference/cross-sync-dvp-example)).

![Figure 2 — Prepare assets, align them on a common synchronizer, authorize the trade and commit both included legs.](/canton/figures/canton-dvp-flow.svg)

**Reassignment and trade execution are separate stages.** Atomic execution of the paired transfer is not a guarantee that every preparatory operation is instantaneous or cannot fail. Connectivity, contract eligibility and authorization must be in place. Nor does protocol atomicity settle legal title, custody arrangements or the finality of an external bank payment that is not part of the transaction.

The economic opportunity is conditional: fewer partially completed settlement legs can reduce a specific form of principal risk, while the benefits for collateral reuse depend on the application's operational design. The diagram is a conceptual workflow, not a latency benchmark or a claim of a particular product launch. Compare dated public activity in [Explorer](https://canton.w3ai.io/explorer) with named application announcements, recognizing that private workflows may not be fully visible in public telemetry.

## 11. Privacy Is an Information-Design Problem

Privacy should be assessed at contract and workflow level, not through a blanket label. Canton defines informees and witnesses in its ledger model; a party's view depends on its role and the transaction structure. A signatory, observer or choice controller is not simply a universal reader of every related business record. Disclosure and participant hosting also affect what is available to an application or operator ([2](https://docs.canton.network/overview/reference/ledger-model/privacy)).

A useful diligence exercise is a visibility matrix: list the buyer, seller, issuer, custodian, auditor and service provider; then specify which contract data each can see and which actions each can authorize. Audit access must be designed explicitly. The existence of sub-transaction privacy does not itself prove that a regulator has sufficient access, that an application meets data-retention rules, or that a compromised participant cannot expose entitled data.

| Review question | Evidence to request | Why it matters |
| --- | --- | --- |
| Who hosts each party? | Participant and hosting arrangements | Entitled data is processed by that hosting infrastructure |
| Who can observe a contract? | Signatory, observer and disclosure definitions | Visibility is distinct from authority to act |
| Who can exercise a choice? | Controller and authorization logic | Incorrect permissions remain an application risk |
| How is audit access provided? | Explicit access and retention design | Privacy must coexist with applicable oversight |

The practical insight is that privacy and accountability can coexist, but neither is automatic. Use the [Research library](https://canton.w3ai.io/research) for company context and the official privacy and integrity references for the underlying guarantees; independently verify application-specific assurances.

## 12. Validator Diversity, Governance and Operational Resilience

A node count is not a decentralization score. Separate the number of nodes, the number of independently controlled operators, infrastructure concentration, voting rules and reward allocation. Multiple nodes operated by one organization can improve redundancy without producing the same governance diversity as independent operators. The Foundation homepage's dated figures in Section 2 therefore cannot, alone, establish control concentration or fault tolerance.

Super Validators participate in the DSO's operational governance, while application participants validate the views relevant to their parties. The documentation describes voting and confirmation requirements; a Foundation member directory is not a substitute for those rules. A meaningful resilience review would examine operator independence, hosting dependencies, upgrade coordination and recovery procedures ([Super Validator governance](https://docs.canton.network/overview/reference/sv-governance-reference); [Architecture](https://docs.canton.network/overview/learn/global-synchronizer-architecture)).

The [Validators page](https://canton.w3ai.io/validators) combines a dated startup observation with subsequent public reads. [Explorer](https://canton.w3ai.io/explorer) provides complementary public activity. Check their capture timestamps before interpreting a quiet chart as a network outage. A failed data provider, an old snapshot and a genuine network interruption are different events. Public readings are a monitoring aid, not a service-level certification or a complete private-transaction audit.

## 13. Builder Activity: What Repository Data Can and Cannot Prove

Canton Signals' committed Registry snapshot contains **764 projects**, dated November 10, 2026. The shared November 25 research statistics report **11,908 tracked repositories**, **725 analysed repositories** and **2,280 identity-merged developer records**. The contributor summary records **40,549 commits in its trailing 365-day observation window**. These figures describe this application's research coverage; they are not official counts of Canton production developers, unique active companies or Canton-specific code commits.

![Figure 3 — Dated Canton Signals coverage: 764 projects, 11,908 tracked repositories, 725 analysed repositories and 2,280 developers.](/canton/figures/canton-research-coverage.svg)

The inventory includes repositories associated with researched organizations, whose broader public work may extend beyond Canton. The analysed subset is smaller because public-history analysis and inclusion rules differ from inventory discovery. Private institutional code is not observable here. Contributor identity merging reduces duplicate records but cannot prove the population of employed engineers or eliminate every attribution ambiguity.

For diligence, examine relevant releases, contributor continuity, documentation quality and the link between a repository and a deployed product. A burst of commits can reflect maintenance or generated work rather than adoption. The [GitHub directory](https://canton.w3ai.io/github) and [Developers directory](https://canton.w3ai.io/developers) make those observations explorable. The [dated statistics file](https://canton.w3ai.io/canton/data/site-stats.json) and [developer summary](https://canton.w3ai.io/canton/data/developers-summary.json) provide reproducible sources for the graphic; newer pages may show later observations.

## 14. Signals as a Research Trail, Not a Market Oracle

The [Signals feed](https://canton.w3ai.io/signals) organizes source material, completed rewritten articles and briefings alongside supported activity types. A rewritten article is a research presentation of source material, not an independent confirmation that a claimed deployment occurred. A GitHub event establishes public repository activity, not a financial product's usage. Briefings aggregate developments and should be read together with their linked evidence.

Source publication time, collection time and rewrite time answer different questions. An older announcement collected today is not new deployment evidence. Where an article supplies original links, inspect them before repeating the headline. Attribution identifies the origin of a claim; it does not certify its accuracy. Source coverage can also be uneven because of inaccessible websites, private releases, API limits or delayed processing.

A useful reading sequence is: select the company, read the original announcement, identify its deployment stage, inspect the company's Registry context, then check for a subsequent update. The [Calendar](https://canton.w3ai.io/calendar) adds dated event context but does not independently certify that a scheduled event occurred. This sequence turns a stream of headlines into a traceable research trail without treating publication frequency as a measure of network success.

## 15. A Market Benchmark Is Not Network Asset Backing

Canton Signals' [CIPX Index](https://canton.w3ai.io/index) is a modeled basket measurement, not an issued claim on verified reserves. Its current target structure assigns 50% to Canton Coin, 40% to qualifying Registry and ecosystem-partner tokens, 5% to the Registry-only sleeve and 5% to the specified NUTS, NODE, LOCK, RIZE and HAI group. Eligibility, actual holdings, observations and exceptional conditions must be read in the implementation and current methodology rather than inferred from the target percentages alone.

| Target sleeve | Weight | Interpretation |
| --- | --- | --- |
| Canton Coin | 50% | Native anchor, not institutional asset backing |
| Qualifying Registry and partner tokens | 40% | Screened public-token exposure |
| Registry-only sleeve | 5% | Separate eligibility category |
| NUTS, NODE, LOCK, RIZE and HAI group | 5% | Named small-cap group; volume floor waived |

A rising basket does not prove rising settled assets; a falling basket does not prove declining application use. Market price, token eligibility and institutional adoption can move independently. Historical constituent comparisons normalized to 100 are not reconstructed historical CIPX basket returns. Modeled NAV requires explicit capital, holdings, prices and float assumptions; it is not derived from index points alone. Custody, reserves and issuance remain unverified.

For research, compare a dated basket observation with a dated operational measure instead of searching for a guaranteed price relationship. This section summarizes the tool's interpretation boundaries and does not alter its calculations, holdings or eligibility rules. Thin liquidity, missing prices and changing membership remain material limitations for anyone attempting to replicate an illustrative basket.

## 16. A Practical Diligence Scorecard and Research Agenda

The most useful next step is a repeatable evidence checklist, not a single composite hype score. Each row below asks a different question and deliberately avoids assigning unsupported numerical ratings. An unresolved field should remain unresolved. A primary source can be strong evidence of an announcement while still offering limited evidence of production scale.

| Dimension | Minimum evidence | Unresolved risk |
| --- | --- | --- |
| Affiliation | Named Canton relationship and original source | Association mistaken for official membership |
| Deployment | Identified application, environment and dated status | Pilot presented as general production |
| Asset and rights | Issuer, instrument, custody and redemption terms | Token representation mistaken for enforceable title |
| Operations | Participant access, resilience and recovery arrangements | Hidden dependency or single-operator concentration |
| Economics | Units, period, provider definition and attribution | Turnover confused with assets or holder revenue |
| Security | Authorization design, review scope and incident evidence | Protocol features treated as application immunity |
| Legal scope | Entity-, activity- and jurisdiction-specific documents | Conditional staff position treated as blanket approval |

The research agenda follows directly: obtain longitudinal, comparable application metrics; document operator concentration with named entities; verify deployment progression; and separate token-market observations from cash-flow claims. These are proposed research priorities, not assertions that Canton Signals already has complete answers.

Readers can triangulate the [Project Registry](https://canton.w3ai.io/registry), [Signals](https://canton.w3ai.io/signals), [Network Analytics](https://canton.w3ai.io/network/analytics), [API documentation](https://canton.w3ai.io/api) and [Data Exports](https://canton.w3ai.io/exports). Network Analytics describes the site's observed network and traffic context; it is not a comprehensive chain audit. API access depends on endpoint scope and authorization, and an export preserves the source's limits rather than removing them. This framework is informational research, not investment, legal or tax advice.

## Conclusion

Canton's distinctive proposition is privacy-preserving interoperability for independently operated financial applications. Evidence of institutional participation and funded development is meaningful, but it should be presented with precise deployment stages and measurement boundaries. Daml's immutable contracts, consuming and nonconsuming choices, and explicit authorization model are central to understanding the system; they are not a guarantee that every application is secure.

The most useful next steps for readers are practical: check the Canton Foundation's current directories, use docs.canton.network for technical claims, follow guide.canton.foundation for onboarding and grants, and use Awesome Canton as a community discovery resource. Evaluate each financial product separately, preserve the dates of observations and avoid converting gross turnover, custody inventory or staff regulatory positions into claims they do not support.

## Sources

- [Canton Foundation — Current organization and dated network indicators](https://canton.foundation/)
- [Canton Foundation — Mission, members and Super Validators](https://canton.foundation/about-the-foundation/)
- [Canton ecosystem — Current categorized partner directory](https://www.cantonecosystem.com/)
- [Canton Foundation — Onboarding and Development Fund guide](https://guide.canton.foundation)
- [Awesome Canton — Community-curated resource repository](https://github.com/canton-network-devs/Awesome-canton)
- [Canton Network — Canonical technical documentation](https://docs.canton.network)
- [Canton documentation — Privacy model](https://docs.canton.network/overview/learn/privacy-model)
- [Canton documentation — Global Synchronizer architecture](https://docs.canton.network/overview/learn/global-synchronizer-architecture)
- [Canton documentation — Daml language reference](https://docs.canton.network/appdev/reference/daml-language-reference)
- [Canton documentation — Ledger integrity and authorization](https://docs.canton.network/overview/reference/ledger-model/integrity)
- [Canton documentation — Super Validator governance](https://docs.canton.network/overview/reference/sv-governance-reference)
- [Canton documentation — Canton Coin tokenomics](https://docs.canton.network/overview/reference/canton-coin-tokenomics)
- [Digital Asset — June 11, 2026 funding announcement](https://blog.digitalasset.com/press-release/digital-asset-355m-funding-canton-capital-markets)
- [Digital Asset and DTCC — December 17, 2025 Treasury-tokenization partnership](https://blog.digitalasset.com/press-release/dtcc-and-digital-asset-partner-to-tokenize-dtc-custodied-u.s.-treasury-securities-on-the-canton-network)
- [Canton Network — Current DTCC tokenization service page](https://www.canton.network/dtcc-tokenization-service-on-canton)
- [SEC — November 3, 2026 Canton Coin response and incoming submission](https://www.sec.gov/rules-regulations/no-action-interpretive-exemptive-letters/division-corporation-finance-no-action/canton-coin-110326)
- [Genfinity — Historical fee comparisons, April 30, 2026](https://genfinity.io/2026/04/30/canton-network-tops-blockchain-revenue-65-million-fees/)
- [Canton Network — Canton Core Academy announcement](https://www.canton.network/blog/angelhack-launches-canton-core-academy)
- [MarketsMedia — Cross-border collateral mobility report](https://www.marketsmedia.com/canton-network-expands-24-7-global-collateral-mobility/)
- [Cointelegraph — Societe Generale tokenized collateral and stablecoins](https://cointelegraph.com/news/societe-generale-expands-tokenized-collateral-and-stablecoin-push-on-canton-network)
- [Canton Network — Historical ecosystem introduction](https://www.canton.network/blog/the-ultimate-guide-to-canton-networks-ecosystem)
- [CoinGecko — Live CC market reference, not an archived observation](https://www.coingecko.com/en/coins/canton-network)
- [DefiLlama — Provider-defined Canton DeFi metrics](https://defillama.com/chain/Canton)

### Canton Signals — Application Links and Research Resources

These same-application resources support discovery and reproducibility. They are published by Canton Signals / Infiniti Markets LLC, not the Canton Foundation. Dated local files substantiate this report's coverage figures; current pages can contain newer observations. Internal pages supplement, rather than replace, the primary sources above.

- [Project Registry — Company discovery and sourced Canton relationships](https://canton.w3ai.io/registry)
- [Sources — Research coverage and source context](https://canton.w3ai.io/coverage)
- [Signals — Article, briefing and activity research trail](https://canton.w3ai.io/signals)
- [Research — Company deep dives and thematic reports](https://canton.w3ai.io/research)
- [Showcase — Company research profiles](https://canton.w3ai.io/showcase)
- [Graph — Explore researched ecosystem relationships](https://canton.w3ai.io/network)
- [Galaxy — Visual exploration of Registry coverage](https://canton.w3ai.io/universe)
- [Validators — Timestamped validator observations](https://canton.w3ai.io/validators)
- [Explorer — Public chain activity and capture dates](https://canton.w3ai.io/explorer)
- [GitHub — Public repository observations](https://canton.w3ai.io/github)
- [Developers — Public contributor profiles and research coverage](https://canton.w3ai.io/developers)
- [Calendar — Official-source event snapshots](https://canton.w3ai.io/calendar)
- [CIPX Index — Modeled market basket, not verified backing](https://canton.w3ai.io/index)
- [Network Analytics — Site traffic and observed network context](https://canton.w3ai.io/network/analytics)
- [API — Endpoint documentation and access requirements](https://canton.w3ai.io/api)
- [Data Exports — Supported research downloads](https://canton.w3ai.io/exports)
- [Registry snapshot — November 10, 2026 research inventory](https://canton.w3ai.io/canton/data/registry.json)
- [Research statistics — November 25, 2026 coverage figures](https://canton.w3ai.io/canton/data/site-stats.json)
- [Developer summary — November 25, 2026 observation scope](https://canton.w3ai.io/canton/data/developers-summary.json)
- [Research Disclaimer & Important Disclosures — Infiniti Markets LLC](https://canton.w3ai.io/disclaimer)
