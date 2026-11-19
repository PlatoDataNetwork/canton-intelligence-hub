// @ts-nocheck — imported CIP code, kept close to the source project.
// Compact CIPX Index sparkline used inside the "Ask CIP" drawer.
// Builds a 30-day indexed series from constituent daily candles using the
// same `sipIndexValueFromReturns` model as /cipx-index, so the line matches
// the canonical chart on a much smaller surface.
import { useEffect, useMemo, useState } from "react";
import { Area, AreaChart, ResponsiveContainer, Tooltip, YAxis } from "recharts";
import { ANALYST_SYMBOLS } from "@/sip/lib/analystSymbols";
import { fetchChart } from "@/sip/lib/yahoo";
import { chartTooltipText } from "@/cip-protocol/chartTheme";
import {
  SIP_INDEX_BASE,
  SIP_INDEX_INCEPTION_BASELINE,
  SIP_INDEX_INCEPTION_TS,
  SIP_INDEX_WEIGHTS,
  sipIndexValueFromReturns,
} from "@/sip/lib/sipIndex";

interface Pt {
  t: number;
  date: string;
  value: number;
}

const SipIndexMiniChart = ({ liveValue }: { liveValue?: number }) => {
  const [series, setSeries] = useState<Pt[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const constituents = ANALYST_SYMBOLS.filter(
          (s) => SIP_INDEX_WEIGHTS[s.ticker],
        );
        const charts = await Promise.all(
          constituents.map((s) => fetchChart(s.ySymbol, "1mo", "1d")),
        );
        const perTicker = constituents.map((s, i) => {
          const candles = (charts[i].candles ?? []).filter(
            (c) => c.t >= SIP_INDEX_INCEPTION_TS && c.c != null,
          );
          const baseline =
            SIP_INDEX_INCEPTION_BASELINE[s.ticker] ?? candles[0]?.c ?? null;
          const byDay = new Map<string, number>();
          for (const c of candles) {
            const k = new Date(c.t).toISOString().slice(0, 10);
            if (c.c != null) byDay.set(k, c.c);
          }
          return { ticker: s.ticker, baseline, byDay };
        });

        const allDays = new Set<string>();
        perTicker.forEach((p) => p.byDay.forEach((_, k) => allDays.add(k)));
        const days = Array.from(allDays).sort();
        const lastClose: Record<string, number | null> = {};
        perTicker.forEach((p) => (lastClose[p.ticker] = p.baseline));

        const pts: Pt[] = [];
        for (const day of days) {
          const ret: Record<string, number> = {};
          let usable = 0;
          for (const p of perTicker) {
            if (!p.baseline) continue;
            const close = p.byDay.get(day) ?? lastClose[p.ticker];
            if (close == null) continue;
            lastClose[p.ticker] = close;
            ret[p.ticker] = close / p.baseline - 1;
            usable++;
          }
          if (usable > 0) {
            pts.push({
              t: new Date(day + "T00:00:00Z").getTime(),
              date: day,
              value: sipIndexValueFromReturns(ret),
            });
          }
        }
        if (alive) setSeries(pts);
      } catch {
        /* swallow */
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const data = useMemo(() => {
    if (!series.length) return series;
    if (liveValue == null) return series;
    const last = series[series.length - 1];
    const today = new Date().toISOString().slice(0, 10);
    if (last.date === today) {
      const copy = series.slice();
      copy[copy.length - 1] = { ...last, value: liveValue };
      return copy;
    }
    return [
      ...series,
      { t: Date.now(), date: today, value: liveValue },
    ];
  }, [series, liveValue]);

  const first = data[0]?.value ?? SIP_INDEX_BASE;
  const last = data[data.length - 1]?.value ?? SIP_INDEX_BASE;
  const up = last >= first;

  return (
    <div className="h-20 w-full">
      {loading || !data.length ? (
        <div className="h-full w-full animate-pulse rounded bg-muted/40" />
      ) : (
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="sipMiniFill" x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="0%"
                  stopColor={up ? "var(--primary)" : "var(--destructive)"}
                  stopOpacity={0.45}
                />
                <stop
                  offset="100%"
                  stopColor={up ? "var(--primary)" : "var(--destructive)"}
                  stopOpacity={0}
                />
              </linearGradient>
            </defs>
            <YAxis hide domain={["dataMin", "dataMax"]} />
            <Tooltip itemStyle={chartTooltipText} labelStyle={chartTooltipText} 
              contentStyle={{
                background: "var(--popover)",
                border: "1px solid var(--border)",
                borderRadius: 8,
                fontSize: 11,
                color: "var(--popover-foreground)",
              }}
              labelFormatter={(_l, p) => (p?.[0]?.payload?.date ?? "")}
              formatter={(v: number) => [
                v.toLocaleString("en-US", {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                }),
                "CIPX Index",
              ]}
            />
            <Area
              type="monotone"
              dataKey="value"
              stroke={up ? "var(--primary)" : "var(--destructive)"}
              strokeWidth={2}
              fill="url(#sipMiniFill)"
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      )}
    </div>
  );
};

export default SipIndexMiniChart;
