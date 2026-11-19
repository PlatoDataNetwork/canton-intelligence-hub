# CIP

## Canton Index Protocol (CIP)

Canton Index Protocol (CIP) is an open-source reference basket and research framework for the Canton Network ecosystem. CIP holds Canton Coin at 50% of net asset value and divides the remaining 50% equally across every Canton Pure Play token that clears a published liquidity screen — oracles, bridges, wrapped collateral, tokenization, staking, payment and exchange networks connected to Canton.

**Published** 13 November 2026. **Last updated** 19 November 2026.  Published under CC-BY-4.0. Cite as: Canton Index Protocol — https://canton.w3ai.io.

## What is the CIPX Index?

The CIPX Index is a daily-rebalanced basket of 26 Canton Pure Play tokens — Canton Coin plus 25 screened ecosystem tokens — anchored to a base value of 1,000 on **19 November 2026 at 10:34 UTC**. Canton Coin resets to 50.0000% at every observation; each eligible ecosystem asset resets to 2.0000%. The basket is rebalanced every day at 00:00 UTC, so weights drift intraday and are restored at the next reset. The modelled CIP token NAV in USD equals the index value divided by 100,000.

*The Canton Index Protocol treats Canton Coin and the tokens of Canton-connected projects as a single ecosystem basket — one benchmark in which the native asset carries half the net asset value and the connected economy carries the other half. — CIP Whitepaper, Section 2.1*

## Coverage universe

The index consists of Canton Pure Play tokens only: publicly quoted tokens of projects in the Canton registry with a documented connection to the Canton Network.

- **CC** — Canton Coin, the network's native asset (50.0000% of net asset value, fixed).
- **CBTC** — bridged wrapped Bitcoin issued natively on Canton.
- **LINK, PYTH, RED, GRT** — oracle and data networks serving Canton deployments.
- **ZRO, W** — cross-chain messaging and bridge protocols connected to Canton.
- **SOLV, BARD, GOATED** — Bitcoin-collateral and staking protocols in the registry.
- **ONDO, PLUME, ENA, FRAX** — tokenized-asset and digital-dollar protocols in the registry.
- **ETHFI, LDO** — staking protocols operating Canton validators.
- **WCT, ZBCN, XRP, HYPE** — connectivity, payments and trading networks in the registry.
- **CRO, OKB, BGB, KCS, GT** — tokens of exchanges listed in the Canton registry.
- **Screened out** — 9 further candidates failing liquidity, size, price or stablecoin tests.

## Public sections

- **CIP Whitepaper** protocol design, mathematics, economics
- **CIPX Index** live level and constituents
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

By the Canton Open Intelligence research desk. Reviewed by the CIP contributor working group. **Published** 13 November 2026. **Last updated** 19 November 2026. Licensed CC-BY-4.0. Cite as Canton Index Protocol — https://canton.w3ai.io.

**About the publisher.** Canton Open Intelligence is an independent, open-source research project covering the Canton Network and the projects building on it. It maintains the Canton registry, tracks developer activity, and publishes the Canton Index Protocol. The project is unaffiliated with the Canton Network, Digital Asset, or any constituent issuer.

## What is the Canton Index Protocol?

The Canton Network has a measurement problem. Its native asset, Canton Coin, is one instrument among a growing set of tokens whose issuers build on, bridge to, or settle through Canton. No single number tells you how that ecosystem is doing.

CIP is a daily-rebalanced, self-financing reference basket that fixes Canton Coin at 50% of net asset value and spreads the remaining 50% equally across every Canton Pure Play token clearing a published liquidity screen. It is a **measurement instrument, not a product**: no token has been issued, no reserves are custodied, and the economic model in Section 4 is explicitly a model.

| Metric | Value | Context |
| --- | --- | --- |
| Index level | **1,000.00** | At inception |
| Canton Coin | **50.0000%** | Of net asset value |
| Ecosystem assets | **25 × 2.0000%** | Equal-dollar allocation |
| Screened out | **9** | Of 35 candidates |
| Rebalance | **Daily** | 00:00 UTC |

### 1 The approach

Three design commitments separate CIP from a conventional crypto index.

### A fixed native anchor, not a capitalisation weight

Canton Coin is held at a constant 50% of net asset value. Capitalisation weighting would let whichever token has the largest float dominate the reading — and because the eligible set includes multi-billion-dollar general-purpose tokens, a cap-weighted basket would measure those tokens rather than Canton. Fixing CC at one half makes the native asset the dominant term in every print, while the other half remains a genuine breadth signal across the connected economy.

### Equal dollars across the ecosystem, reset daily

Every eligible non-native asset receives an identical 2.0000% allocation. Equal weighting is the only weighting that expresses no opinion about which Canton-connected project matters most. The daily reset makes that neutrality continuous rather than a one-day accident: without it, weights ratchet toward whatever has already risen, and the index quietly becomes a momentum bet.

### Observation, not simulation

The index starts at 1,000 on its first live observation and compounds forward from real daily prints. There is no backfill. A backfilled history using today's membership would be survivorship-biased by construction: it would award the index the past performance of assets selected *because* they survived to be selected.

### What this buys

A reading that answers "how is the Canton ecosystem trading, with the native asset carrying half the weight?" rather than "how is the largest Canton-adjacent token trading?" — at the capacity cost quantified in Section 4.2.

