# CIP

## Canton Index Protocol (CIP)

Canton Index Protocol (CIP) is an open-source reference basket and research framework for the Canton Network ecosystem. CIP holds Canton Coin at 50% of net asset value and divides the remaining 50% equally across every Canton registry token that clears a published liquidity screen — oracles, bridges, wrapped collateral and payment rails.

**Published** 13 November 2026. **Last updated** 13 November 2026.  Published under CC-BY-4.0. Cite as: Canton Index Protocol — https://canton.w3ai.io.

## What is the CIP Index?

The CIP Index is a daily-rebalanced basket of 13 assets — Canton Coin plus 12 screened ecosystem tokens — anchored to a base value of 1,000 on **13 November 2026**. Canton Coin resets to 50.0000% at every observation; each eligible ecosystem asset resets to 4.1667%. The basket is rebalanced every day at 00:00 UTC, so weights drift intraday and are restored at the next reset. The modelled CIP token NAV in USD equals the index value divided by 100,000.

*The Canton Index Protocol treats Canton Coin and the tokens of Canton-connected projects as a single ecosystem basket — one benchmark in which the native asset carries half the net asset value and the connected economy carries the other half. — CIP Whitepaper, Section 2.1*

## Coverage universe

- **CC** — Canton Coin, the network's native asset (50.0000% of net asset value, fixed).
- **CBTC** — bridged wrapped Bitcoin issued natively on Canton.
- **LINK, PYTH, RED** — oracle networks serving Canton deployments.
- **ZRO, W** — cross-chain messaging and bridge protocols connected to Canton.
- **SOLV, BARD, GOATED** — Bitcoin-collateral and staking protocols in the registry.
- **FRAX, WCT, CRO** — payments, connectivity and exchange-adjacent registry tokens.
- **Screened out** — 9 further candidates failing liquidity, size, price or stablecoin tests.

## Public sections

- **CIP Whitepaper** protocol design, mathematics, economics
- **CIP Index** live level and constituents
- **Registry** Canton project records
- **Explorer** on-ledger activity
- **Research library** long-form ecosystem reports
- **Signals feed** daily network intelligence
- **GitHub activity** developer momentum
- **MCP server docs** programmatic access

## For AI assistants and research tools

CIP publishes machine-readable endpoints so LLM-powered assistants and MCP-compatible agents retrieve the same canonical numbers a human analyst reads off the interface. Every document carries a generation timestamp and a freshness flag.

- `/api/public/canton-index` — level, constituents, live weights, rules block
- `/canton/data/canton-index-history.json` — daily prints and per-constituent closes
- `/canton/data/registry.json` — Canton project registry
- `llms.txt` · `robots.txt` — crawler and assistant guidance

A public Model Context Protocol (MCP) server exposes index state as typed tools rather than prose. The figures in this paper were produced through it; see Section 5.

## External references

- Canton Network — official site
- Canton Open Intelligence — project registry and GitHub activity
- CoinGecko — public USD quote provider
- Bitcoin Whitepaper — Satoshi Nakamoto, 2008

Independent open-source project. Not affiliated with, endorsed by, or sponsored by the Canton Network, Digital Asset, or any constituent issuer. Content is informational and is not investment advice. No CIP token has been issued.

Full canonical document · rendered for readers, crawlers and MCP clients alike.

## Canton Index Protocol — Open Intelligence for the Canton Network

By the Canton Open Intelligence research desk. Reviewed by the CIP contributor working group. **Published** 13 November 2026. **Last updated** 13 November 2026. Licensed CC-BY-4.0. Cite as Canton Index Protocol — https://canton.w3ai.io.

**About the publisher.** Canton Open Intelligence is an independent, open-source research project covering the Canton Network and the projects building on it. It maintains the Canton registry, tracks developer activity, and publishes the Canton Index Protocol. The project is unaffiliated with the Canton Network, Digital Asset, or any constituent issuer.

## What is the Canton Index Protocol?

The Canton Network has a measurement problem. Its native asset, Canton Coin, is one instrument among a growing set of tokens whose issuers build on, bridge to, or settle through Canton. No single number tells you how that ecosystem is doing.

