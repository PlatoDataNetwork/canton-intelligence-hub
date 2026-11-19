# CIPX Index page: tabbed layout (preview design)

The hero and pricing card stay where they are. Everything below them goes into one tab bar, with one section per tab. Every section from your 9 old screenshots comes back, plus new Fundamentals and Performance tabs.

## Layout

```text
+-------------------------------------------------------------+
| HERO: Canton Index Protocol.           | LIVE PRICING CARD  |
+-------------------------------------------------------------+
| [Overview] [Technicals] [Constituents] [Fundamentals]       |
| [Performance] [Live Run $1M] [Methodology] [Analysis Lab]   |
+-------------------------------------------------------------+
|                    active tab content                       |
+-------------------------------------------------------------+
```

- The tab bar stays pinned under the header while you scroll. It uses lime for the active tab, the same pill style as the old "Daily Data / Long Sample" tabs.
- On a phone the tabs scroll sideways in one row.
- The chosen tab shows in the address (for example `/app/index?tab=performance`), so you can share a link straight to a tab.

## What goes in each tab

1. **Overview**: "One benchmark for the Canton ecosystem" with its 3 cards, the KPI row, and the since-inception chart with Compare and 7D/30D/90D/All (screenshot 73).
2. **Technicals**: the current price chart with SMA/EMA/Bollinger, the RSI and MACD cards, and the technical summary (unchanged).
3. **Constituents**: "The 26 Assets That Move the Index" cards (77), the weighted contribution bars with All/Gainers/Losers/Top 10 and Find token (74), and the constituent reference chart with the token dropdown (78).
4. **Fundamentals** (new): market cap, 24h volume, share of the basket's total market cap, liquidity tier, native or registry class, and screening status for each token, plus basket totals (total market cap, median cap, how concentrated CC is).
5. **Performance** (new): a returns table (since inception, last 24h, since reset), best and worst performers, how far each token is from its high, the breadth trend, and CIP compared with holding only CC.
6. **Live Run $1M**: the portfolio table with Name, Symbol, Price, Market cap, Units, Entry, Value, Weight, Return and Weighted return (72).
7. **Methodology**: "How the index is priced" with the 4 steps, the pricing formula and its 26-token grid (76), the basket details tabs (Constituents / Screened out / Methodology), and the Modelled NAV calculator (79).
8. **Analysis Lab**: Canton Analysis & Sensitivity (Daily Data, Long Sample, Complete Factor, CC Scenarios, Weight Sensitivity) and the scenario sliders with Curves and Heatmap (75).

## Technical notes
- Use the shadcn Tabs inside `CipIndexExperience`, driven by a `tab` search param (zod, optional, default `overview`).
- Bring the old components back from git history and render them inside each tab. Load each tab only when it is opened, so the first screen stays fast.
- Fundamentals and Performance are built from the existing live feed (`useLiveCip` / `useCipIndexFeed`). Do no new fetching.
- Keep the existing rules: dark/light theme tokens, never inferring past CIP returns from comparison lines, and NAV shown as modelled, not verified holdings.