### 2 Methodology of the CIP basket

### 2.1 Universe

Candidates are drawn from the Canton registry: projects with a documented technical or commercial connection to the Canton Network that also have a publicly quoted token. This paper calls such a token a **Canton Pure Play token** — whether it is issued natively on Canton or belongs to a validator, infrastructure provider or ecosystem partner listed in the registry. The index holds Canton Pure Play tokens only. Thirty-five candidates were assessed at inception.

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

Let `N` be the number of eligible non-native-anchor constituents on day `d`. Canton Coin takes 50%; each of the other `N` assets takes `50% / N`. At inception `N = 25`, so every ecosystem asset holds exactly 2.0000%.

Target allocation at inception: Canton Coin fixed at 50% of net asset value, twenty-five eligible ecosystem assets at 2.0000% each.

### 2.4 The daily cycle

Once per day at 00:00 UTC the protocol runs four ordered steps. The order matters: the basket is valued *before* it is reweighted, so the day's performance is captured by the old holdings rather than attributed to the new ones.

The daily rebalance. Step 3 is self-financing: value is re-divided, never added.

### Missing-price rule

If a *held* asset has no price at the observation, the reset pauses for that day rather than marking the asset to zero. The day is recorded as skipped. Pricing a held asset at zero would book a fictitious −100% and then re-enter the position at an invented level.

### 3 Mathematics

### 3.1 Index recursion

The index level is a chained product of daily basket returns, defined recursively from the prior level — not as a ratio to a single fixed inception price — so membership can change without discontinuity.

:::equation Daily index return
\begin{aligned}
w_{\mathrm{CC}}&=0.50,\qquad w_i=\frac{0.50}{M}\\
I_d&=I_{d-1}\left[0.50\frac{P_{\mathrm{CC},d}}{P_{\mathrm{CC},d-1}}+\frac{0.50}{M}\sum_{i=1}^{M}\frac{P_{i,d}}{P_{i,d-1}}\right]
\end{aligned}
:::

Here **M** is the number of eligible non-CC assets held during the return interval, **I** is the index level, and **P** is the USD valuation price. The first observation is **I₀ = 1,000**. Each price ratio measures one constituent's performance; its prior reset weight determines how much it contributes to the basket.

Because each day contributes a multiplicative factor, returns compound across periods. A constituent joining on day `d` contributes only from day `d+1` onward; its history before joining is never imported.

### 3.2 The self-financing reset

The equations describe a **self-financing portfolio rebalancing model**: the portfolio's existing value is redistributed across constituents without introducing additional capital. The reset changes exposures, not the amount of capital invested.

**1. Portfolio valuation before rebalancing**

:::equation Mark the existing holdings to current prices
V_d=\sum_{i=1}^{N}q_{i,\mathrm{prev}}P_{i,d}
:::

The portfolio is marked to current market prices before rebalancing. **V_d** is its value on day **d**, **qᵢ,prev** is the previously held quantity, and **Pᵢ,d** is the current USD price. In this reset proof, **N** counts all constituents, including Canton Coin (26 at inception); an exiting asset has a new weight of zero and an entering asset has a previous quantity of zero.

**2. Calculate new constituent holdings**

:::equation Allocate the same value to the new targets
q_{i,\mathrm{new}}=\frac{V_d\,w_{i,\mathrm{new}}}{P_{i,d}}
:::

The portfolio's existing value is allocated according to the new target weights. **wᵢ,new** is constituent i's target share of total value; dividing that allocation by its price gives the new quantity. Prices must be positive, and fractional units may be required.

**3. Verify the self-financing condition**

:::equation Value after the reset equals value before it
\sum_{i=1}^{N}q_{i,\mathrm{new}}P_{i,d}=V_d
:::

Substituting the new-holdings equation cancels each constituent's price:

:::equation Proof by substitution
\begin{aligned}
\sum_{i=1}^{N}\left(\frac{V_d w_{i,\mathrm{new}}}{P_{i,d}}\right)P_{i,d}
&=V_d\sum_{i=1}^{N}w_{i,\mathrm{new}}\\
&=V_d
\end{aligned}
:::

This identity holds provided the new target weights sum to one:

:::equation Fully allocated target weights
\sum_{i=1}^{N}w_{i,\mathrm{new}}=1
:::

**4. Financial interpretation**

- **No external capital:** rebalancing does not introduce or withdraw capital.
- **Value conservation:** total portfolio value immediately before and after the frictionless reset remains identical.
- **Dynamic allocation:** constituent weights can change without mechanically creating portfolio returns.

**5. Important qualification**

The identity assumes **frictionless execution at the same valuation prices**, fractional units where necessary, and no transaction costs, taxes, or market impact. In a live trading environment, transaction costs and execution slippage must be incorporated into the self-financing constraint. These costs can reduce post-trade value even without external capital flows; the reference model does not simulate live execution.

**Self-financing does not mean the portfolio cannot gain or lose value.** It means changes in value arise from investment performance (and, in live trading, trading frictions), rather than external capital contributions or withdrawals. This framework is mathematically appropriate for a self-financing, dynamically rebalanced basket index or model portfolio; it is not evidence of actual custody or issued tokens.

### 3.3 Worked example

Canton Coin rises 10%; all twenty-five ecosystem assets are unchanged.