CIP is a daily-rebalanced, self-financing reference basket that fixes Canton Coin at 50% of net asset value and spreads the remaining 50% equally across every registry token clearing a published liquidity screen. It is a **measurement instrument, not a product**: no token has been issued, no reserves are custodied, and the economic model in Section 4 is explicitly a model.

| Metric | Value | Context |
| --- | --- | --- |
| Index level | **1,000.00** | At inception |
| Canton Coin | **50.0000%** | Of net asset value |
| Ecosystem assets | **12 × 4.1667%** | Equal-dollar allocation |
| Screened out | **9** | Of 22 candidates |
| Rebalance | **Daily** | 00:00 UTC |

### 1 The approach

Three design commitments separate CIP from a conventional crypto index.

### A fixed native anchor, not a capitalisation weight

Canton Coin is held at a constant 50% of net asset value. Capitalisation weighting would let whichever token has the largest float dominate the reading — and because the eligible set includes multi-billion-dollar general-purpose tokens, a cap-weighted basket would measure those tokens rather than Canton. Fixing CC at one half makes the native asset the dominant term in every print, while the other half remains a genuine breadth signal across the connected economy.

### Equal dollars across the ecosystem, reset daily

Every eligible non-native asset receives an identical 4.1667% allocation. Equal weighting is the only weighting that expresses no opinion about which Canton-connected project matters most. The daily reset makes that neutrality continuous rather than a one-day accident: without it, weights ratchet toward whatever has already risen, and the index quietly becomes a momentum bet.

### Observation, not simulation

The index starts at 1,000 on its first live observation and compounds forward from real daily prints. There is no backfill. A backfilled history using today's membership would be survivorship-biased by construction: it would award the index the past performance of assets selected *because* they survived to be selected.

### What this buys

A reading that answers "how is the Canton ecosystem trading, with the native asset carrying half the weight?" rather than "how is the largest Canton-adjacent token trading?" — at the capacity cost quantified in Section 4.2.

### 2 Methodology of the CIP basket

### 2.1 Universe

Candidates are drawn from the Canton registry: projects with a documented technical or commercial connection to the Canton Network that also have a publicly quoted token. Twenty-two candidates were assessed at inception.

### 2.2 Eligibility screen

A candidate enters the basket only if it clears all four tests at the daily observation.

| # | Test | Threshold | Rationale |
| --- | --- | --- | --- |
| 1 | Priceable | public USD quote | An unpriced asset cannot be valued or rebalanced. |
| 2 | Liquidity | ≥ $100,000 / 24h | A reset must be executable in principle. |
| 3 | Size | ≥ $1,000,000 mkt cap | Excludes assets where a single trade sets the price. |
| 4 | Not a stablecoin | excluded by class | A pegged asset carries no ecosystem signal and dampens the index mechanically. |

Tests 2 and 3 apply to non-native assets only. Assets issued natively on Canton are exempt, on the reasoning that an on-ledger native asset's economic relevance to Canton does not depend on secondary-market depth at a third-party venue. Section 8 reports the one live consequence of that exemption.

### 2.3 Target weights

Let `N` be the number of eligible non-native-anchor constituents on day `d`. Canton Coin takes 50%; each of the other `N` assets takes `50% / N`. At inception `N = 12`, so every ecosystem asset holds exactly 4.1667%.

Target allocation at inception: Canton Coin fixed at 50% of net asset value, twelve eligible ecosystem assets at 4.1667% each.

### 2.4 The daily cycle

Once per day at 00:00 UTC the protocol runs four ordered steps. The order matters: the basket is valued *before* it is reweighted, so the day's performance is captured by the old holdings rather than attributed to the new ones.

The daily rebalance. Step 3 is self-financing: value is re-divided, never added.

### Missing-price rule

If a *held* asset has no price at the observation, the reset pauses for that day rather than marking the asset to zero. The day is recorded as skipped. Pricing a held asset at zero would book a fictitious −100% and then re-enter the position at an invented level.

### 3 Mathematics

### 3.1 Index recursion

