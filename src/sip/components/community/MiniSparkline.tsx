// @ts-nocheck — imported CIP code, kept close to the source project.
// Lightweight inline SVG sparkline used inside the /community stat cards.
// No tooltips, no axes — just the price trace. Auto-colors by net direction.
import { useMemo } from "react";

interface MiniSparklineProps {
  /** Series of numeric values, oldest → newest. */
  values: number[];
  /** Pixel width of the SVG viewport. */
  width?: number;
  /** Pixel height of the SVG viewport. */
  height?: number;
  /** Override stroke tone — defaults to first-vs-last delta. */
  tone?: "up" | "down" | "neutral";
  className?: string;
}

const TONE_STROKE: Record<NonNullable<MiniSparklineProps["tone"]>, string> = {
  up: "hsl(142 70% 45%)",
  down: "hsl(0 70% 55%)",
  neutral: "var(--muted-foreground)",
};

const TONE_FILL: Record<NonNullable<MiniSparklineProps["tone"]>, string> = {
  up: "hsl(142 70% 45% / 0.15)",
  down: "hsl(0 70% 55% / 0.15)",
  neutral: "color-mix(in srgb, var(--muted-foreground) 15%, transparent)",
};

const MiniSparkline = ({
  values,
  width = 96,
  height = 36,
  tone,
  className,
}: MiniSparklineProps) => {
  const { d, area, resolvedTone } = useMemo(() => {
    const clean = values.filter((v) => Number.isFinite(v));
    if (clean.length < 2) {
      return { d: "", area: "", resolvedTone: tone ?? "neutral" };
    }
    const min = Math.min(...clean);
    const max = Math.max(...clean);
    const range = max - min || 1;
    const stepX = width / (clean.length - 1);
    const points = clean.map((v, i) => {
      const x = i * stepX;
      const y = height - ((v - min) / range) * height;
      return [x, y] as const;
    });
    const linePath = points
      .map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(2)},${y.toFixed(2)}`)
      .join(" ");
    const areaPath = `${linePath} L${width.toFixed(2)},${height.toFixed(2)} L0,${height.toFixed(2)} Z`;
    const dir =
      tone ??
      (clean[clean.length - 1] > clean[0]
        ? "up"
        : clean[clean.length - 1] < clean[0]
          ? "down"
          : "neutral");
    return { d: linePath, area: areaPath, resolvedTone: dir };
  }, [values, width, height, tone]);

  if (!d) {
    return <div className={className} style={{ width, height }} aria-hidden />;
  }

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width={width}
      height={height}
      className={className}
      aria-hidden
      preserveAspectRatio="none"
    >
      <path d={area} fill={TONE_FILL[resolvedTone]} />
      <path
        d={d}
        fill="none"
        stroke={TONE_STROKE[resolvedTone]}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

export default MiniSparkline;