:::equation A 10% Canton Coin rise produces a 5% basket gain
\begin{aligned}
I_d&=1000\,[0.50\times1.10+0.50\times1.00]\\
&=1000\times1.050=1050.00
\end{aligned}
:::

The basket gains **5.00%** because Canton Coin contributes half its 10% move. At the former 25% anchor the same move returned +2.50%. Rebalancing then redistributes the resulting 1,050 index-point value; it does not add another return.

### 3.4 Weight drift between resets

Weights hold their targets only at the instant of the reset. Through the day, constituent `i`'s live weight moves with relative performance:

:::equation Live weight follows relative performance
w_{i,\mathrm{live}}(t)=w_{i,\mathrm{reset}}\frac{P_{i,t}/P_{i,\mathrm{reset}}}{I_t/I_{\mathrm{reset}}}
:::

An asset outperforming the basket gains weight until the next reset restores the target. The numerator measures the asset's return factor; the denominator measures the whole basket's. Intraday drift is a feature of a daily index, not an error.

### 3.5 Contribution decomposition

Each constituent's contribution to the move since the last reset, in index points, is the difference between its marked value and its allocated value. Contributions sum exactly to the index change.

:::equation Constituent contributions reconcile to the index move
\begin{aligned}
c_i&=q_iP_{i,t}-I_{\mathrm{reset}}w_i\\
\sum_{i=1}^{N}c_i&=I_t-I_{\mathrm{reset}}
\end{aligned}
:::

Here **qᵢ** denotes index-model units, not custody holdings. Subtracting the reset allocation from each current marked position isolates its contribution in index points; adding all contributions recovers the basket's total change.

### 4 Economic model

This section describes a hypothetical token. **No CIP token has been issued.** There is no custody, no verified reserve, no circulating supply, no mint and no redemption. Index points are not a market price.

### 4.1 Modelled NAV

The model assumes a fixed float of 100,000,000 CIP and an assumed initial basket capital. Holdings scale from the index's modelled units and are marked at current prices.

:::equation Scale index-model units into an assumed dollar portfolio
\begin{aligned}
q_{i,\mathrm{modelled}}&=q_{i,\mathrm{index}}\frac{C_0}{I_0}\\
B_t&=\sum_{i=1}^{N}q_{i,\mathrm{modelled}}P_{i,t}\\
\mathrm{NAV}_{\mathrm{per\ CIP}}&=\frac{B_t-L_t}{100{,}000{,}000}
\end{aligned}
:::

**C₀** is assumed initial basket capital in USD, **I₀ = 1,000**, **Bₜ** is the modelled dollar basket value and **Lₜ** represents modelled liabilities. First scale the index units by the explicit capital assumption, then mark them to prices, subtract liabilities and divide by the assumed 100,000,000-token float. C₀ is an assumption, not a verified reserve; the float is not verified circulating supply.

Under this weighting Canton Coin is 50% of `basket_value` at every reset, and therefore 50% of modelled NAV. That is the defining property of this version of the index: **half of the token's modelled net asset value is the native asset by construction**, and the other half is the twenty-five-asset ecosystem sleeve.

### The published peg is an implied capital assumption

The interface quotes modelled NAV as `index / 100,000`, which at inception gives $0.010000. That is not an independent peg: it is exactly what the NAV formula returns when `C₀ = $1,000,000` against a 100,000,000 float. The divisor encodes a basket-capital assumption of one million dollars. Changing the float without changing `C₀` rescales NAV per token and leaves total modelled value identical — a supply figure quoted on its own carries no information about value.

### 4.2 Capacity — the binding constraint

Equal weighting across a universe spanning nearly five orders of magnitude in market cap has a hard consequence: the thinnest positions set the capacity of the whole basket. A 2.0000% allocation to an asset trading $335,000 a day is a different instruction at $1M of assets than at $50M.

Basket position as a share of each asset’s own 24-hour volume, at four fund sizes. Above the dashed line a single position exceeds one full day of trading.

Two positions bind almost together. **Canton Coin**, at $8.34M of 24-hour volume and a 50% allocation, reaches one quarter of its own daily volume at roughly **$4.17M** of assets and one full day at **$16.69M**. **FRAX**, the thinnest ecosystem name at $334,981 of 24-hour volume and a 2.0000% allocation, reaches the same thresholds at **$4.19M** and **$16.75M**. Halving the ecosystem weights lifted the ceiling about 1.5× from the **$2.79M** at which FRAX would bind under a 25% anchor.

The 50% anchor therefore makes Canton Coin itself the first constraint, by a narrow margin. Concentration shifts the pressure from the tail onto the anchor; the next ecosystem names to bind are GOATED at **$7.56M** and RED at **$14.80M** of assets. Volumes are single-day observations taken on 19 November 2026 and move daily, so the ordering of the first two constraints can swap.

### Implication

CIP is sound as a *measurement* instrument at any size, because observation does not consume liquidity. As a *replicable portfolio* it is capacity-constrained to roughly single-digit millions before the daily reset itself would move the prices being measured. The implied $1M basket capital of Section 4.1 sits well under the roughly $4.2M ceiling: the published model is self-consistent, with about four times headroom.

### 4.3 Weight is independent of size

The chart below plots each constituent's market capitalisation against the weight it receives. The scale is logarithmic because the range demands it: the largest eligible asset is roughly 41,000× the smallest, and both are held at 2.0000%.