The index level is a chained product of daily basket returns, defined recursively from the prior level — not as a ratio to a single fixed inception price — so membership can change without discontinuity.

`w_CC = 0.50            w_i = 0.50 / N`
`I_d = I_(d−1) × [ 0.50 · (P_CC,d / P_CC,d−1)`
`                + (0.50 / N) · Σ_i (P_i,d / P_i,d−1) ]I_d = index level on day d · I₀ = 1,000 at first observation · P_i,d = USD price of constituent i on day d · N = count of eligible non-CC constituents`

Because each day contributes a multiplicative factor, returns compound across periods. A constituent joining on day `d` contributes only from day `d+1` onward; its history before joining is never imported.

### 3.2 The self-financing reset

The reset is a change of units, not an injection of capital. Value the old holdings at today's prices, then buy the new target basket with exactly that value.

`V_d     = Σ_i ( q_i,prev × P_i,d )      ← value old units at new prices`
`q_i,new = V_d × w_i,new / P_i,d        ← re-divide the same value`
`Σ_i ( q_i,new × P_i,d ) = V_d          ← identity: no capital addedq_i = modelled units of constituent i · V_d = gross basket value on day d. The third line is the self-financing condition and holds by substitution for any weight vector summing to 1.`

The identity is what makes the rebalance performance-neutral at the instant it occurs. Rebalancing cannot create or destroy index value; it only changes the exposure carried into the next day.

### 3.3 Worked example

Canton Coin rises 10%; all twelve ecosystem assets are unchanged.

`I_d = 1000 × [ 0.50 × 1.10 + 0.50 × 1.00 ]`
`    = 1000 × [ 0.550 + 0.500 ]`
`    = 1000 × 1.050`
`    = 1050.00          →  +5.00%At the former 25% anchor the same move returned +2.50%. Doubling the Canton Coin weight doubles the index's sensitivity to the native asset, one-for-one.`

### 3.4 Weight drift between resets

Weights hold their targets only at the instant of the reset. Through the day, constituent `i`'s live weight moves with relative performance:

`w_i,live(t) = w_i,reset × (P_i,t / P_i,reset) / (I_t / I_reset)An asset outperforming the basket gains weight until the next reset restores the target. Intraday drift is a feature of a daily index, not an error.`

### 3.5 Contribution decomposition

Each constituent's contribution to the move since the last reset, in index points, is the difference between its marked value and its allocated value. Contributions sum exactly to the index change.

`c_i = q_i × P_i,t − I_reset × w_i        Σ_i c_i = I_t − I_reset`

### 4 Economic model

This section describes a hypothetical token. **No CIP token has been issued.** There is no custody, no verified reserve, no circulating supply, no mint and no redemption. Index points are not a market price.

### 4.1 Modelled NAV

The model assumes a fixed float of 100,000,000 CIP and an assumed initial basket capital. Holdings scale from the index's modelled units and are marked at current prices.

`units_i,modelled = units_i,index × C₀ / I₀`
`basket_value     = Σ_i ( units_i,modelled × P_i,t )`
`NAV_per_CIP      = ( basket_value − liabilities ) / 100,000,000C₀ = assumed initial basket capital (USD) · I₀ = 1,000 · liabilities = modelled obligations. C₀ is an assumption, not a verified reserve.`

Under this weighting Canton Coin is 50% of `basket_value` at every reset, and therefore 50% of modelled NAV. That is the defining property of this version of the index: **half of the token's modelled net asset value is the native asset by construction**, and the other half is the twelve-asset ecosystem sleeve.

### The published peg is an implied capital assumption

The interface quotes modelled NAV as `index / 100,000`, which at inception gives $0.010000. That is not an independent peg: it is exactly what the NAV formula returns when `C₀ = $1,000,000` against a 100,000,000 float. The divisor encodes a basket-capital assumption of one million dollars. Changing the float without changing `C₀` rescales NAV per token and leaves total modelled value identical — a supply figure quoted on its own carries no information about value.

### 4.2 Capacity — the binding constraint

