# The Canton Network Ecosystem: A Deep Dive White Paper

Nov 11, 2026 · Canton Signals

**Fact and link review: December 2, 2026.** This revision distinguishes dated observations from current facts, announcements from production deployments, and institutional asset inventories from assets actually issued on Canton. The current organization is the Canton Foundation. The Global Synchronizer remains the name of the shared infrastructure, not the Foundation.

## Executive Summary

Canton Network connects independently operated applications through privacy-preserving transaction synchronization. Its institutional proposition is that organizations can retain control over their applications and data while transacting with other participants. Canton is not a ledger on which every node receives every application's full state: the protocol distributes transaction information according to the parties involved and their entitlements ([Canton privacy model](https://docs.canton.network/overview/learn/privacy-model)).

Institutional adoption is supported by identifiable announcements and operating applications, rather than by a single comparable measure of total value locked. Digital Asset announced a $355 million financing led by a16z crypto on June 11, 2026. DTCC and Digital Asset announced their Treasury-tokenization partnership on December 17, 2025, initially targeting a subset of DTC-custodied U.S. Treasuries. Neither the financing nor DTCC's overall custody inventory should be represented as capital deposited into Canton ([Digital Asset funding announcement](https://blog.digitalasset.com/press-release/digital-asset-355m-funding-canton-capital-markets); [DTCC partnership announcement](https://blog.digitalasset.com/press-release/dtcc-and-digital-asset-partner-to-tokenize-dtc-custodied-u.s.-treasury-securities-on-the-canton-network)).

The strongest analytical case is therefore specific: privacy, multi-party authorization, atomic settlement and institutional participation. The principal questions concern measurable adoption, access requirements, governance, application security and token economics. This report does not treat network activity as a promise of Canton Coin price appreciation, or an announcement as proof that an entire institution's business has moved on-chain.

## 1. Network Economics: Separate Fees, Volume, Assets and Token Price

Four measurements are often conflated in Canton coverage: the value of assets represented by applications, gross transaction or settlement volume over a period, fees or coin burns, and the market capitalization of Canton Coin (CC). These have different units and denominators. A repo asset may be reused in many transactions, so monthly turnover is not a measure of distinct assets locked. A financial institution's custody inventory is not automatically tokenized supply.

### Current Revenue Observation — Completed UTC Days

DefiLlama's Canton application-revenue dataset reports **$193,515.61 over 30 completed daily buckets** and **$5,978.09 for the latest completed 24-hour bucket**. The 30-day window is November 2, 2026 at 00:00 UTC through December 2, 2026 at 00:00 UTC, excluding the endpoint. The 24-hour window is December 1 at 00:00 UTC through December 2 at 00:00 UTC. The sum of the 30 archived daily values reproduces the reported total to the cent; the separate December 2 current-day bucket is excluded. [R1] These are **tracked application revenues**, not a verified measure of all Global Synchronizer traffic burns, institutional settlement revenue, or validator/Super Validator income.

![Figure 4 — Canton tracked-app revenue and fees, exact completed UTC windows and retrieval date.](/canton/figures/canton-app-revenue.svg)

For the same completed-day windows, tracked application **fees** were $219,996 over 30 days and $6,439 over 24 hours. Revenue is the portion retained under each tracked protocol's definition; fees can include amounts paid to other participants such as liquidity providers. DefiLlama's page lists Temple and Cantex, and its displayed per-protocol rows and current-day entries can refresh on a different cadence from completed-day aggregates. We use the dated aggregate plus reconciled daily history, not a mix of those readings. [R2]