Market capitalisation against index weight, log scale. Canton Coin takes half the basket; the twenty-five ecosystem names share the rest equally despite spanning ~41,000x in size.

XRP alone is about 62% of the included basket's aggregate market capitalisation but receives 2.0000% of the index. That is the equal-weight design working as specified — and it is also the clearest statement of what the index measures. A 50% move in GOATED, a $1.5M token, moves CIP by 1.00% — 10 index points at a level of 1,000 — exactly as much as the same move in a $62B token.

### 4.4 The native token — CIPX

The protocol's native token is **CIPX**. Its design parameters are deliberately simple:

- **Fixed supply: 100,000,000 CIPX.** No further issuance is part of the design; the supply cap is a constant, not a policy that can be revisited.
- **Starting reference price: $0.01 per CIPX — a hypothetical design assumption.** This figure is an arbitrary modelling starting point, not a market price and not a guaranteed redemption value. At the fixed supply it implies an initial modelled token value of **$1,000,000** across the full 100,000,000 tokens — itself a hypothetical modelled value, not funds raised, not a market capitalization and not verified reserves.

:::equation CIPX starting value from fixed supply and starting price
\begin{aligned}
S_{\mathrm{CIPX}}&=100{,}000{,}000\\
P_{0}&=\$0.01\\
V_{0}&=S_{\mathrm{CIPX}}\times P_{0}=\$1{,}000{,}000
\end{aligned}
:::

**S** is the fixed total supply, **P₀** the starting reference price and **V₀** the resulting initial modelled value of the full supply. Because the supply never changes, any later modelled value per token is simply the modelled basket net value divided by the same 100,000,000.

Two cautions apply with full force here. First, **no CIPX token has been issued**: there is no mint, no custody, no verified reserve and no circulating supply — the figures above are design parameters and modelled values, not observed market facts. Second, the starting price is a *reference* price: it fixes the arithmetic starting point of the model, and says nothing about what a freely trading token would be worth. The fixed 100,000,000 CIPX supply matches the float assumed by the NAV calculator in Section 4.1, so the modelled NAV per CIPX and the CIPX reference value share one consistent supply figure.

### 4.5 Whole-basket short-position research model

**Status: hypothetical simulation, not live short trading.** This section explains the economics of shorting the current CIP basket through modelled constituent liabilities. It does not establish that any constituent can actually be borrowed, that a venue offers this basket, or that a short CIPX instrument exists. No orders are submitted, loans arranged or reserves verified. The long reference index remains unchanged; a short account is a separate research overlay, not a change to CIPX's fixed design supply.

### 4.5.1 Exposure and economic purpose

A whole-basket short seeks to gain when the weighted ecosystem falls and loses when it rises. In a physical implementation, a trader would borrow each constituent, sell it, and later purchase units to return to the lender. The sale creates **cash and an equal obligation**, not an immediate profit. A research simulator records those two sides without pretending that lending or execution took place.

Let **A₀** be initial short notional in USD, **E₀** the trader's separately supplied model collateral, and **M** the number of eligible ecosystem constituents. Short quantities **sᵢ** are positive units owed; the corresponding signed portfolio holdings are negative. At opening, the native asset carries 50% of short notional, and every ecosystem constituent carries 50% / M. These percentages describe liabilities, not positive investments of account equity.

:::equation Allocate the opening whole-basket short
\begin{aligned}
w_{\mathrm{CC}}&=0.50,\qquad w_i=\frac{0.50}{M},\qquad \sum_i w_i=1\\
s_{i,0}&=\frac{A_0 w_i}{P_{i,0}},\qquad h_{i,0}=-s_{i,0}\\
L_0&=\sum_i s_{i,0}P_{i,0}=A_0
\end{aligned}
:::

**Pᵢ,₀** must be a positive observed opening price. With twenty-five ecosystem assets, each initially represents 1/50 of short notional, alongside the 1/2 Canton Coin allocation. A quoted spot price or the long basket's liquidity eligibility is not evidence of borrow availability. If even one required loan cannot be sourced, a physically replicated whole-basket short cannot be opened as specified; silently dropping that asset creates a different strategy.

The short may be studied as a downside view or as a hedge against an existing long exposure. A hedge is imperfect whenever membership, weights, timing, price sources or execution instruments differ. Shorting an unrelated perpetual contract instead introduces funding and basis risk and is not equivalent to physically borrowing the constituent.

### 4.5.2 Balance sheet, collateral and profit

Let **Cₜ** be account cash and **Lₜ** the marked cost of purchasing all units owed. Account equity is cash minus liabilities. Sale proceeds are normally restricted collateral in a real lending arrangement; their presence in the cash ledger does not mean they are withdrawable or can be counted twice as investor capital.

:::equation Opening cash and marked account equity
\begin{aligned}
C_0&=E_0+A_0-K_{\mathrm{open}}\\
L_t&=\sum_i s_{i,t}P_{i,t}\\
E_t&=C_t-L_t\\
E_{0,\mathrm{after\ opening}}&=E_0-K_{\mathrm{open}}
\end{aligned}
:::

**Kopen** is the assumed opening execution cost. Opening at the valuation prices exchanges an asset liability for sale proceeds; absent costs, it leaves the originally contributed equity unchanged. Leverage should be stated as short notional divided by equity, with the denominator and whether it is pre- or post-cost identified. Margin rules can additionally restrict usable cash, and are not inferred from this accounting identity.