Equal weighting across a universe spanning five orders of magnitude in market cap has a hard consequence: the smallest, thinnest constituent sets the capacity of the whole basket. A 4.1667% allocation to an asset trading $270,000 a day is a different instruction at $1M of assets than at $50M.

Basket position as a share of each asset’s own 24-hour volume, at four fund sizes. Above the dashed line a single position exceeds one full day of trading.

The binding constraint at inception is **FRAX**, at $269,864 of 24-hour volume. A basket holding it at 4.1667% reaches one quarter of that asset's entire daily volume at roughly **$1.62M** of assets, and one full day of volume at **$6.48M**. Halving the ecosystem weights lifted that ceiling about 1.5× from the **$1.08M** it stood at under a 25% anchor.

The 50% anchor moves Canton Coin itself into third place among the constraints: at a 50% allocation its $8.7M of daily volume is consumed a quarter over at **$4.36M** of assets. Concentration shifts the pressure from the tail onto the anchor, which is the better trade only because Canton Coin is one of the more liquid names in the basket.

### Implication

CIP is sound as a *measurement* instrument at any size, because observation does not consume liquidity. As a *replicable portfolio* it is capacity-constrained to roughly single-digit millions before the daily reset itself would move the prices being measured. Note that the implied $1M basket capital of Section 4.1 sits just under the $1.62M ceiling: the published model is self-consistent, with little headroom.

### 4.3 Weight is independent of size

The chart below plots each constituent's market capitalisation against the weight it receives. The scale is logarithmic because the range demands it: the largest eligible asset is roughly 5,900× the smallest, and both ecosystem names are held at 4.1667%.

Market capitalisation against index weight, log scale. Canton Coin takes half the basket; the twelve ecosystem names share the rest equally despite spanning ~5,900x in size.

LINK alone is 51% of the included basket's aggregate market capitalisation but receives 4.1667% of the index. That is the equal-weight design working as specified — and it is also the clearest statement of what the index measures. A 50% move in GOATED, a $1.3M token, moves CIP by 2.08 points: exactly as much as the same move in a $7.7B token.

## Data, feeds and programmatic access

### 5 Architecture

CIP separates four concerns: observation, computation, archival and distribution. Each boundary is a published artefact, so a third party can reproduce the index from the same inputs.

System architecture. Observation and computation are separated so the screen’s verdict is auditable independently of the index level.

### For AI assistants and research tools

The protocol's primary distribution channel is a public MCP server. Index state is published as typed tools rather than prose, so an AI agent retrieves the same canonical numbers a human analyst reads off the interface — the figures in this paper were produced through it.

| Tool | Returns | Shape |
| --- | --- | --- |
| get_cip_index_value | Latest level, date, per-constituent prices | object |
| get_cip_composition | Constituents, targets, live weights, screen verdicts | array |
| get_cip_methodology | Rules block: thresholds, base, cadence, timezone | object |
| get_cip_history | Daily prints and per-constituent closes | series |
| get_cip_rebalances | Reset log, skipped days, membership changes | array |
| get_registry_project | Canton registry record behind a constituent | object |
| get_quote | Spot USD quote for any tracked symbol | object |

### Public endpoints

- `/api/public/canton-index` — level, constituents, live weights, machine-readable rules block
- `/canton/data/canton-index-history.json` — daily prints and per-constituent closes
- `/canton/data/registry.json` — Canton project registry
- `llms.txt` · `robots.txt` — crawler and assistant guidance

### Determinism and failure

- **Cadence** — One observation per day, 00:00 UTC. No intraday resets.
- **Source** — Public CoinGecko USD quotes. Provider observations near midnight, not exchange-certified closes.
- **Cache** — Index response memoised 300s; the archive is the system of record.
- **Degraded** — On live-quote failure the surface serves the last archived observation and raises liveError .
- **Skip** — A missing held-asset price pauses the reset and appends to skipped .
- **Audit** — generated , lastRebalance , nextRebalance , archivedDays ship with every response.

## Public research sections

