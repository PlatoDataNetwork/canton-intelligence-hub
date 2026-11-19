/* Shared chart theming for the Canton Index pages.
 *
 * Recharts paints a tooltip row black (#000) whenever the underlying series
 * carries no colour of its own (for example a Bar whose fill comes from per-row
 * <Cell> children). contentStyle alone only colours the container, so the row
 * and label colours have to be passed explicitly — otherwise dark tooltips show
 * black text.
 */
export const chartAxis = { fontSize: 10, fill: "var(--muted-foreground)" };

export const chartTooltip = {
  background: "var(--popover)",
  color: "var(--popover-foreground)",
  border: "1px solid var(--border)",
  borderRadius: 8,
  fontSize: 12,
};

/* Text inside the tooltip follows the tooltip's own background in both themes. */
export const chartTooltipText = { color: "var(--popover-foreground)" };

/* For tooltips whose background is the dashboard's `--panel` rather than
 * `--popover` (the backtest page forces it in backtest.css). There the popover
 * pair is the opposite way round - white popover, dark foreground - so the row
 * text has to come from the panel's own pair or it goes dark on dark. */
export const chartTooltipTextPanel = { color: "var(--ink)" };

/* Spread onto every <Tooltip> so container, label and rows stay in sync. */
export const chartTooltipProps = {
  contentStyle: chartTooltip,
  itemStyle: chartTooltipText,
  labelStyle: chartTooltipText,
};