For fixed opening quantities and zero cash yield, marked net profit before closing is the weighted price gain from selling high and covering lower, less opening/intermediate trading costs and accrued carrying charges. Terminal profit must also deduct the actual or assumed closing cost.

:::equation Fixed-quantity short profit and equity return
\begin{aligned}
\Pi_{t,\mathrm{net}}&=\sum_i s_{i,0}(P_{i,0}-P_{i,t})-K_{\mathrm{to\ date}}-B_{\mathrm{to\ date}}-D_{\mathrm{to\ date}}\\
\Pi_{t,\mathrm{closed}}&=\Pi_{t,\mathrm{net}}-K_{\mathrm{close}}\\
R_{E,t}&=\frac{E_t-E_0}{E_0},\qquad E_0>0
\end{aligned}
:::

**B** is borrow cost and **D** is any separately modelled lender compensation, such as distributions owed. An open position's marked equity is not its liquidation proceeds. Report return on initial collateral separately from profit divided by opening notional; they coincide only in special cases. A leveraged gain on equity is not the basket's index return.

### 4.5.3 Self-financing rebalancing of a short account

Between resets, the existing units owed must first be marked to new prices. Borrow charges accrue over the elapsed period. Only then may quantities be changed. No trade can manufacture equity by counting the new short sale proceeds as a gain.

Let **Δsᵢ,d** be the change in units owed at reset d: positive means an additional short sale, negative means a purchase to cover. At common valuation/execution prices, with costs charged once to cash, the cash and equity update is:

:::equation Short-account self-financing identity
\begin{aligned}
\Delta s_{i,d}&=s_{i,d}^{+}-s_{i,d}^{-}\\
C_d^{+}&=C_d^{-}+\sum_i\Delta s_{i,d}P_{i,d}-K_d\\
L_d^{+}&=\sum_i s_{i,d}^{+}P_{i,d}\\
E_d^{+}&=C_d^{+}-L_d^{+}=E_d^{-}-K_d
\end{aligned}
:::

Superscripts **−** and **+** mean immediately before and after the trade, not negative and positive quantities. Increasing the short raises both cash and liability by the same dollar amount. Covering reduces both. Costs reduce equity without external funding, exactly as in the long self-financing model. Actual execution at prices different from the marks produces an additional execution loss or gain; a slippage haircut must not be charged again if already included in fill prices.

There are three different exposure policies. They must not be described interchangeably:

| Research policy | Quantity or notional rule | Economic consequence |
| --- | --- | --- |
| Fixed opening quantities | Keep sᵢ equal to opening units | Liability weights drift; it no longer follows the daily-reset long basket exactly. |
| Reset to fixed dollar notional | Allocate a specified A at each reset | Restores liability weights, but leverage changes as equity gains or losses accumulate. |
| Reset to target equity leverage | Allocate A equal to leverage times post-trade equity | Resizes the entire position after gains, losses and costs; returns are path-dependent. |

For a specified reset notional **A_d**, the target units owed are **A_d wᵢ,d / Pᵢ,d**. The long basket's valuation **V_d** cannot be substituted for the short account's equity: they are different balance sheets. If the chosen policy sets notional from post-cost equity, the quantities and costs must be solved jointly.

:::equation Cost-consistent target-equity leverage reset
\begin{aligned}
s_{i,d}^{+}&=\frac{\lambda E_d^{+}w_{i,d}}{P_{i,d}}\\
K_d&=\sum_i k_{i,d}\left|\lambda E_d^{+}w_{i,d}-s_{i,d}^{-}P_{i,d}\right|\\
E_d^{+}&=E_d^{-}-K_d
\end{aligned}
:::

**λ** is the target gross short leverage and **kᵢ,d** the assumed proportional execution cost. This is an implicit equity equation, not permission to spend an unknown balance. A numerical implementation must find a positive feasible solution, check the equity reconciliation and reject infeasible resets. Fixed-notional and fixed-quantity policies do not require this particular solve. These equations describe the policy alternatives; the selected simulator's controls and ledger determine which policy is actually run.

### 4.5.4 Trading and carrying economics

Execution costs apply to **absolute traded notional**, including both sells and buys. The borrow bill applies to outstanding liabilities over elapsed calendar time, including intervals spanning gaps; it is not charged only on days with a rebalance. A simple illustrative convention is annual simple accrual using ACT/365 and the liability value at the previous priced observation. Other conventions produce different results and must be disclosed.

:::equation Illustrative transaction and borrow charges
\begin{aligned}
T_d&=\sum_i |\Delta s_{i,d}|P_{i,d}\\
K_d&=\sum_i |\Delta s_{i,d}|P_{i,d}\frac{f_{i,d}+u_{i,d}}{10{,}000}\\
B_d&=\sum_i s_{i,d-1}^{+}P_{i,d-1}b_{i,d}\frac{\Delta t_d}{365}
\end{aligned}
:::

**f** and **u** are assumed fee and slippage basis points, **b** an annual borrow rate expressed as a decimal, and **Δt** elapsed days. The formula's turnover is the full sum of absolute buys and sells, not half that sum. A single portfolio-wide rate is a simplifying sensitivity assumption, not a sourced offer to lend every token at that rate. No borrow-rate history, interest rebate, yield on restricted cash, taxes, funding or distribution compensation should be implied unless explicitly included.

