/**
 * The grounding pack: FG Communities Holdings' own filed figures, drawn from this dashboard's dataset,
 * so the analyst answers from the research already done here rather than from whatever the web says.
 *
 * Why this exists. A console that ignored the dashboard's own sourced figures would re-derive worse
 * answers from search results — and would cite a stock-quote aggregator where it could cite the 10-Q.
 * So every question is answered against this pack first and the live web second, and both sets of
 * sources are numbered together in the reply.
 *
 * Where FGC differs from the dashboard this was written for: FGC carries no `deepdive` modules, so the
 * KPI, table and flag walks below return nothing here. Its filed figures live in `intel.capital`, one
 * row per figure with the filing that reported it, and `intelFacts` is what turns those into the pack.
 * The walks are kept rather than deleted so the pack fills itself if deep-dive modules are ever added.
 *
 * It is built from `dashboard.data.json` rather than written by hand, so it cannot drift from the page:
 * change a figure in the dataset and the analyst's answer changes with it.
 */
import type { Data } from "@/dash/types";

/** A fact the model may cite, with where it came from. */
export type Fact = { label: string; value: string; basis?: string; source?: string };

/** One citable source in the reply's numbered list. */
export type GroundSource = { title: string; detail: string };

export type Ground = {
  company: string;
  ticker: string;
  asOf: string;
  facts: Fact[];
  sources: GroundSource[];
  /** The pack as markdown, which is what actually goes into the prompt. */
  markdown: string;
};

/**
 * One field, flattened and length-capped. The ellipsis matters: a note cut mid-word reads to the
 * model as a source that ended there, and it will quote the fragment as the whole provenance.
 */
const clip = (s: unknown, n: number) => {
  const t = String(s ?? "")
    .replace(/\s+/g, " ")
    .trim();
  return t.length > n ? `${t.slice(0, n).trimEnd()}\u2026` : t;
};

/**
 * The Deep Dive walks that the dashboard this console came from uses: KPI blocks, tables and the
 * red-flag register. FG Communities Holdings' data contract has no `deepdive` collection at all — not
 * an empty one, the key is not in the schema — so there is nothing here to walk and these return
 * nothing rather than pretending to a shape this repo does not have.
 *
 * FGC's filed figures come from `intelFacts` instead. If deep-dive modules are ever added to this
 * dashboard, restore these three walks from the reference implementation rather than rewriting them.
 */
function kpiFacts(_data: Data): Fact[] {
  return [];
}

function tables(_data: Data): string[] {
  return [];
}

function flags(_data: Data): string[] {
  return [];
}

/**
 * FGC's filed figures. `intel.capital` is a list of [label, value, source] (or a fourth as-of date),
 * every row sourced to a 10-Q, 10-K, 8-K or proxy, so each is tagged R: reported. Nothing here is
 * derived by this file — a derived figure would need its own tag and there is no honest way to infer
 * one from the row.
 */
function intelFacts(data: Data): Fact[] {
  const intel = (data.intel ?? [])[0];
  if (!intel) return [];
  const out: Fact[] = (intel.capital ?? []).map((row) => {
    const [label, value, source, asOf] = row as unknown as string[];
    return {
      label: clip(label, 80),
      value: clip(value, 90),
      basis: "R",
      source: clip([source, asOf].filter(Boolean).join(" · "), 200),
    };
  });
  const f = intel.financials;
  if (f?.netLoss != null && f.period)
    out.push({
      label: `Net loss, ${f.period}`,
      value: `$${(f.netLoss / 1e6).toFixed(1)}M`,
      basis: "R",
      ...(f.source ? { source: clip(f.source, 200) } : {}),
    });
  if (intel.sharesBasic != null)
    out.push({
      label: "Common shares outstanding",
      value: intel.sharesBasic.toLocaleString("en-US"),
      basis: "R",
      ...(intel.sharesBasicSrc ? { source: clip(intel.sharesBasicSrc, 200) } : {}),
    });
  const seen = new Set<string>();
  return out.filter((x) => (seen.has(x.label) ? false : (seen.add(x.label), true)));
}