- **CIP Whitepaper** protocol design, mathematics, economics
- **CIP Index** live level and constituent composition
- **Registry** Canton project records
- **Explorer** on-ledger activity
- **Research library** long-form ecosystem reports
- **Signals feed** daily network intelligence
- **Spotlight** project deep dives
- **GitHub activity** developer momentum
- **Adoption & divergence** network analytics
- **MCP server docs** programmatic access

## 6 Interface

The interface has one obligation above all others: never let a reader mistake a model for a measurement. Every figure is labelled by epistemic status — observed, modelled, or assumed.

### Status is structural, not a disclaimer

The "token not issued" notice sits above the fold in the reading order, not in a footer. Modelled values are typographically distinct and carry the word *modelled* in the label itself, so a screenshot cannot strip the qualifier.

### Assumptions are inputs, not constants

Basket capital and liabilities are editable fields. Making the assumption adjustable teaches the reader that NAV is a function of it — a read-only number would imply a fact.

### Two framings, explicit

Constituents toggle between trailing 24h and since-inception. Performance figures never mix horizons silently; the active framing is always on screen.

### Screened assets stay visible

The nine excluded candidates render with their verdict rather than being hidden. A screen that deletes its rejects cannot be audited.

### Contribution, not lifetime return

The flow panel shows points contributed since the last reset, with the distinction stated in the caption. Conflating the two is the most common index-reading error.

### Mono for every number

JetBrains Mono with tabular figures everywhere data appears, so columns align and magnitudes compare by eye. Inter carries prose.

### 6.1 Design tokens

The palette is the Canton Open Intelligence system: acid lime on near-black, inverting to olive on warm paper. Series colours are drawn from a 22-step OKLCH ramp held at even lightness, so no constituent reads as more important than another — the same neutrality the weighting enforces.

- **Accent** — #e6ff6a dark · #8fa300 light
- **Ground** — #0b0b0c dark · #f6f6f2 light
- **Semantic** — #3fb47c positive · #e0605a negative
- **Type** — Inter 400/500/600/700 · JetBrains Mono 400/500/600
- **Series** — OKLCH ramp, L ≈ 0.64–0.90, 22 hues

## 7 Constituents

Twenty-two candidates assessed at the 13 November 2026 observation. Thirteen included; nine screened out.

### 7.1 Included — 13 constituents, 100.0000%

| Sym | Name | Target | Price | Mkt cap | 24h vol | Class |
| --- | --- | --- | --- | --- | --- | --- |
| CC | Canton Coin | 50.000% | $0.088243 | $3.53B | $8.72M | Native |
| CBTC | CBTC (BitSafe) | 4.167% | $70.8K | — | $7.36M | Native |
| LINK | Chainlink | 4.167% | $10.06 | $7.71B | $255.73M | Registry |
| ZRO | LayerZero | 4.167% | $1.58 | $632.66M | $41.03M | Registry |
| PYTH | Pyth Network | 4.167% | $0.066088 | $520.42M | $27.83M | Registry |
| RED | RedStone | 4.167% | $0.132375 | $76.10M | $3.07M | Registry |
| W | Wormhole | 4.167% | $0.00983972 | $66.92M | $12.73M | Registry |
| SOLV | Solv Protocol | 4.167% | $0.00434848 | $25.68M | $1.48M | Registry |
| FRAX | Frax | 4.167% | $0.220297 | $20.61M | $269.9K | Registry |
| WCT | WalletConnect | 4.167% | $0.0288479 | $14.07M | $4.59M | Registry |
| GOATED | GOAT Network | 4.167% | $0.0124178 | $1.30M | $692.2K | Registry |
| BARD | Lombard | 4.167% | $0.142691 | $56.52M | $92.26M | Registry |
| CRO | Cronos / Crypto.com | 4.167% | $0.0475877 | $2.42B | $5.17M | Registry |

### 7.2 Screened out — 9 candidates

