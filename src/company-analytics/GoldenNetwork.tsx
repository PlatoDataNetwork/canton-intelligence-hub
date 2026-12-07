import { useMemo } from "react";
import { goldenAnglePosition } from "./analytics-math";
import type { CompanySummary, RegistryCompany } from "./types";

export function GoldenNetwork({ companies, registry, github, selected, onSelect }: {
  companies: CompanySummary[];
  registry: Map<string, RegistryCompany>;
  github: Record<string, { repos?: number; score?: number }>;
  selected: string | null;
  onSelect: (slug: string) => void;
}) {
  const visible = useMemo(() => companies.slice(0, 60), [companies]);
  const nodes = useMemo(() => visible.map((company, index) => ({ company, ...goldenAnglePosition(index, visible.length, 760, 480) })), [visible]);
  return (
    <section className="rounded-xl border border-border bg-card/40 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-foreground">Company network map</h2>
          <p className="mt-1 text-sm text-muted-foreground">Select a company to inspect its consented activity and public GitHub footprint.</p>
        </div>
        <span className="rounded-md border border-primary px-2 py-1 text-xs text-primary">Golden angle · 137.5°</span>
      </div>
      <div className="mt-4 overflow-hidden rounded-lg border border-border bg-background">
        <svg viewBox="0 0 760 480" className="h-auto min-h-72 w-full" role="img" aria-label="Golden-angle map of attributed Registry company visits">
          <circle cx="380" cy="240" r="42" className="fill-card stroke-primary" />
          <text x="380" y="237" textAnchor="middle" className="fill-foreground text-[11px] font-semibold">Registry</text>
          <text x="380" y="253" textAnchor="middle" className="fill-muted-foreground text-[10px]">+ GitHub</text>
          {nodes.map(({ company, x, y }) => <line key={`line-${company.slug}`} x1="380" y1="240" x2={x} y2={y} className={company.verified ? "stroke-primary/50" : "stroke-border"} strokeWidth={company.verified ? 1.4 : 1} />)}
          {nodes.map(({ company, x, y }) => {
            const name = registry.get(company.slug)?.name ?? company.slug;
            const repos = github[company.slug]?.repos ?? 0;
            const radius = 7 + Math.min(10, Math.sqrt(company.events) * 2);
            return (
              <g
                key={company.slug}
                transform={`translate(${x} ${y})`}
                role="button"
                tabIndex={0}
                aria-label={`${name}: ${company.events} events, ${repos} repositories`}
                onClick={() => onSelect(company.slug)}
                onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onSelect(company.slug); } }}
                className="cursor-pointer outline-none"
              >
                <title>{name} · {company.events} events · {company.sessions.size} tab sessions · {repos} GitHub repos</title>
                {selected === company.slug && <circle r={radius + 6} className="fill-none stroke-primary" strokeWidth={1.5} />}
                <circle r={radius} className={company.verified ? "fill-primary stroke-primary" : "fill-card stroke-muted-foreground"} strokeWidth={selected === company.slug ? 2.5 : 1.5} />
                {(visible.length <= 14 || selected === company.slug) && <text y={radius + 16} textAnchor="middle" className="fill-foreground text-[10px]">{name.length > 22 ? `${name.slice(0, 21)}…` : name}</text>}
              </g>
            );
          })}
          {!nodes.length && <text x="380" y="330" textAnchor="middle" className="fill-muted-foreground text-[13px]">No attributed company activity yet</text>}
        </svg>
      </div>
      <p className="mt-3 text-xs leading-5 text-muted-foreground">Fibonacci-style square-root spacing and the golden angle are a visual layout only. They do not affect attribution, confidence or GitHub scores. At most 60 companies are shown, ranked by activity.</p>
    </section>
  );
}