export function buildGround(data: Data, company: string, ticker: string, asOf: string): Ground {
  const facts = [...kpiFacts(data), ...intelFacts(data)];

  const peers = (data.peers ?? [])
    .filter((p) => !p.self)
    .map((p) => {
      const f = (p.fundamentals ?? []) as { label: string; value: number; unit: string }[];
      const bit = f
        .map((x) =>
          x.unit === "USD"
            ? `${x.label} $${(x.value / 1e6).toFixed(1)}M`
            : `${x.label} ${x.value}${x.unit === "%" ? "%" : x.unit}`,
        )
        .join(", ");
      return `- ${p.name}${p.ticker ? ` (${p.ticker})` : ""}: ${clip(p.what, 140)}${bit ? ` — ${bit}` : ""}`;
    });

  const risks = (data.risks ?? []).map(
    (r) => `- [${r.level}] ${clip(r.risk, 110)} — ${clip(r.response, 220)}`,
  );

  const timeline = (data.timeline ?? []).map(
    (t) => `- ${t.start} · ${t.group} · ${clip(t.name, 110)} (${t.status})`,
  );

  const audit = (data.seo ?? [])[0];
  const seoBit = audit
    ? [
        `Botric GEO audit of the company site, ${audit.date}: score ${audit.score}/100, band ${audit.grade ?? "—"}, ${audit.pages} page(s) crawled.`,
        audit.llms_txt === false ? "No /llms.txt." : "",
        audit.ai_bots
          ? `AI crawlers: ${audit.ai_bots.allowed} of ${audit.ai_bots.checked} allowed.`
          : "",
        ...(audit.priorities ?? []).slice(0, 6).map((p) => `- [${p.level}] ${clip(p.issue, 160)}`),
      ]
        .filter(Boolean)
        .join("\n")
    : "";

  const market = (data.market ?? []).find((m) => m.role === "self");
  const bench = (data.market ?? []).find((m) => m.role === "benchmark");
  const marketBit = market?.rows?.length
    ? (() => {
        const r = market.rows;
        const first = r[0]!,
          last = r[r.length - 1]!;
        const chg = ((last[4] / first[4] - 1) * 100).toFixed(1);
        const b = bench?.rows?.length
          ? ` ${bench.symbol ?? bench.id.toUpperCase()} over the same window: ${((bench.rows[bench.rows.length - 1]![4] / bench.rows[0]![4] - 1) * 100).toFixed(1)}%.`
          : "";
        return `${market.symbol ?? market.id.toUpperCase()}: ${r.length} sessions, ${first[0]} to ${last[0]}, last close $${last[4].toFixed(2)}, ${chg}% over the window.${b}`;
      })()
    : "";

  /**
   * Built from the dataset rather than written here, for the same reason the figures are: a hardcoded
   * list goes stale the moment a filing is added, and the reply numbers these. `intel.sources` is the
   * filings this dashboard actually read; the audit and the market feed are added because they ground
   * the digital-footprint and market sections above and are not in that list.
   */
  const intel0 = (data.intel ?? [])[0];
  const sources: GroundSource[] = [
    ...((intel0?.sources ?? []) as string[]).map((t) => ({
      title: clip(t, 120),
      detail: "Read for the capital, ownership and financial figures above.",
    })),
    ...(market?.rows?.length
      ? [
          {
            title: `Daily market data to ${market.rows[market.rows.length - 1]![0]}`,
            detail: `${(data.market ?? []).map((m) => m.symbol ?? m.id.toUpperCase()).join(", ")} daily closes and volume.`,
          },
        ]
      : []),
    ...(audit
      ? [
          {
            title: `Site audit, ${audit.date}`,
            detail: "The company site's AI-visibility and crawlability audit.",
          },
        ]
      : []),
  ];

  const markdown = [
    `# ${company} (${ticker}) — filed figures from the Infiniti dashboard`,
    `As of ${asOf}. Basis tags: R reported in a filing or feed, D derived from reported inputs, E an estimate or judgement. **Never quote an E or D figure as though it were filed.**`,
    "",
    "## Key figures",
    ...facts.map(
      (f) =>
        `- **${f.label}:** ${f.value}${f.basis ? ` [${f.basis}]` : ""}${f.source ? ` — ${f.source}` : ""}`,
    ),
    marketBit ? `\n## Market\n${marketBit}` : "",
    peers.length ? `\n## Peers\n${peers.join("\n")}` : "",
    risks.length
      ? `\n## Risk register (severities are this dashboard's judgement)\n${risks.join("\n")}`
      : "",
    flags(data).length ? `\n## Red flags\n${flags(data).join("\n")}` : "",
    timeline.length ? `\n## Timeline\n${timeline.join("\n")}` : "",
    seoBit ? `\n## Digital footprint\n${seoBit}` : "",
    tables(data).length ? `\n## Tables\n\n${tables(data).join("\n\n")}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  return { company, ticker, asOf, facts, sources, markdown };
}