Thin constituents can set the short basket's capacity even more severely than the long basket's capacity: spot volume does not measure loan inventory, collateral haircuts, recall terms or executable cover depth. Borrow costs can rise abruptly during stress, and a loan recall can force a purchase when liquidity is worst. Counterparty default, custody, collateral depegging, cross-venue transfers and settlement timing remain outside a simple price-and-cost simulation.

### 4.5.5 Risk, margin and daily inverse dynamics

For fixed borrowed quantities and non-negative constituent prices, gross trading profit cannot exceed the opening sale notional: prices cannot fall below zero. Losses, in contrast, have no finite mathematical upper bound as liability prices rise. Finite collateral therefore does not cap loss; it only limits how long a lender might allow the position to remain open. A simulated equity balance can become negative after a price gap.

:::equation A margin ratio is not a guarantee against loss
\begin{aligned}
m_t&=\frac{E_t}{L_t},\qquad L_t>0\\
\text{illustrative breach}&:\quad E_t<\mu L_t
\end{aligned}
:::

**μ** is a user-assumed maintenance ratio, not a verified exchange requirement. Some venues define margin against a different denominator. Daily marks cannot identify the intraday time of a breach or a realistic liquidation fill. Without observed lending terms and intraday prices, an equity chart is a collateral stress indicator, not proof that the position would have survived. Any assumed stop or forced close must state its execution convention and residual debt; it must not erase losses at zero equity.

An idealised reset short targeting constant leverage has a different multi-day path from simply negating the long basket's cumulative return. Ignoring costs and interest, and assuming complete daily observations and feasible resets, its daily equity return is minus leverage times that interval's weighted basket return.

:::equation Idealised daily inverse exposure compounds by interval
\begin{aligned}
r_{B,d}&=\sum_i w_{i,d-1}\left(\frac{P_{i,d}}{P_{i,d-1}}-1\right)\\
\frac{E_D}{E_0}&=\prod_{d=1}^{D}(1-\lambda r_{B,d})\\
\prod_d(1-\lambda r_{B,d})-1&\ne-\lambda\left[\prod_d(1+r_{B,d})-1\right]\quad\text{in general}
\end{aligned}
:::

This product applies only while the account remains viable and each factor is positive. It does not describe fixed borrowed units, and a missing-day interval cannot silently be treated as a sequence of observed daily resets. With +10% followed by −9.0909%, the long basket approximately returns to its starting value. An idealised 1× daily reset short instead compounds 0.90 × 1.090909, losing about 1.8182% before costs. Volatility, leverage and reset timing explain the difference; there is no guaranteed inverse token payoff.

### 4.5.6 Worked economics and required reporting

Consider an **illustrative**, fixed-quantity short with $100,000 initial notional, $100,000 initial collateral, and a common 10% price decline across every constituent over 30 days. Assume 10 basis points fee plus 10 basis points slippage on both opening and closing, and a simple 10% annual borrow rate charged on opening notional for this example only. This opening-notional borrow convention is not a claim about the simulator's interval-mark convention or a real lending market.

| Illustrative item | Calculation | USD |
| --- | --- | --- |
| Opening CC short | 50% × $100,000 | $50,000 |
| Each of twenty-five ecosystem shorts | $50,000 / 25 | $2,000 |
| Gross trading gain | $100,000 − $90,000 cover liability | $10,000 |
| Opening execution cost | 0.20% × $100,000 | $200 |
| Closing execution cost | 0.20% × $90,000 | $180 |
| Assumed borrow charge | $100,000 × 10% × 30 / 365 | $821.92 approximately |
| Net closed profit | $10,000 − $200 − $180 − $821.92 | $8,798.08 approximately |
| Final closed account equity | $100,000 + net profit | $108,798.08 approximately |

The 8.7981% return is on initial collateral, not an observed CIP return. Equal dollar allocations should retain full precision internally; the displayed per-asset rounding is not an extra allocation. A 10% common rise reverses the gross gain into a $10,000 loss, and borrowing and execution charges still apply.

Research output should show gross versus net account equity, dollar profit, return on initial collateral, outstanding short notional and liability weights, cumulative trading and borrow costs, and drawdown from the equity high-water mark. The ledger should reconcile previous cash, trades, costs, new cash, marked liabilities and resulting equity for every observation. It should distinguish an open terminal mark from an assumed full close. If equity becomes non-positive, log returns, annualised volatility and some percentage performance measures cease to be meaningful and must be flagged rather than manufactured.

**Historical simulations and data limitations.** Running today's eligible basket over earlier observations is a hypothetical retrospective current-basket simulation, not historical CIP performance or evidence that those loans were available then. It has survivorship and selection bias because membership is chosen with current information. Dates, exact price coverage, current membership snapshot, missing observations, skipped resets, elapsed borrow-accrual days, terminal-close treatment and all cost inputs must accompany charts and tables. Never interpolate a missing held-asset price, set it to zero, or continue with the remaining names while still calling the result the whole basket. An unpriced interval cannot establish daily collateral sufficiency; separate subsequent observed marks from unobserved paths.