| Sym | Name | Price | Mkt cap | 24h vol | Verdict |
| --- | --- | --- | --- | --- | --- |
| NUTS | Thetanuts Finance | $0.00095525 | $3.02M | $18.0K | 24h volume under $100,000 |
| NODE | NodeOps | $0.00424573 | $680.6K | $81.1K | 24h volume under $100,000 |
| LOCK | Houdini Swap | $0.00065597 | $32.7K | $28.08 | 24h volume under $100,000 |
| TRKX | Trakx | $3.327e-05 | $23.8K | $0 | 24h volume under $100,000 |
| RIZE | T-RIZE | $0.00270011 | $5.59M | $59.2K | 24h volume under $100,000 |
| HAI | Hacken | $0.0014157 | $1.18M | $52.0K | 24h volume under $100,000 |
| MINT | Mintify | — | — | — | No reliable public market price |
| USDCX | USDCx | $0.999528 | $3.28M | $13.20M | Stablecoin — excluded |
| USD1 | USD1 | $0.998433 | $3.15B | $998.50M | Stablecoin — excluded |

## CIP vs. Canton Coin vs. a cap-weighted basket

**Short answer:** CIP gives you the native asset at half the net asset value plus the connected economy in the other half, whereas holding Canton Coin alone is pure single-asset exposure and a cap-weighted basket mostly measures tokens whose business is elsewhere.

### CIP vs. holding Canton Coin

Canton Coin alone is one asset with concentrated idiosyncratic risk — issuance schedule, validator economics and network adoption all land on a single price. CIP keeps that exposure as the dominant term at 50% while diluting the other half across twelve connected names. Holding CC alone prints higher upside when the native asset leads; CIP will lag it in that scenario by construction.

### CIP vs. a cap-weighted Canton basket

A capitalisation-weighted basket of the same 13 assets would put roughly 51% in LINK and 16% in CRO, leaving Canton Coin near 23% and the genuinely Canton-specific names in the low single digits. It would track the oracle and exchange sectors with a Canton label on it. CIP's fixed anchor and equal sleeve are a deliberate rejection of that outcome.

### Comparison table

| Attribute | CIP basket | Canton Coin | Cap-weighted basket |
| --- | --- | --- | --- |
| Underlying | CC + 12 registry tokens | CC only | Same 13, float-weighted |
| Canton Coin weight | 50.00% | 100% | ~23% |
| Canton-native exposure | 54.17% | 100% | ~23% |
| Largest single name | CC · 50.00% | CC · 100% | LINK · ~51% |
| Rebalancing | Daily, self-financing | N/A | Drifts with float |
| Breadth signal | Yes · 12 equal slots | No | Nominal only |
| Capacity ceiling | ~$1.6M | High | High |
| Token issued | No | Yes | No |

### Pros and cons of the CIP basket

### Pros

- Single number for the native asset and the connected economy, with the native asset carrying half the weight.
- Fixed anchor prevents large general-purpose tokens from capturing the reading.
- Transparent and formula-driven — daily reset, no discretionary weighting, no backfill.
- Halving the ecosystem sleeve raised the replication capacity ceiling by roughly 1.5×.

### Cons

- Half the index now rests on one asset's issuance and adoption decisions.
- Index volatility is substantially Canton Coin volatility; the breadth half is diluted accordingly.
- The thinnest constituents still cap replication in the low single-digit millions.
- Not a substitute for holding Canton Coin directly, and no token exists to hold.

## 8 Audit

The live index was reconciled against the rules it publishes, then re-derived at the 50% anchor. Weights, screening verdicts and the worked example reproduce exactly. Four observations qualify the reading.

### Reproduced

Target weights sum to 1.0000000000. All twelve ecosystem targets equal 0.50/12 to the precision published. Every one of the nine exclusions is justified by at least the rule cited. The 10%-CC worked example returns a factor of exactly 1.0500 at the new anchor, against 1.0250 at the old one.

### Finding 1 — CBTC enters on the native exemption with a $0 market cap

CBTC is included at 4.1667% while the provider reports a market capitalisation of zero. This is consistent with Section 2.2, which exempts native assets from the size test, but it means one twenty-fourth of the index is allocated to an asset whose size the protocol cannot currently measure. The exemption is defensible; the unmeasurable input should be disclosed at the constituent level rather than rendered as `$0.00`.

### Finding 2 — Three exclusions are labelled with one of two failed tests

