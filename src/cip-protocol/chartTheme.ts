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

/* Spread onto every <Tooltip> so container, label and rows stay in sync. */
export const chartTooltipProps = {
  contentStyle: chartTooltip,
  itemStyle: chartTooltipText,
  labelStyle: chartTooltipText,
};