**CIPX remains separate.** Its design supply is fixed at 100,000,000 tokens. The $0.01 starting reference price is a hypothetical design assumption, not a market price or guaranteed redemption value. The implied $1,000,000 is a hypothetical modelled value, not funds raised, market capitalization or verified reserves. None of those figures supplies collateral to a simulated short account or creates a live borrowing/redemption mechanism.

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
- **CIPX Index** live level and constituent composition
- **Registry** Canton project records
- **Explorer** on-ledger activity
- **Research library** long-form ecosystem reports
- **Signals feed** daily network intelligence
- **Showcase** project deep dives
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

Thirty-five candidates assessed at the 19 November 2026 observation. Twenty-six included; nine screened out. Every constituent is a Canton Pure Play token as defined in Section 2.1. Prices are the inception valuation prices of 19 November 2026, 10:34 UTC; market capitalisation and 24-hour volume are as observed the same day at 17:42 UTC.

### 7.1 Included — 26 constituents, 100.0000%

| Sym | Name | Target | Price | Mkt cap | 24h vol | Class |
| --- | --- | --- | --- | --- | --- | --- |
| CC | Canton Coin | 50.000% | $0.082924 | $3.31B | $8.34M | Native |
| CBTC | CBTC (BitSafe) | 2.000% | $63.8K | — | $6.41M | Native |
| LINK | Chainlink | 2.000% | $9.17 | $6.95B | $182.60M | Connected |
| ZRO | LayerZero | 2.000% | $1.41 | $553.82M | $49.87M | Connected |
| PYTH | Pyth Network | 2.000% | $0.057273 | $432.65M | $30.44M | Connected |
| RED | RedStone | 2.000% | $0.113052 | $64.88M | $1.18M | Connected |
| W | Wormhole | 2.000% | $0.00883527 | $60.18M | $14.67M | Connected |
| SOLV | Solv Protocol | 2.000% | $0.0042931 | $24.72M | $1.68M | Connected |
| FRAX | Frax | 2.000% | $0.200951 | $23.42M | $335.0K | Connected |
| WCT | WalletConnect | 2.000% | $0.0290862 | $14.23M | $5.00M | Connected |
| GOATED | GOAT Network | 2.000% | $0.0143537 | $1.50M | $604.7K | Connected |
| BARD | Lombard | 2.000% | $0.085173 | $35.51M | $3.60M | Connected |
| CRO | Cronos / Crypto.com | 2.000% | $0.0414784 | $2.16B | $8.58M | Connected |
| ONDO | Ondo Finance | 2.000% | $0.303922 | $1.46B | $80.81M | Connected |
| ENA | Ethena | 2.000% | $0.110028 | $1.46B | $250.90M | Connected |
| ETHFI | ether.fi | 2.000% | $0.519201 | $500.50M | $40.20M | Connected |
| LDO | Lido | 2.000% | $0.268473 | $212.24M | $15.04M | Connected |
| GRT | The Graph | 2.000% | $0.0175662 | $186.34M | $6.53M | Connected |
| ZBCN | Zebec Network | 2.000% | $0.00170134 | $171.24M | $7.49M | Connected |
| PLUME | Plume Network | 2.000% | $0.0119905 | $80.27M | $7.62M | Connected |
| HYPE | Hyperliquid | 2.000% | $68.30 | $16.35B | $724.87M | Connected |
| XRP | XRP (Ripple) | 2.000% | $0.979938 | $61.96B | $1.50B | Connected |
| OKB | OKX (OKB) | 2.000% | $87.49 | $1.85B | $12.55M | Connected |
| BGB | Bitget (BGB) | 2.000% | $1.58 | $1.11B | $9.33M | Connected |
| KCS | KuCoin (KCS) | 2.000% | $6.25 | $867.32M | $4.15M | Connected |
| GT | Gate (GT) | 2.000% | $7.31 | $730.97M | $6.99M | Connected |

Class: *Native* is issued on Canton; *Connected* is the token of a registry project that validates, integrates with or partners with Canton.

### 7.2 Screened out — 9 candidates

| Sym | Name | Price | Mkt cap | 24h vol | Verdict |
| --- | --- | --- | --- | --- | --- |
| NUTS | Thetanuts Finance | $0.00092669 | $2.93M | $23.6K | 24h volume under $100,000 |
| NODE | NodeOps | $0.00315841 | $506.3K | $88.5K | 24h volume under $100,000 |
| LOCK | Houdini Swap | $0.00038411 | $19.1K | $5.55 | 24h volume under $100,000 |
| TRKX | Trakx | — | — | — | No reliable public market price |
| RIZE | T-RIZE | $0.00244423 | $5.06M | $36.9K | 24h volume under $100,000 |
| HAI | Hacken | $0.0013722 | $1.14M | $93.8K | 24h volume under $100,000 |
| MINT | Mintify | — | — | — | No reliable public market price |
| USDCX | USDCx | $0.999608 | $3.28M | $12.55M | Stablecoin — excluded |
| USD1 | USD1 | $0.999155 | $2.91B | $926.37M | Stablecoin — excluded |

## CIP vs. Canton Coin vs. a cap-weighted basket

**Short answer:** CIP gives you the native asset at half the net asset value plus the connected economy in the other half, whereas holding Canton Coin alone is pure single-asset exposure and a cap-weighted basket mostly measures tokens whose business is elsewhere.

### CIP vs. holding Canton Coin