**[R1] Revenue source and exact date:** [DefiLlama Canton revenue](https://defillama.com/revenue/chain/canton) and its [daily-revenue API](https://api.llama.fi/overview/fees/Canton?dataType=dailyRevenue&excludeTotalDataChart=false&excludeTotalDataChartBreakdown=true), retrieved 2026-12-02T09:08:00Z. Daily dates and values are preserved in the [Canton Signals observation record](https://canton.w3ai.io/canton/data/canton-economics-review-2026-12-02.json). The website rounds the same totals to $193,516 and $5,978.

**[R2] Fee source and exact date:** [DefiLlama Canton app fees](https://defillama.com/fees/chain/canton) and [daily-fees API](https://api.llama.fi/overview/fees/Canton?excludeTotalDataChart=false&excludeTotalDataChartBreakdown=true), retrieved 2026-12-02T09:08:00Z. These fee totals are not labeled revenue. No current, comparable whole-Global-Synchronizer revenue total was verified in this review; the earlier April 30 $2.13 million comparison is therefore not reused as a current figure or substituted for app revenue.

![Figure 11 — Daily tracked application revenue, November 2–December 1, 2026 UTC, from the archived DefiLlama observation; not whole-network income.](/canton/figures/canton-revenue-timeline.svg)

The daily chart reveals variation hidden by a single rolling total. Each bar is a completed UTC day's tracked-app revenue, using a zero-based USD axis and the same 30 observations as [R1]. It does not measure adoption, transaction counts or validator payouts. A higher bar cannot establish which business workflow caused the change without application-level evidence.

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

![Figure 12 — Builder journey from local Daml development to network-specific onboarding and production controls; not an approval-time commitment.](/canton/figures/canton-builder-path.svg)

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

![Figure 13 — Entitlement matrix for the official Alice–Bob–Charlie example; actual visibility follows each application's contract and disclosure design.](/canton/figures/canton-privacy-matrix.svg)

| Review question | Evidence to request | Why it matters |
| --- | --- | --- |
| Who hosts each party? | Participant and hosting arrangements | Entitled data is processed by that hosting infrastructure |
| Who can observe a contract? | Signatory, observer and disclosure definitions | Visibility is distinct from authority to act |
| Who can exercise a choice? | Controller and authorization logic | Incorrect permissions remain an application risk |
| How is audit access provided? | Explicit access and retention design | Privacy must coexist with applicable oversight |

The practical insight is that privacy and accountability can coexist, but neither is automatic. Use the [Research library](https://canton.w3ai.io/research) for company context and the official privacy and integrity references for the underlying guarantees; independently verify application-specific assurances.

## 12. Validators vs Super Validators: Processing, Economics and Resilience

### Validators — The Application and Party-Hosting Layer

A regular validator connects to the Global Synchronizer as a client. Its participant node hosts ledger parties, accepts application submissions, executes Daml logic and validates the transaction views those hosted parties are entitled to see. It checks consistency and authorization, communicates confirmation or rejection, and applies an approved result to its local ledger. It does not obtain every other application's plaintext state merely because it is a validator. Standard validators do not operate the Global Synchronizer's sequencer or mediator components; the official architecture describes outbound connections to SV endpoints rather than inbound connectivity for standard validators. [V1]

A validator can support several users, parties or applications; “one node” does not equal “one business” or “one user.” Managed hosting and self-hosting are operating choices with different cost and data-control implications. Onboarding requires the applicable license, sponsorship and environment rules described by the Foundation guide. A regular validator license is not an automatic right to operate an SV or vote in the DSO. [V1, V2]

### Super Validators — Shared Ordering, Coordination and Governance

Super Validators operate the distributed infrastructure supporting the shared synchronizer, including sequencers and mediators. Sequencers order encrypted messages and deliver them to addressed participants. Mediators collect the required confirmation responses and coordinate approval or rejection. The application's participants validate the entitled contract views; shared infrastructure coordinates the outcome without receiving plaintext transaction payloads merely by performing those roles. Addressing and operational metadata remain visible as required for delivery. [V1]

SVs also perform DSO operational governance under the documented voting and confirmation rules. This is not the same as Foundation membership, Digital Asset investment or an equal allocation of CC reward rights. The system's fault tolerance depends on its actual consensus and confirmation configuration; a public SV node count alone cannot establish an exact number of independently controlled operators or the failure threshold of every component. [V2]

![Figure 5 — Validators process entitled application views; Super Validators order encrypted messages, coordinate outcomes and participate in operational governance.](/canton/figures/canton-validator-roles.svg)

| Function | Regular validator | Super Validator infrastructure |
| --- | --- | --- |
| Hosts application parties and local ledger views | Yes, for its hosted parties | SV deployments also have participants for their own required roles |
| Executes and checks business-contract logic | Participant validates entitled views | Synchronization role does not replace participant validation |
| Orders Global Synchronizer messages | Connects as a client | Sequencers provide shared ordering |
| Coordinates transaction confirmations | Sends required responses | Mediators coordinate approval or rejection |
| Sees all business plaintext | No | No, not by virtue of sequencing or mediation |
| DSO operational voting | Not granted by ordinary validator license | Documented SV governance role |

The comparison above summarizes role boundaries from the official architecture and governance references, not a list of every process in every deployment. [V1, V2]

### Validator Economics — Activity Matters; Uptime Alone No Longer Pays

The official FAQ, tokenomics reference and CIP-0096 agree: **validator liveness-only rewards were capped at $0 effective April 30, 2026**. A live validator can still record liveness, but that record is not a current paid uptime bonus. Presenting a fixed passive CC yield for merely keeping a node online would therefore be inaccurate. Validators now rely on eligible activity rewards under the applicable rules. The tokenomics reference identifies `ValidatorRewardCoupon` activity for calls to `AmuletRules_Transfer` or CC burning; exact reward realization follows round accounting, eligibility and collection, not a universal payment per transaction. [V3]

An app provider's featured-app reward is a distinct entitlement. The current documentation distinguishes CIP-0104 traffic-based rewards from the legacy marker mechanism and says activation is governed separately per network. It would be wrong to assume that every hosted application earns featured-app rewards or that a validator operator automatically owns every app-provider coupon. Delegation and beneficiary-sharing arrangements must be checked before attributing income. [V3]

For an operator, net economics are **realized eligible rewards and contracted service income, less infrastructure, paid traffic, operational overhead and any beneficiary distributions**. USD profitability also depends on the price actually realized for CC and costs paid in other currencies. This is a cost framework, not an APY forecast. No verified operator-specific profit, equal reward allocation or guaranteed return is asserted here.

### Super Validator Economics — Approved Rights, Not Uniform Staking Yield

The official SV rewards reference says an SV creates an `SvRewardCoupon` each round. Minting rights are granted through the Tokenomics Committee and recorded through the CIP process in exchange for operating an SV or contributing key infrastructure or activity. These rights can reflect different approved contributions; multiplying the number of nodes by a supposed identical daily payout is not a valid reward estimate. Reward rights, organizational independence and governance voting must be evaluated separately. [V4]

SV operators fund shared services and operational resilience, not just a party-hosting endpoint. Their economic analysis needs actual approved reward rights, realized minting, staffing, hosting, storage, availability requirements and any sharing agreements. CC issuance rewards are newly minted under the schedule, whereas traffic purchases burn CC. The two flows should not be described as a direct distribution of every dollar of user fees to SVs or CC holders. [V3, V4]

![Figure 6 — Validator activity rewards, governed SV minting rights, traffic budgets and real operating costs are separate economic inputs.](/canton/figures/canton-validator-economics.svg)

### Processing Capabilities — Bytes, Validation and Fan-Out, Not Invented TPS

The transaction-processing sequence is specific: a submitting participant sends encrypted views; sequencers order and deliver messages; entitled participants decrypt and validate their views; mediators collect responses; the result returns through sequencing; participants update their ledgers. The workload can include confirmation requests, confirmation responses, topology updates, reward-collection workflows and active-contract-set commitments. Traffic therefore measures sequenced message work, not simply the number of user trades. [V1, V5]

Traffic is accounted **per participant**, so hosted parties share its balance. The free base allowance is consumed before purchased extra traffic. When both are exhausted, attempted writes are denied until allowance recovery or a top-up; validator-app safeguards can pause earlier to reserve top-up capacity. The traffic reference says SV participants and mediators have unlimited traffic allowance. That is an exemption from that traffic quota, **not unlimited CPU, bandwidth, TPS or instantaneous settlement**. [V5]

For an exact transaction, the official FAQ recommends the preparation endpoint's cost estimate or participant logs for actual traffic. Its worked logs dated **July 10, 2025** show a 6,093-byte confirmation request plus a 651-byte confirmation response: **6,744 bytes in that example**. This is not an average across the network or a current fee quote. The documentation's sample configuration is likewise not proof of today's MainNet price per MB; current prices and allowances must be read from the relevant live contracts. [V6]

Processing capacity depends on application logic, number and size of views, recipient fan-out, participant resources, database performance, network latency and synchronization configuration. **No audited current per-validator or per-SV TPS/latency benchmark was established from the reviewed sources.** Transaction counts, dollar settlement turnover and default minting-round intervals cannot fill that gap. A new round every 10 minutes is an accounting parameter, not a ten-minute block time or settlement-time promise. [V1, V3, V5]

### Dated Statistics and What They Do Not Prove

| Observation | Exact observation date or source date | Interpretation boundary |
| --- | --- | --- |
| 65 Super Validator nodes | Canton Foundation homepage retrieved December 2, 2026; The Tie attribution | Not 65 proven independent organizations or equal reward rights |
| 756 total validators | Same homepage retrieval, December 2, 2026 | Homepage label; do not infer 691 ordinary validators by subtraction |
| $0 liveness-reward cap | Effective April 30, 2026 under CIP-0096 | Does not eliminate eligible activity rewards |
| 10-minute default round starts | Tokenomics reference reviewed December 2, 2026 | Governance-adjustable accounting interval; not latency |
| 6,744 example traffic bytes | FAQ example logs July 10, 2025; reviewed December 2, 2026 | Single example, not network average, TPS or price |

![Figure 7 — Dated validator labels, accounting interval and example traffic cost, with explicit throughput limits.](/canton/figures/canton-validator-stats.svg)

A node count is not a decentralization score. Independent operator control, hosting concentration, actual voting configuration and recovery processes are the substantive resilience questions. The [Validators page](https://canton.w3ai.io/validators) and [Explorer](https://canton.w3ai.io/explorer) expose timestamped public observations. Check capture dates before interpreting an old snapshot or a failed provider as a network outage. These are research tools, not service-level certifications or a complete audit of private activity.

### Validator Fact-Check References

- **[V1]** [Official Global Synchronizer architecture](https://docs.canton.network/overview/learn/global-synchronizer-architecture), reviewed December 2, 2026: participant validation, sequencers, mediators and standard-validator connectivity.
- **[V2]** [Official SV governance](https://docs.canton.network/overview/reference/sv-governance-reference) and [Foundation onboarding guide](https://guide.canton.foundation), reviewed December 2, 2026: role-specific operations and entry requirements.
- **[V3]** [Official Canton Coin tokenomics](https://docs.canton.network/overview/reference/canton-coin-tokenomics), [Validator liveness](https://docs.canton.network/global-synchronizer/splice-fundamentals/validator-liveness) and [CIP-0096](https://github.com/canton-foundation/cips/blob/main/cip-0096/cip-0096.md), reviewed December 2, 2026: $0 cap effective April 30, 2026, activity coupons and round accounting.
- **[V4]** [Official Super Validator rewards](https://docs.canton.network/global-synchronizer/splice-fundamentals/sv-live-tokenomics), reviewed December 2, 2026: coupon creation and governed minting rights.
- **[V5]** [Official synchronizer traffic](https://docs.canton.network/global-synchronizer/deployment/synchronizer-traffic), reviewed December 2, 2026: shared budgets, quota exhaustion, message accounting and SV traffic allowances.
- **[V6]** [Official FAQ](https://docs.canton.network/global-synchronizer/faq), reviewed December 2, 2026: traffic estimation and the July 10, 2025 worked log example.
- **[V7]** [Canton Foundation homepage](https://canton.foundation/) retrieved 2026-12-02T09:08:00Z: 65 SV nodes and 756 total validators, attributed to The Tie. Retrieval dates are not asserted as an underlying node-census timestamp; the page does not provide one here.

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

## 17. Canton Power 25 — An Editorial Ecosystem Map

Canton Signals selects 25 influential ecosystem players across protocol, governance, market infrastructure, banking, payments, custody, security and development. This is an editorial research shortlist, not a quantitative league table, investment recommendation, Foundation endorsement or claim that every named product is live on the Global Synchronizer. Canton Network is #1 and Canton Foundation is #2 by editorial placement. Other positions organize the research narrative; they are not measured scores. Reviewed December 2, 2026.

The name “Intellieu” is interpreted as **IntellectEU**, represented by its CatalyX Registry profile. Canton Network is a network rather than a company and has no standalone Registry entry; its Registry link explicitly points to creator Digital Asset. Galaxy spokes indicate shortlist membership only, not commercial partnerships between players.

:::power25

### Full Canton Power 25 Roster

### 01. Canton Network — Protocol

Privacy-preserving interoperability connects independently operated financial applications. The Global Synchronizer coordinates entitled participants without broadcasting every application’s plaintext state. Evidence reviewed 2026-12-02; a dated directory observation is not a claim of fresh production status.

[Company / organization website](https://www.canton.network/) · [Creator: Digital Asset](https://canton.w3ai.io/registry/digital-asset) · [Canton relationship evidence](https://docs.canton.network/overview/learn/global-synchronizer-architecture)

### 02. Canton Foundation — Governance

Supports Global Synchronizer development and facilitates its governance. Foundation membership, Super Validator operation and operational voting are distinct roles. Evidence reviewed 2026-12-02; a dated directory observation is not a claim of fresh production status.

[Company / organization website](https://canton.foundation/) · [Project Registry](https://canton.w3ai.io/registry/canton-foundation) · [Canton relationship evidence](https://canton.foundation/about-the-foundation/)

### 03. Digital Asset — Protocol

Creator of Canton and Daml, providing institutional application development, tokenization tools and enterprise support. Company funding is not capital deposited into the network. Evidence reviewed 2026-12-02; a dated directory observation is not a claim of fresh production status.

[Company / organization website](https://www.digitalasset.com/) · [Project Registry](https://canton.w3ai.io/registry/digital-asset) · [Canton relationship evidence](https://www.canton.network/ecosystem)

### 04. DTCC — Market infrastructure

Post-trade infrastructure provider working with Digital Asset on DTC-custodied Treasury tokenization. The partnership does not imply that DTCC’s entire custody inventory is already tokenized on Canton. Evidence reviewed 2026-12-02; a dated directory observation is not a claim of fresh production status.

[Company / organization website](https://www.dtcc.com/) · [Project Registry](https://canton.w3ai.io/registry/dtcc) · [Canton relationship evidence](https://www.canton.network/dtcc-tokenization-service-on-canton)

### 05. Broadridge — Market infrastructure

Operates Distributed Ledger Repo using Canton technology and offers institutional tokenization services. Repo turnover describes application activity, not unique assets locked. Evidence reviewed 2026-12-02; a dated directory observation is not a claim of fresh production status.

[Company / organization website](https://www.broadridge.com/) · [Project Registry](https://canton.w3ai.io/registry/broadridge) · [Canton relationship evidence](https://www.canton.network/ecosystem)

### 06. Euroclear — Market infrastructure

Securities settlement and collateral infrastructure provider. The Canton directory documents participation in tokenized gold, Eurobond and gilt collateral initiatives, rather than migration of its entire business. Evidence reviewed 2026-12-02; a dated directory observation is not a claim of fresh production status.

[Company / organization website](https://www.euroclear.com/) · [Project Registry](https://canton.w3ai.io/registry/euroclear) · [Canton relationship evidence](https://www.canton.network/ecosystem)

### 07. Tradeweb — Trading & liquidity

Electronic markets operator with a Canton financing application supporting collateral-network initiatives and connections to asset providers. Evidence reviewed 2026-11-10; a dated directory observation is not a claim of fresh production status.

[Company / organization website](https://www.tradeweb.com/) · [Project Registry](https://canton.w3ai.io/registry/tradeweb) · [Canton relationship evidence](https://www.canton.network/ecosystem)

### 08. Goldman Sachs — Banking

Provides the Goldman Sachs Digital Asset Platform using Canton technology. Platform participation is not evidence that all bank operations use the Global Synchronizer. Evidence reviewed 2026-12-02; a dated directory observation is not a claim of fresh production status.

[Company / organization website](https://www.goldmansachs.com/) · [Project Registry](https://canton.w3ai.io/registry/goldman-sachs) · [Canton relationship evidence](https://www.canton.network/ecosystem)

### 09. HSBC — Banking

Provides HSBC Orion and participates in Canton-based applications and pilots, including connections to HKEX Synapse. Individual platforms and deployments have their own access arrangements. Evidence reviewed 2026-12-02; a dated directory observation is not a claim of fresh production status.

[Company / organization website](https://www.hsbc.com/) · [Project Registry](https://canton.w3ai.io/registry/hsbc) · [Canton relationship evidence](https://www.canton.network/ecosystem)

### 10. BNP Paribas — Banking

Operates the Neobonds tokenization platform and is identified in the Canton directory as a strategic launch partner. This establishes a named relationship, not a network-wide asset balance. Evidence reviewed 2026-12-02; a dated directory observation is not a claim of fresh production status.

[Company / organization website](https://group.bnpparibas/) · [Project Registry](https://canton.w3ai.io/registry/bnp-paribas) · [Canton relationship evidence](https://www.canton.network/ecosystem)

### 11. HKEX — Market infrastructure

HKEX Synapse uses Canton technology to standardize and accelerate Northbound Stock Connect post-trade workflows. This is a specific settlement application, not an assertion that all exchange trading is on-chain. Evidence reviewed 2026-12-02; a dated directory observation is not a claim of fresh production status.

[Company / organization website](https://www.hkex.com.hk/) · [Project Registry](https://canton.w3ai.io/registry/hkex) · [Canton relationship evidence](https://www.canton.network/ecosystem)

### 12. London Stock Exchange — Market infrastructure

The Canton directory identifies the organization with Digital Settlement House (DiSH Cash), connecting settlement across independent payment networks. Scope is the named initiative, not all LSEG services. Evidence reviewed 2026-11-10; a dated directory observation is not a claim of fresh production status.

[Company / organization website](https://www.londonstockexchange.com/) · [Project Registry](https://canton.w3ai.io/registry/london-stock-exchange) · [Canton relationship evidence](https://www.canton.network/ecosystem)

### 13. Circle — Payments & assets

Stablecoin and digital-asset infrastructure provider associated in the Canton directory with USDCx and USYC. Each product has its own issuer, eligibility and redemption conditions. Evidence reviewed 2026-12-02; a dated directory observation is not a claim of fresh production status.

[Company / organization website](https://www.circle.com/) · [Project Registry](https://canton.w3ai.io/registry/circle) · [Canton relationship evidence](https://www.canton.network/ecosystem)

### 14. SG-FORGE — Payments & assets

Société Générale’s digital-asset subsidiary is pursuing Canton stablecoin and tokenized-collateral initiatives. Product regulation and availability must be checked for the specific asset and jurisdiction. Evidence reviewed 2026-11-10; a dated directory observation is not a claim of fresh production status.

[Company / organization website](https://www.sgforge.com/) · [Project Registry](https://canton.w3ai.io/registry/sg-forge) · [Canton relationship evidence](https://www.canton.network/ecosystem)

### 15. Cumberland — Trading & liquidity

Institutional crypto trading firm identified by Canton as a strategic partner, Super Validator and Foundation member, with participation in network applications. Evidence reviewed 2026-12-02; a dated directory observation is not a claim of fresh production status.

[Company / organization website](https://www.cumberland.io/) · [Project Registry](https://canton.w3ai.io/registry/cumberland-sv) · [Canton relationship evidence](https://www.canton.network/ecosystem)

### 16. Chainlink — Interoperability

Provides data and interoperability infrastructure for onchain finance and is listed in the Canton ecosystem. A directory listing does not establish that every Chainlink service is live on Canton. Evidence reviewed 2026-12-02; a dated directory observation is not a claim of fresh production status.

[Company / organization website](https://chain.link/) · [Project Registry](https://canton.w3ai.io/registry/chainlink) · [Canton relationship evidence](https://www.canton.network/ecosystem)

### 17. Fireblocks — Custody

Provides institutional custody and tokenization infrastructure for Canton participants to issue, manage and move digital assets. Custody and permissions remain deployment-specific. Evidence reviewed 2026-12-02; a dated directory observation is not a claim of fresh production status.

[Company / organization website](https://www.fireblocks.com/) · [Project Registry](https://canton.w3ai.io/registry/fireblocks) · [Canton relationship evidence](https://www.canton.network/ecosystem)

### 18. BitGo — Custody

Digital-asset custody, wallet and settlement infrastructure provider listed in the Canton ecosystem. Product availability and regulatory coverage depend on entity and jurisdiction. Evidence reviewed 2026-12-02; a dated directory observation is not a claim of fresh production status.

[Company / organization website](https://www.bitgo.com/) · [Project Registry](https://canton.w3ai.io/registry/bitgo) · [Canton relationship evidence](https://www.canton.network/ecosystem)

### 19. Taurus — Custody

Provides infrastructure to custody, issue and manage digital assets and is identified as a Canton Foundation member. Membership is not a security certification for every product. Evidence reviewed 2026-11-10; a dated directory observation is not a claim of fresh production status.

[Company / organization website](https://www.taurushq.com/) · [Project Registry](https://canton.w3ai.io/registry/taurus) · [Canton relationship evidence](https://www.canton.network/ecosystem)

### 20. IntellectEU / CatalyX — Developer infrastructure

CatalyX, IntellectEU’s digital-assets unit, supplies Canton node infrastructure, Super Validator operations, wallet connectivity, Daml development and ongoing operations. Evidence reviewed 2026-12-02; a dated directory observation is not a claim of fresh production status.

[Company / organization website](https://www.intellecteu.com/) · [Project Registry](https://canton.w3ai.io/registry/catalyx-by-intellecteu) · [Canton relationship evidence](https://www.catalyx.solutions/canton-network)

### 21. Hypernative — Security

Provides real-time onchain risk monitoring and automated threat response. Its October 27, 2025 announcement confirms a Canton Super Validator role; additional monitoring capabilities were described as future development. Evidence reviewed 2026-12-02; a dated directory observation is not a claim of fresh production status.

[Company / organization website](https://www.hypernative.io/) · [Project Registry](https://canton.w3ai.io/registry/hypernative) · [Canton relationship evidence](https://www.hypernative.io/insights/blog/hypernative-joins-the-canton-network-as-super-validator)

### 22. Archax — Payments & assets

Digital-asset exchange, broker and custodian listed in Canton’s ecosystem, offering issuance, trading and safeguarding infrastructure for tokenized assets and securities. Evidence reviewed 2026-12-02; a dated directory observation is not a claim of fresh production status.

[Company / organization website](https://archax.com/) · [Project Registry](https://canton.w3ai.io/registry/archax) · [Canton relationship evidence](https://www.canton.network/ecosystem)

### 23. Obligate — Payments & assets

Provides digital-securities issuance and settlement infrastructure, including legally structured onchain debt and issuer-investor distribution workflows. Evidence reviewed 2026-11-10; a dated directory observation is not a claim of fresh production status.

[Company / organization website](https://www.obligate.com/) · [Project Registry](https://canton.w3ai.io/registry/obligate) · [Canton relationship evidence](https://www.canton.network/ecosystem)

### 24. Kiln — Developer infrastructure

Provides wallet and node services to Canton users. Infrastructure services should not be read as a guaranteed validator yield or equal Super Validator reward allocation. Evidence reviewed 2026-12-02; a dated directory observation is not a claim of fresh production status.

[Company / organization website](https://www.kiln.fi/) · [Project Registry](https://canton.w3ai.io/registry/kiln) · [Canton relationship evidence](https://www.canton.network/ecosystem)

### 25. Figment — Developer infrastructure

Institutional blockchain infrastructure and staking-services provider listed in the Canton ecosystem. Participation does not establish a passive staking yield for Canton Coin. Evidence reviewed 2026-12-02; a dated directory observation is not a claim of fresh production status.

[Company / organization website](https://figment.io/) · [Project Registry](https://canton.w3ai.io/registry/figment) · [Canton relationship evidence](https://www.canton.network/ecosystem)

## 18. Adoption Evidence — From Directory Listing to Volume Claims

The [Adoption chart](https://canton.w3ai.io/adoption) classifies each Registry project at the highest stage supported by a sentence in directory material or Canton news. The white paper reproduces the unfiltered chart against the same **764-project Registry snapshot**, generated November 10, 2026 and reviewed for these graphics December 2, 2026. This is a dated view of published claims, not a new census of current production deployments.

![Figure 8 — Adoption evidence ladder: 677 listed, 44 announced, 12 pilot claims, 28 production claims, one measurable-volume claim and two recurring-volume claims.](/canton/figures/canton-adoption-ladder.svg)

**677 projects remain at Listed**, meaning no higher-stage triggering sentence was recorded under these rules. The other **87 projects** comprise 44 announced, 12 pilot claimed, 28 production claimed, one measurable-volume claimed and two recurring-volume claimed. These mutually exclusive highest-stage counts total 764. The 31 profiles classified at production or a volume stage are **not 31 independently verified production applications**. Absence of a triggering sentence can reflect sparse or outdated coverage rather than absence of activity.

![Figure 9 — Adoption sector heatmap for the ten largest Registry categories; stage counts use the same rules as the Adoption page.](/canton/figures/canton-adoption-sectors.svg)

The sector heatmap breaks those claims down across the ten largest category groups. A project can appear in several categories, so sector rows must not be added to estimate unique organizations. Node Operations, Infrastructure and DeFi are different research labels, not necessarily independent businesses. The full [interactive Adoption page](https://canton.w3ai.io/adoption) supports category, stage, utility, directory and news filters and links the classification back to the strongest source sentence.

The useful insight is the **distance between discoverability and evidenced use**: a listing is a research starting point, an announcement supplies intent, a pilot establishes a claimed test, and production or volume wording needs confirmation of environment, dates, units and counterparties. The chart does not measure assets, revenue, transaction throughput or market share. For a particular company, inspect its Registry source quotation and seek more recent primary evidence before relying on the classified stage.

**Source and date:** [Registry snapshot](https://canton.w3ai.io/canton/data/registry.json), generated November 10, 2026; chart reproduction reviewed December 2, 2026. Exact aggregated counts are preserved in the [directory-chart observation record](https://canton.w3ai.io/canton/data/whitepaper-directory-observation.json). The current dashboard can change when its source snapshot changes; these paper figures remain dated.

## 19. Social Footprint — Where the Ecosystem Publishes

The [Canton Social Pulse page](https://canton.w3ai.io/social) measures the channels linked from Registry profiles and cross-reads them with available Signal Feed activity. The chart below reproduces its **Social footprint by sector** calculation for the 14 largest categories with at least three profiles, using the same November 10, 2026 Registry snapshot. Each cell is the percentage of profiles in that category with at least one link of the specified platform type, rounded to the nearest whole percent. Multiple links to the same platform count once per profile.

![Figure 10 — Social footprint by sector from Canton Social Pulse: X, LinkedIn, GitHub and Docs link coverage across 14 categories.](/canton/figures/canton-social-footprint.svg)

Across all 764 profiles, **516 link at least one of six social platforms**: X, LinkedIn, Discord, Telegram, YouTube or Medium. That is approximately **68% of profiles**, not 68% of unique legal entities or active social accounts. There are **468 profiles with X links, 244 with LinkedIn links, 320 with GitHub links and 207 with documentation links**. Platform counts overlap and must not be added to estimate unique projects or an audience. GitHub and Docs are developer/publishing channels shown alongside social platforms, not social-audience measurements.

The sector comparison reveals where a researcher can find an organization’s public narrative, professional presence, code and technical explanation. A high X percentage establishes directory-linked account presence, not frequent posting or influence; a GitHub link establishes a public code destination, not Canton-specific engineering activity or a security audit. A Docs link does not certify documentation completeness. Missing links can reflect collection gaps and should not be interpreted as a company having no public presence.

Social Pulse also exposes channel combinations, overlap, social posture and a source-stacked 12-week Signal Feed pulse. The paper deliberately separates the **static footprint** from the **changing feed**: feed collections can be partial, stories can mention several projects, and a GitHub event is not a social post. No follower totals, engagement, sentiment, unique audience or verified commercial-adoption measures are inferred from this chart.

**Source and date:** [Social Pulse](https://canton.w3ai.io/social) channel-presence and sector rules over the [Registry snapshot](https://canton.w3ai.io/canton/data/registry.json), generated November 10, 2026; figure reviewed December 2, 2026. Category denominators, platform counts and rounded percentages are preserved in the [directory-chart observation record](https://canton.w3ai.io/canton/data/whitepaper-directory-observation.json). Use the live page for filters and current feed context, and retain these dates when quoting the paper.

## 20. Inside a Transaction — From Encrypted Submission to Local Commit

The network's transaction path separates **business validation** from **shared coordination**. A submitting participant prepares transaction views and encrypts them for the entitled participants. Sequencers establish a consistent message order and deliver the addressed messages. Receiving participants decrypt their views, check the relevant contract changes and return confirmation or rejection. Mediators collect the required responses and determine the result; that result returns through sequencing and is applied by the involved participants to their local ledgers ([official architecture](https://docs.canton.network/overview/learn/global-synchronizer-architecture), reviewed December 2, 2026).

![Figure 14 — Six transaction stages: submit, order, validate, decide, return the result and apply locally; arrows indicate sequence, not latency.](/canton/figures/canton-transaction-lifecycle.svg)

**A successfully submitted command is not the same as an approved ledger change.** A workflow can fail authorization, encounter an inactive input contract or run into an operational deadline. Applications should distinguish submission acceptance, the transaction's final outcome and the business-side response. A user interface that reports “settled” before reading the approved result risks confusing those stages.

The diagram does not show a public global database of every business position. Each participant stores the entitled local view. Coordination supports the included transaction's common outcome without giving shared ordering infrastructure every application's plaintext. Addressing and operational metadata still exist; encryption is not a claim of total metadata invisibility.

For an engineering review, request evidence of completion handling, rejection handling, contract-state contention and reconciliation between the application and its participant. Measure latency under a specified payload, recipient count and load before publishing a performance claim. A six-step diagram is not six blocks, six seconds or an audited throughput result. The [Explorer](https://canton.w3ai.io/explorer) offers public observations, not a complete trace of every private workflow.

## 21. Daml Under the Hood — Contract Lifecycles and Authorization

A Daml template describes data and permitted behavior. Its contracts are immutable instances, not mutable balances in a generic account. A consuming choice archives the input contract; a nonconsuming choice leaves it active. The choice may create other contracts if its code says so. A transfer that creates a replacement is a useful example, but it is not the behavior of every Daml action ([Daml language reference](https://docs.canton.network/appdev/reference/daml-language-reference)).

![Figure 15 — Branching Daml contract lifecycle: consuming choices archive the input; nonconsuming choices retain it; replacement creation depends on application code.](/canton/figures/canton-daml-lifecycle.svg)

This distinction changes how developers design a financial workflow. A trade proposal, acceptance, settlement instruction and issued asset can be separate contract types with separate signatories and choices. The code should make those stages explicit rather than assuming that a visible record can be modified by whoever reads it. **Observers provide visibility; controllers define the authorization required for a choice.** Signatories authorize contract creation, and nested authorization follows the ledger model rather than requiring a new signature from every signatory for every nested operation.

Two submissions that attempt to consume the same active contract are not two independently valid spends. Ledger consistency disallows use of an already consumed contract. Applications must nevertheless handle a rejected competing submission and show the user the resulting state. The protocol check does not eliminate the need for concurrency-aware application design ([ledger integrity](https://docs.canton.network/overview/reference/ledger-model/integrity)).

The practical review is to trace each asset's lifecycle: who can create it, who may observe it, who controls each choice, which inputs are consumed and what outputs may be created. Then test missing authorization, stale inputs and unexpected choice arguments. This is a technical diligence framework, not a claim that any particular application has passed those tests. The [Developers directory](https://canton.w3ai.io/developers) helps locate public engineering context but cannot reveal private contract implementations.

## 22. Two Responsibilities — Ordered Messages and Valid Ledger Changes

Consistent ordering and correct business state answer different questions. Sequencing establishes the order of messages across the shared synchronizer. Participants validate the entitled transaction content; mediators coordinate the confirmations needed for its result. Reaching agreement on message order does not authorize an invalid transfer or fix defective application logic ([architecture](https://docs.canton.network/overview/learn/global-synchronizer-architecture)).

The official ledger-integrity reference names three conditions. **Consistency** prevents acting on inactive contracts. **Conformance** requires actions to match contract logic. **Authorization** requires the appropriate parties' authority. These are conjunctive conditions, not alternative routes to validity. An ordered message that tries to spend a consumed asset still fails consistency; a proposed DvP that omits a leg required by its code fails conformance; acting for another party without its required authority fails authorization ([ledger integrity](https://docs.canton.network/overview/reference/ledger-model/integrity), reviewed December 2, 2026).

![Figure 16 — Three ledger-integrity gates: consistency, conformance and authorization; no gate substitutes for another.](/canton/figures/canton-integrity-gates.svg)

The distributed synchronizer has Byzantine-fault-tolerant design, but resilience claims must specify the actual component and consensus configuration. It would be misleading to turn the Foundation's homepage node count into an audited failure threshold or independent-operator count. A failure test needs deployment-specific assumptions about operator control, connectivity and the confirmation rules.

The engineering takeaway is **defense in layers**. Review shared-infrastructure resilience, participant operation and contract correctness separately. Even a protocol-valid ledger change can encode economically undesirable terms if the authorized parties approved those terms. It also does not independently prove that an external price was accurate or that a token confers enforceable legal title. Network integrity and business correctness are related, but they are not interchangeable guarantees.

## 23. Traffic, Fan-Out and Capacity — Why TPS Alone Is Not Enough

A Canton transaction generates message work, not just a single trade counter increment. Encrypted views, confirmation requests, responses and other protocol messages consume resources. View size and recipient fan-out affect the work a participant must send, receive and validate. Two transactions with the same business label can therefore have different operational costs ([synchronizer traffic](https://docs.canton.network/global-synchronizer/deployment/synchronizer-traffic); [FAQ](https://docs.canton.network/global-synchronizer/faq)).

![Figure 17 — Participant traffic-budget path: base allowance, extra purchased traffic and write denial when both are exhausted; not a current fee quote.](/canton/figures/canton-traffic-budget.svg)

The documented traffic balance is per participant, not a separate allowance for every hosted user. The base allowance is consumed before purchased extra traffic. When neither is available, attempted writes are denied until recovery or a top-up. Validator-app safeguards may pause earlier to retain top-up capacity. Exempt SV participants and mediators having unlimited traffic allowance does not mean they have unlimited computing power, storage or bandwidth. These are quota rules, not throughput benchmarks.

An operational dashboard should separate at least four dimensions: **traffic consumption**, **completion latency**, **accepted versus rejected work**, and **resource headroom**. Report the workload definition, sample window, recipient count, message bytes and environment alongside any result. The July 10, 2025 FAQ example's 6,744 bytes remains one documented request/response example, not a universal average.

Capacity planning should include busy periods, retry policy, traffic replenishment and competing workloads on a shared participant. A successful small local demonstration does not establish production capacity. Nor can settlement dollars be divided by assumed trade size to reconstruct a reliable public TPS figure. This report supplies a measurement framework; it does not invent a current network TPS or fee per MB. Timestamped [Validators](https://canton.w3ai.io/validators) and [Explorer](https://canton.w3ai.io/explorer) observations are useful context, not substitutes for an instrumented workload test.

## 24. Integration Boundaries — APIs, Oracles and External Settlement

Canton applications are part of larger financial systems. An institution may connect an application to custody records, pricing feeds, identity controls, payment rails and reporting systems. The important technical question is which actions are included in the authorized Canton transaction and which remain external. An adapter can connect two systems without making their failure modes identical.

![Figure 18 — External systems, application adapters and the included Canton transaction have different control and finality boundaries.](/canton/figures/canton-integration-boundary.svg)

The documented cross-synchronizer DvP example first reassigns eligible contracts to a common synchronizer before executing the paired settlement. Preparation and the atomic trade are distinct stages. The common synchronizer must be available to the required participants and contracts; it is not an invisible universal bridge between every ledger ([cross-synchronizer DvP](https://docs.canton.network/overview/reference/cross-sync-dvp-example)).

For an external payment, confirm what its on-ledger representation means: a reservation, an instruction, a claim or a completed bank transfer. The protocol cannot, by itself, guarantee that an unrelated payment system has performed an action outside the transaction. Likewise, an oracle input needs provenance, freshness and validation; authorized contract execution does not automatically make its supplied market price correct.

A robust integration review asks for explicit state mapping, authenticated API access, safe retry handling, reconciliation and a documented path for exceptions. Repeating a command after a lost response should not silently create a second business obligation. These are recommended application controls, not automatic properties bestowed on every integration by Canton.

The [Project Registry](https://canton.w3ai.io/registry) can identify custody, data and interoperability providers. Its categories are discovery labels rather than proof of a live integration, regulatory approval or shared service level. Confirm the actual product, network environment, supported instrument and dated deployment evidence with the provider before treating a directory connection as a working settlement route.

## 25. Canton For Dummies

**Republished and updated by Canton Signals, December 2, 2026.** This plain-language section adapts our November 17 explainer, corrects the Foundation name and documentation links, and qualifies its privacy and settlement analogies. Original source: [Canton For Dummies — Canton Signals](https://canton.w3ai.io/research/canton-for-dummies). The article and this section are educational research, not official Foundation guidance.

### What Is Canton?

Imagine a playground where children trade stickers, but each child keeps a separate sticker book. Canton supplies rules and coordination so an agreed trade can update the relevant books consistently. In the real network, the “stickers” can represent application-defined financial assets or obligations. Whether that representation carries legal ownership or redemption rights depends on the actual product and its terms.

### Secret Notes, Not Magic Invisibility

The application decides who is entitled to see each part of a transaction. Think of sealed notes sent to the people involved, rather than every child reading every sticker book. Your hosting participant processes the records you are entitled to see. The synchronizer routes encrypted messages and sees the addressing information needed for delivery, not every business detail. Privacy is not a promise that nobody else can ever see your data: signatories, observers, disclosures and hosting arrangements matter ([privacy model](https://docs.canton.network/overview/learn/privacy-model)).

### Helpers and Playground Monitors

Your **validator** is the helper that hosts your ledger party and checks the transaction views relevant to you. **Super Validators** run shared sequencing and mediation infrastructure. The playground analogy calls them monitors, but they do not simply read everyone's books and approve every business deal. Participants check the entitled contract logic; sequencers order messages; mediators coordinate required confirmations ([architecture](https://docs.canton.network/overview/learn/global-synchronizer-architecture)).

![Figure 19 — Canton without jargon: applications define the deal, validators check entitled records and the Global Synchronizer coordinates messages and results.](/canton/figures/canton-for-dummies.svg)

### All or Nothing — Within the Agreed Transaction

If a correctly designed, authorized trade says “my dinosaur sticker for your rocket sticker,” its included transfer legs commit together rather than completing only one leg. That does not guarantee that every external bank payment or preparatory operation is included. Canton reduces a specific partial-settlement risk; it does not remove every commercial, custody or application risk ([DvP example](https://docs.canton.network/overview/reference/cross-sync-dvp-example)).

### Canton Coin and the People Making Rules

Canton Coin pays for Global Synchronizer traffic. Buying traffic burns CC, while eligible activity and governed reward rights can support minting under the rules. This is not a guaranteed reward for simply keeping a validator online, nor a fixed investment return ([tokenomics](https://docs.canton.network/overview/reference/canton-coin-tokenomics)).

The organization is now the **Canton Foundation**, at [canton.foundation](https://canton.foundation/). It facilitates development and governance; Super Validators perform documented DSO operational voting. Foundation membership, validator operation and SV governance are different roles. A familiar organization appearing in the ecosystem is not proof that all its business has moved onto Canton.

### The One-Sentence Version

**Canton connects independently operated applications using private entitled views, explicit authorization and coordinated, all-or-nothing included transactions.** Start with [docs.canton.network](https://docs.canton.network) for technical facts, [guide.canton.foundation](https://guide.canton.foundation) for onboarding, and the [original Canton Signals explainer](https://canton.w3ai.io/research/canton-for-dummies) for the beginner's narrative. Simplified language is a starting point, not a replacement for checking an actual application.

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
- [Canton For Dummies — Original Canton Signals explainer, updated December 2, 2026](https://canton.w3ai.io/research/canton-for-dummies)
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

### Revenue and Validator Primary References

- [Adoption — Interactive evidence ladder, sector heatmap and supporting company quotations](https://canton.w3ai.io/adoption)
- [Social Pulse — Social footprint by sector, channel presence and source-stacked feed activity](https://canton.w3ai.io/social)
- [Canton Signals — Dated Adoption and Social Footprint chart observations](https://canton.w3ai.io/canton/data/whitepaper-directory-observation.json)

- [DefiLlama — Tracked Canton application revenue](https://defillama.com/revenue/chain/canton)
- [DefiLlama — Tracked Canton application fees](https://defillama.com/fees/chain/canton)
- [Canton Signals — Dated economics observation and daily revenue history](https://canton.w3ai.io/canton/data/canton-economics-review-2026-12-02.json)
- [Canton documentation — Validator liveness and reward cessation](https://docs.canton.network/global-synchronizer/splice-fundamentals/validator-liveness)
- [Canton documentation — Super Validator reward rights](https://docs.canton.network/global-synchronizer/splice-fundamentals/sv-live-tokenomics)
- [Canton documentation — Traffic accounting and allowances](https://docs.canton.network/global-synchronizer/deployment/synchronizer-traffic)
- [Canton documentation — FAQ and example traffic logs](https://docs.canton.network/global-synchronizer/faq)
- [Canton Foundation CIP-0096 — Removal of liveness rewards](https://github.com/canton-foundation/cips/blob/main/cip-0096/cip-0096.md)