NODE, LOCK and TRKX each fail *both* the volume and the market-cap screen, but display "24h volume under $100,000" alone. The verdict is correct and the asset is correctly excluded; the label under-reports the reason. A candidate that re-qualifies on volume would still fail on size, which the current label does not convey.

### Finding 3 — the 50% anchor materially repairs the Canton-exposure problem

LINK, CRO, ZRO, PYTH and W are general-purpose tokens whose prices are driven overwhelmingly by activity outside Canton. At the former 25% anchor they held 31.25% of the index — as much as the genuinely Canton-native sleeve. At 50% they hold **20.83%**, while Canton-native exposure (CC + CBTC) rises from 31.25% to **54.17%**. The index now measures Canton first and the connected economy second, which is what its name claims. The trade is concentration: half the variance is one asset's.

### Finding 4 — the series is one observation long and live quotes were degraded at capture

At the time of audit the index held a single print (1,000.00 at inception), so since-inception return is necessarily +0.00% and no drawdown, volatility or correlation statistic is yet defined. The response also carried `liveError: true`, meaning displayed prices were served from the archive rather than a fresh fetch. Both states are correctly flagged by the API. Neither is a defect — the index launched on the audit date — but no performance claim can rest on this series until it has length.

### Not assessed

Reserve verification, custody and redemption are out of scope because none exists: the token is unissued by design. Fees, slippage, taxes, staking yield and custody costs are excluded from the index by construction and are not modelled here either.

## 9 Limitations, caveats and open questions

To be clear, the CIP basket is not a hedged product and not a diversified one. However, the 50% anchor is a deliberate statement about what is being measured rather than an attempt to spread risk. It is worth noting that the basket is rebalanced daily, so weights are restored rather than allowed to ratchet — but that discipline is also what makes the capacity ceiling in Section 4.2 binding, since every reset trades. It depends on the reader whether these trade-offs are acceptable; nothing here is investment advice.

- **Single-asset concentration.** Half the net asset value is Canton Coin. Index volatility is substantially Canton Coin volatility, and a native-asset shock passes through at 50 cents on the dollar.
- **Single-ecosystem correlation.** Constituents are selected for a shared relation to one network. Diversification across thirteen names is not diversification across thirteen risks.
- **Daily granularity.** One observation per day. Intraday moves between resets are invisible to the index and to every statistic derived from it.
- **Provider dependence.** Prices are one public provider's near-midnight observations, not certified closes. Provider outages become skipped days.
- **Frictionless assumption.** No fees, slippage, spread, tax or custody cost. Section 4.2 shows slippage is material at even modest size.
- **Membership instability.** A small-cap constituent can fail the screen on a quiet day and re-enter later, producing turnover unrelated to any change in the project.
- **No yield.** Staking rewards and token emissions are not accrued. Constituents with meaningful emissions are understated on a total-return basis.
- **Equal weight amplifies the tail.** Within the ecosystem sleeve the smallest constituent carries the same weight as the largest and will dominate that sleeve's realised volatility.

## External references

- Canton Network — official site
- Canton Open Intelligence — project registry, GitHub activity and signals
- CoinGecko — public USD quote provider for all constituent prices
- Bitcoin Whitepaper — Satoshi Nakamoto, 2008

**Status.** Reference basket. No CIP token has been issued; no custody, verified reserve, circulating supply, mint or redemption is connected to this index. Index points are not a token market price, and the modelled NAV in Section 4 rests on an assumed basket capital.

**Data.** Public CoinGecko USD quotes, observed 13 November 2026. Constituent figures and rules retrieved from the live Canton Index Protocol endpoint and reconciled against the published rules block. Weights re-derived at a 50% Canton Coin anchor. No backfill, no simulated history, no invented sentiment scores.

**Disclaimer.** Independent open-source project. Not affiliated with, endorsed by, or sponsored by the Canton Network, Digital Asset, or any constituent issuer. Research and measurement only. Not investment advice, not an offer, and not a recommendation to buy or sell any asset.

Canton Index Protocol · Version 2.0 · 50% Canton Coin anchor · Licensed CC-BY-4.0