Canton Coin alone is one asset with concentrated idiosyncratic risk — issuance schedule, validator economics and network adoption all land on a single price. CIP keeps that exposure as the dominant term at 50% while diluting the other half across twenty-five connected names. Holding CC alone prints higher upside when the native asset leads; CIP will lag it in that scenario by construction.

### CIP vs. a cap-weighted Canton basket

A capitalisation-weighted basket of the same 26 assets would put roughly 62% in XRP and 16% in HYPE, leaving Canton Coin near 3% and every other name in the low single digits or below. It would track two large general-purpose tokens with a Canton label on it. CIP's fixed anchor and equal sleeve are a deliberate rejection of that outcome.

### Comparison table

| Attribute | CIP basket | Canton Coin | Cap-weighted basket |
| --- | --- | --- | --- |
| Underlying | CC + 25 Pure Play tokens | CC only | Same 26, float-weighted |
| Canton Coin weight | 50.00% | 100% | ~3% |
| Canton-native exposure | 52.00% | 100% | ~3% |
| Largest single name | CC · 50.00% | CC · 100% | XRP · ~62% |
| Rebalancing | Daily, self-financing | N/A | Drifts with float |
| Breadth signal | Yes · 25 equal slots | No | Nominal only |
| Capacity ceiling | ~$4.2M | High | High |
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

Target weights sum to 1.0000000000. All twenty-five ecosystem targets equal 0.50/25 to the precision published. Every one of the nine exclusions is justified by at least the rule cited. The 10%-CC worked example returns a factor of exactly 1.0500 at the 50% anchor.

### Finding 1 — CBTC enters on the native exemption with a $0 market cap

CBTC is included at 2.0000% while the provider reports a market capitalisation of zero. This is consistent with Section 2.2, which exempts native assets from the size test, but it means one fiftieth of the index is allocated to an asset whose size the protocol cannot currently measure. The exemption is defensible; the unmeasurable input should be disclosed at the constituent level rather than rendered as `$0.00`.

### Finding 2 — Two exclusions are labelled with one of two failed tests

NODE and LOCK each fail *both* the volume and the market-cap screen, but display "24h volume under $100,000" alone. The verdict is correct and the asset is correctly excluded; the label under-reports the reason. A candidate that re-qualifies on volume would still fail on size, which the current label does not convey. TRKX and MINT are excluded earlier, at test 1: neither has a reliable public market price.

### Finding 3 — Canton-native exposure is 52%; the rest is connected, not native

Canton Coin and CBTC are the two constituents issued on Canton; together they hold **52.00%** of the index. The other twenty-four constituents hold **48.00%** at 2.0000% each. They are tokens of registry projects that validate, integrate with or partner with Canton, and their prices are driven largely by activity outside the network — XRP and HYPE, the two largest by capitalisation, carry the same 2.0000% as the smallest name. The 50% anchor is what keeps the reading Canton-first: the index measures Canton Coin first and the connected economy second. The trade is concentration: half the variance is one asset's.

### Finding 4 — the series is one observation long

At the time of audit the index held a single daily print (1,000.00 at inception on 19 November 2026), so no drawdown, volatility or correlation statistic is yet defined. Intraday the basket was marked at 991.13 at 17:42 UTC, a live mark of the inception holdings rather than a second daily print. The response carried `liveError: false`, meaning displayed prices came from a fresh fetch. No performance claim can rest on this series until it has length.

### Not assessed

Reserve verification, custody and redemption are out of scope because none exists: the token is unissued by design. Fees, slippage, taxes, staking yield and custody costs are excluded from the reference index by construction. Section 4.5 separately describes assumed trading and borrow charges in a hypothetical short account; it does not validate live execution or lending.

## 9 Limitations, caveats and open questions

To be clear, the CIP basket is not a hedged product and not a diversified one. However, the 50% anchor is a deliberate statement about what is being measured rather than an attempt to spread risk. It is worth noting that the basket is rebalanced daily, so weights are restored rather than allowed to ratchet — but that discipline is also what makes the capacity ceiling in Section 4.2 binding, since every reset trades. It depends on the reader whether these trade-offs are acceptable; nothing here is investment advice.

- **Single-asset concentration.** Half the net asset value is Canton Coin. Index volatility is substantially Canton Coin volatility, and a native-asset shock passes through at 50 cents on the dollar.
- **Single-ecosystem correlation.** Constituents are selected for a shared relation to one network. Diversification across twenty-six names is not diversification across twenty-six risks.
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

**Data.** Public CoinGecko USD quotes, observed 19 November 2026. Constituent figures and rules retrieved from the live Canton Index Protocol endpoint and reconciled against the published rules block. Weights re-derived at a 50% Canton Coin anchor. The reference index has no backfill or simulated history. Section 4.5 contains explicitly hypothetical short-account equations and worked assumptions, not observed CIP performance or invented prices.

**Disclaimer.** Independent open-source project. Not affiliated with, endorsed by, or sponsored by the Canton Network, Digital Asset, or any constituent issuer. Research and measurement only. Not investment advice, not an offer, and not a recommendation to buy or sell any asset.

**Revision.** Version 2.1, 19 November 2026: constituents updated to the current 26-token Canton Pure Play set and the index re-based to 1,000 at 10:34 UTC; all constituent, capacity and comparison figures recalculated from that observation.

Canton Index Protocol · Version 2.1 · 50% Canton Coin anchor · Licensed CC-BY-4.0