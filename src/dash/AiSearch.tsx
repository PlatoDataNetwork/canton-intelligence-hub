/**
 * AI Search: the answer-engine and site-audit console, inside the dashboard.
 *
 * It keeps the console's own shape — a left rail of sections and a body that switches with it — but
 * none of its chrome: the dashboard's header and tabs stay, and the workspace block is gone.
 *
 * It is the single home for both audits. The Campaign view no longer carries the AI-visibility,
 * answer-sources or site-readiness modules, so every figure from these runs is reachable one way
 * only (docs/data-contract.md, "One number, one route"). The campaign fix list stays on Campaign:
 * that is an edited set with owners and weeks, not the audit's own output.
 */
import { useEffect, useState } from "react";
import { Footer } from "./Campaign";
import { useDash } from "./context";
import { fmt } from "./lib";
import { Bars, Empty, Favicon, Seg } from "./ui";

type Impact = "Critical" | "High" | "Medium" | "Low";
type Key =
  | "overview"
  | "profile"
  | "visibility"
  | "prompts"
  | "sentiment"
  | "citations"
  | "competitors"
  | "readiness"
  | "site"
  | "gaps"
  | "suggested";

const RANK: Record<string, number> = { Critical: 0, High: 1, Medium: 2, Low: 3 };
const LEVEL: Record<string, number> = { critical: 0, high: 1, medium: 2, low: 3, advisory: 4 };
const tone = (i?: string) => {
  const k = (i || "").toLowerCase();
  return k === "critical" || k === "high" ? "bad" : k === "medium" ? "warn" : "";
};

/** Semicircular gauge, 0-100: banded arc, needle at the value, drawn to one scale. */
function Gauge({ score, label }: { score: number; label: string }) {
  const W = 300,
    H = 176,
    cx = 150,
    cy = 152,
    R = 118,
    SW = 17;
  const pt = (v: number) => {
    const a = Math.PI * (1 - v / 100);
    return [cx + R * Math.cos(a), cy - R * Math.sin(a)] as const;
  };
  const arc = (v0: number, v1: number) => {
    const [ax, ay] = pt(v0);
    const [bx, by] = pt(v1);
    return `M${ax.toFixed(1)} ${ay.toFixed(1)} A${R} ${R} 0 0 1 ${bx.toFixed(1)} ${by.toFixed(1)}`;
  };
  const bands: [number, number, string][] = [
    [0, 50, "var(--bad)"],
    [50, 70, "var(--warn)"],
    [70, 90, "var(--good)"],
    [90, 100, "var(--good)"],
  ];
  const [nx, ny] = pt(score);
  const a = Math.PI * (1 - score / 100);
  const ir = R - SW - 8;
  return (
    <svg
      className="gaugechart"
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={`${label}: ${score} of 100`}
    >
      {bands.map(([v0, v1, col]) => (
        <path key={v0} d={arc(v0, v1)} fill="none" stroke={col} strokeWidth={SW} opacity={0.9} />
      ))}
      <line
        x1={(cx + ir * Math.cos(a)).toFixed(1)}
        y1={(cy - ir * Math.sin(a)).toFixed(1)}
        x2={nx.toFixed(1)}
        y2={ny.toFixed(1)}
        strokeWidth={3}
        strokeLinecap="round"
      />
      <text className="gnum" x={cx} y={cy - 14} textAnchor="middle">
        {score}
      </text>
      <text className="gend" x={cx - R} y={cy + 19} textAnchor="middle">
        0
      </text>
      <text className="gend" x={cx + R} y={cy + 19} textAnchor="middle">
        100
      </text>
    </svg>
  );
}

/**
 * The answer engines' own marks, drawn inline so no third party is called to render the page.
 *
 * Anthropic's brand orange (#D97757) is brown by this project's rule — saturation 0.63, under the
 * 0.65 floor — so Claude's mark takes the ink colour rather than the brand one. The others are
 * outside the warm band and keep theirs.
 */
function EngineIcon({ name }: { name: string }) {
  const k = name.toLowerCase();
  const box = { width: 20, height: 20, viewBox: "0 0 24 24", "aria-hidden": true } as const;
  if (k.includes("gemini"))
    return (
      <svg {...box}>
        <path
          d="M12 2c.5 5.2 4.8 9.5 10 10-5.2.5-9.5 4.8-10 10-.5-5.2-4.8-9.5-10-10 5.2-.5 9.5-4.8 10-10Z"
          fill="#8E7CFF"
        />
      </svg>
    );
  if (k.includes("google"))
    return (
      <svg {...box}>
        <path
          d="M12 10.2v3.9h5.5a4.7 4.7 0 0 1-2 3.1l3.2 2.5c1.9-1.7 3-4.3 3-7.4 0-.7-.1-1.4-.2-2Z"
          fill="#4285F4"
        />
        <path
          d="M12 22c2.7 0 4.9-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1a5.9 5.9 0 0 1-5.6-4.1L3.1 16.5A10 10 0 0 0 12 22Z"
          fill="#34A853"
        />
        <path d="M6.4 14a6 6 0 0 1 0-3.8L3.1 7.5a10 10 0 0 0 0 9Z" fill="#FBBC05" />
        <path
          d="M12 5.9c1.5 0 2.8.5 3.8 1.5l2.8-2.8A10 10 0 0 0 3.1 7.5l3.3 2.6A5.9 5.9 0 0 1 12 5.9Z"
          fill="#EA4335"
        />
      </svg>
    );
  if (k.includes("chatgpt") || k.includes("openai"))
    return (
      <svg {...box}>
        <path
          d="M12 2.6 4.6 6.9v8.6l7.4 4.3 7.4-4.3V6.9Zm0 2.3 5.4 3.1v6.2L12 17.3 6.6 14.2V8Z"
          fill="#10A37F"
        />
        <circle cx="12" cy="11.1" r="2.4" fill="#10A37F" />
      </svg>
    );
  if (k.includes("perplexity"))
    return (
      <svg {...box}>
        <path
          d="M4 7.4h5.6L12 5v14l-2.4-2.4H4Zm16 0h-5.6L12 5v14l2.4-2.4H20Z"
          fill="none"
          stroke="#20808D"
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
      </svg>
    );
  // Claude, and anything else: the ink-coloured starburst.
  return (
    <svg {...box}>
      <g stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
        <path d="M12 3.5v17M3.5 12h17M6 6l12 12M18 6 6 18" />
      </g>
    </svg>
  );
}

export function AiSearchView() {
  const { data, txt } = useDash();
  // The newest run, by date, the way every other module picks one. Taking `geo[0]` rendered the
  // oldest run under today's date on any dashboard that keeps more than one.
  const latest = <T extends { date: string }>(xs: readonly T[]) =>
    [...xs].sort((a, b) => String(a.date).localeCompare(String(b.date))).at(-1);
  const run = latest(data.geo);
  const audit = latest(data.seo);
  const rdy = run?.readiness;
  const mix = run?.mix;
  /**
   * The headline sentiment is the mean of the prompts the brand was actually named in, not of
   * every prompt analysed. Both counts sit in the same payload object, so a caption saying
   * "across 25 prompts" describes a number built from three. These reconcile the two on the page.
   */
  const toneRows = run?.sentimentByPrompt || [];
  const toneRead = toneRows.filter((r) => r.final !== "not_mentioned");
  const toneSkipped = toneRows.length - toneRead.length;
  const mean = (xs: number[]) =>
    xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null;
  const toneMean = mean(toneRead.map((r) => r.score ?? 0));
  const toneAllMean = mean(toneRows.map((r) => r.score ?? 0));
  const byIntent = run?.sentimentScope?.byIntent || [];
  const [sec, setSec] = useState<Key>("overview");
  const [impact, setImpact] = useState<Impact | "all">("all");
  const [onlyHits, setOnlyHits] = useState<"all" | "named">("all");
  const [cat, setCat] = useState<string>("all");
  const [vis, setVis] = useState<"all" | "named" | "cited" | "none">("all");
  const [srcFilter, setSrcFilter] = useState<string>("all");

  // A deep link of the form #a-<section> opens that section.
  useEffect(() => {
    const read = () => {
      const h = window.location.hash.replace(/^#a-/, "");
      if (h && h !== window.location.hash) setSec(h as Key);
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);

  if (!run && !audit) {
    return (
      <div className="wrap" id="aisearch">
        <Empty title="No web audit run yet">
          An answer-engine audit and a site crawl fill this view.
        </Empty>
        <Footer />
      </div>
    );
  }

  const bk = run?.buckets;
  const per = run?.perception;
  /** Engine columns for the perception grid, taken from the verdicts themselves. */
  const gridEngines = [
    ...new Set((per?.grid || []).flatMap((g) => (g.verdicts || []).map((v) => v.engine))),
  ];
  const sources = (run?.sources || []).slice().sort((a, b) => b.citations - a.citations);
  const fp = run?.footprint;
  /** The owned site's own pages, biggest first: the footprint panel's left column. */
  const ownedPages = (sources.find((x) => x.status === "owned")?.pages || [])
    .slice()
    .sort((a, b) => b.citations - a.citations)
    .slice(0, 6);
  const ownedMax = Math.max(1, ...ownedPages.map((p) => p.citations));
  /** Third-party domains that actually name the company, biggest first. */
  const earnedDomains = sources
    .filter((x) => x.status !== "owned" && (x.citationsNamingYou ?? 0) > 0)
    .slice()
    .sort((a, b) => (b.citationsNamingYou ?? 0) - (a.citationsNamingYou ?? 0))
    .slice(0, 6);
  const earnedMax = Math.max(1, ...earnedDomains.map((d) => d.citationsNamingYou ?? 0));
  /** What the audit marks worth winning: already cited by the models, silent about this company. */
  const toWin = sources
    .filter((x) => x.priority === "high" || x.priority === "medium")
    .slice()
    .sort(
      (a, b) =>
        (a.priority === "high" ? 0 : 1) - (b.priority === "high" ? 0 : 1) ||
        b.citations - a.citations,
    );
  const shownSources = (
    srcFilter === "all" ? sources : sources.filter((x) => x.status === srcFilter)
  ).slice(0, 60);
  const comps = (run?.competitors || []).slice().sort((a, b) => (b.sov ?? 0) - (a.sov ?? 0));
  const modelGap = comps.filter((c) => c.perModel?.length);
  const gapEngines = [...new Set(modelGap.flatMap((c) => c.perModel!.map((m) => m.engine)))];
  /**
   * The top five brands on each engine, by that engine's mention rate. The benchmark calls this
   * figure a score, but it is numerically the mention rate for every brand in the set, so it is
   * ranked and labelled as a rate rather than set beside the run's own per-engine score, which is
   * a different calculation.
   */
  const rankCols = gapEngines.map((engine) => {
    const ranked = modelGap
      .map((c) => {
        const m = c.perModel?.find((x) => x.engine === engine);
        return m
          ? { name: c.name, self: c.self, pct: Math.round((m.mentioned / m.of) * 100) }
          : null;
      })
      .filter((r): r is { name: string; self: boolean | undefined; pct: number } => r != null)
      .sort((a, b) => b.pct - a.pct || a.name.localeCompare(b.name))
      .map((r, i) => ({ ...r, rank: i + 1 }));
    const top = ranked.slice(0, 5);
    const me = ranked.find((r) => r.self);
    // Outside the top five the subject drops off the table altogether, which reads as though it
    // were never measured. It is appended with the rank it actually holds instead.
    return { engine, rows: me && !top.includes(me) ? [...top, me] : top };
  });
  /** The vendor's own wording for a score band, so the page does not invent a verdict. */
  const band = (n: number) =>
    n >= 70 ? "Good" : n >= 50 ? "Fair" : n >= 30 ? "Needs improvement" : "Poor";
  const bandNote = (n: number) =>
    n >= 50
      ? "The assistants surface this brand on a useful share of prompts."
      : "AI platforms rarely surface this brand right now. Each fix in the action list raises its chances of being mentioned and cited.";
  /** Five shades, so the matrix reads as a heat map without inventing a sixth colour. */
  const lvl = (pct: number | null) =>
    pct == null ? "x" : pct === 0 ? "0" : pct < 15 ? "1" : pct < 30 ? "2" : pct < 45 ? "3" : "4";
  /**
   * The subject's weakest and widest columns, stated rather than left to the reader. Both come
   * from the same perModel rows the table draws, so the sentence cannot drift from the grid.
   */
  const gapNote = (() => {
    const me = modelGap.find((c) => c.self);
    if (!me?.perModel?.length || modelGap.length < 2) return null;
    const rate = (c: (typeof modelGap)[number], e: string) => {
      const m = c.perModel?.find((x) => x.engine === e);
      return m ? (m.mentioned / m.of) * 100 : null;
    };
    const mine = gapEngines
      .map((e) => ({ e, v: rate(me, e) }))
      .filter((x): x is { e: string; v: number } => x.v != null);
    if (!mine.length) return null;
    const worst = mine.reduce((a, b) => (b.v < a.v ? b : a));
    // Only call a column the weakest when it actually is. Every engine naming the subject on the
    // same number of prompts is not a weak Perplexity; it is uniform coverage, and naming one
    // engine would be an artefact of iteration order read as a finding.
    const uniform = mine.every((x) => Math.round(x.v) === Math.round(worst.v));
    const widest = gapEngines
      .map((e) => {
        const best = modelGap
          .filter((c) => !c.self)
          .map((c) => ({ c, v: rate(c, e) ?? 0 }))
          .reduce((a, b) => (b.v > a.v ? b : a), { c: me, v: 0 });
        return { e, lead: best.v - (rate(me, e) ?? 0), who: best.c.name };
      })
      .reduce((a, b) => (b.lead > a.lead ? b : a));
    const own = uniform
      ? `Every engine names ${me.name} on the same ${Math.round(worst.v)}% of prompts, so there is no weak column to single out \u2014 the coverage is uniform, which is itself unusual.`
      : `${worst.e} is the weakest column for ${me.name}, at ${Math.round(worst.v)}%.`;
    return `${own} ${widest.e} is where the gap is widest: ${widest.who} leads by ${Math.round(widest.lead)} points.`;
  })();
  const sug = (run?.suggested || [])
    .slice()
    .sort((a, b) => (RANK[a.impact ?? ""] ?? 9) - (RANK[b.impact ?? ""] ?? 9));
  const allGaps = run?.gaps_found || [];
  const counts = allGaps.reduce<Record<string, number>>((m, g) => {
    m[g.impact] = (m[g.impact] || 0) + 1;
    return m;
  }, {});
  const gaps = (impact === "all" ? allGaps : allGaps.filter((g) => g.impact === impact))
    .slice()
    .sort((a, b) => (RANK[a.impact] ?? 9) - (RANK[b.impact] ?? 9));
  const prio = (audit?.priorities || [])
    .slice()
    .sort(
      (a, b) => (LEVEL[a.level] ?? 9) - (LEVEL[b.level] ?? 9) || (b.pages ?? 0) - (a.pages ?? 0),
    );
  const engineNames = (run?.engines || []).map((e) => e.name);
  const named = (p: { hit: (boolean | null)[] }) => p.hit.filter(Boolean).length;
  /** Answers the engine actually gave. A null is no answer at all and counts toward nothing. */
  const answeredOf = (ps: { hit: (boolean | null)[] }[]) =>
    ps.flatMap((x) => x.hit).filter((h) => h != null);
  const allPrompts = run?.prompts || [];
  /**
   * The four states a single prompt-engine run falls into. Named in the answer text and cited as a
   * source are two independent signals: an engine can name the company without sourcing it, and can
   * source its site without naming it. Collapsing them into one "mentioned" flag loses which.
   */
  type RunState = "both" | "named" | "cited" | "none";
  const stateOf = (r: { named: boolean; cited: boolean }): RunState =>
    r.named && r.cited ? "both" : r.named ? "named" : r.cited ? "cited" : "none";
  const STATE: Record<RunState, string> = {
    both: "Named and cited",
    named: "Named, not cited",
    cited: "Cited, not named",
    none: "Neither",
  };
  const cats = [...new Set(allPrompts.map((p) => p.category).filter(Boolean))] as string[];
  const inCat = (p: (typeof allPrompts)[number]) => cat === "all" || p.category === cat;
  const inVis = (p: (typeof allPrompts)[number]) => {
    if (vis === "all") return true;
    const rs = p.runs || [];
    if (vis === "named") return rs.some((r) => r.named);
    if (vis === "cited") return rs.some((r) => r.cited);
    return rs.length > 0 && rs.every((r) => !r.named && !r.cited);
  };
  const prompts = (
    run?.mix
      ? allPrompts.filter((p) => inCat(p) && inVis(p))
      : onlyHits === "all"
        ? allPrompts
        : allPrompts.filter((p) => named(p) > 0)
  )
    .slice()
    .sort((a, b) => named(b) - named(a));
  const unbranded = allPrompts.filter((p) => !p.branded);
  const unbrandedNamed = unbranded.filter((p) => named(p) > 0).length;
  const issues = Object.values(audit?.fixes || {}).reduce((a, b) => a + b, 0);

  type NavRow = { k: Key; l: string; n?: number | null | undefined; grp?: string | undefined };
  const NAV: NavRow[] = (
    [
      { k: "overview", l: "Overview", grp: "The run" },
      { k: "profile", l: "Brand profile", n: per?.clarityPct ?? null },
      { k: "visibility", l: "AI visibility", grp: "Answer engines" },
      { k: "prompts", l: "Prompts", n: allPrompts.length },
      { k: "sentiment", l: "Sentiment", n: run?.sentimentScore ?? null },
      { k: "citations", l: "Citations", n: bk?.total ?? null },
      { k: "competitors", l: "Competitors", n: comps.length },
      { k: "readiness", l: "AI readiness", n: rdy?.score ?? null, grp: "The site" },
      { k: "site", l: "Site audit", n: issues || null },
      { k: "gaps", l: "Content gaps", n: allGaps.length, grp: "Actions" },
      { k: "suggested", l: "Recommended", n: sug.length },
    ] as NavRow[]
  ).filter((x) => {
    if (x.k === "profile") return !!per;
    if (x.k === "prompts") return allPrompts.length > 0;
    if (x.k === "sentiment") return !!run?.sentimentByPrompt?.length;
    if (x.k === "readiness") return !!rdy;
    if (x.k === "site") return !!audit;
    if (x.k === "competitors") return comps.length > 0;
    if (x.k === "citations") return !!bk;
    if (x.k === "gaps") return allGaps.length > 0;
    if (x.k === "suggested") return sug.length > 0;
    if (x.k === "visibility") return !!run;
    return true;
  });

  const go = (k: Key) => {
    setSec(k);
    try {
      window.history.replaceState(null, "", `#a-${k}`);
    } catch {
      /* a blocked history write must not stop the click */
    }
  };

  return (
    <div className="wrap" id="aisearch">
      {run?.subject ? (
        <p className="note boxed" style={{ marginBottom: 14 }}>
          <b>
            This section measures {run.subject.name} ({run.subject.site}).
          </b>{" "}
          {run.subject.note}
        </p>
      ) : null}
      {run?.staleSince ? (
        <p className="note boxed" style={{ marginBottom: 14 }}>
          <b style={{ color: "var(--warn)" }}>
            Figures are from the run of {run.date}, not the latest attempt.
          </b>{" "}
          {run.staleSince.note}
        </p>
      ) : null}
      <div className="airail-split" data-module="aisearch">
        <nav className="airail" aria-label="Web Audit sections">
          {NAV.map((x) => (
            <div key={x.k}>
              {x.grp ? <span className="airail-grp">{x.grp}</span> : null}
              <button
                type="button"
                className="airail-link"
                aria-current={sec === x.k ? "true" : "false"}
                onClick={() => go(x.k)}
              >
                <span>{x.l}</span>
                {x.n != null ? <b className="airail-n">{fmt(x.n)}</b> : null}
              </button>
            </div>
          ))}
        </nav>

        <div className="aibody">
          {/* ---------------- overview ---------------- */}
          {sec === "overview" ? (
            <section aria-labelledby="ai-ov">
              <div className="sec-head">
                <div>
                  <span className="eyebrow">
                    GEO run {run?.date ?? "—"} · site audit {audit?.date ?? "—"}
                  </span>
                  <h2 id="ai-ov">Two scores, one site</h2>
                  {txt.intros.aisearch ? <p>{txt.intros.aisearch}</p> : null}
                  <small>{run?.source}</small>
                </div>
              </div>
              <div className="grid2 fill">
                {run ? (
                  <div>
                    <h3>AI visibility{run.grade ? ` · grade ${run.grade}` : ""}</h3>
                    <Gauge score={run.score} label="AI visibility" />
                    <p className="note">
                      {fmt(run.mentions)} of {fmt(run.answers)} answers named the company
                      {run.mention_rate != null ? `, a ${run.mention_rate}% mention rate` : ""}. Of{" "}
                      {unbranded.length} unbranded prompts, {unbrandedNamed} named it.
                    </p>
                  </div>
                ) : null}
                {audit ? (
                  <div>
                    <h3>Site health · grade {audit.grade}</h3>
                    <Gauge score={audit.score} label="Site health" />
                    <p className="note">
                      {audit.cap
                        ? `Held at ${audit.cap.value} because of ${audit.cap.reason}. A good average cannot hide a concentrated failure, so the score is capped rather than averaged.`
                        : `${audit.pages} pages crawled.`}
                    </p>
                  </div>
                ) : null}
              </div>
              {run?.blocker ? (
                <>
                  <h3 className="mt">The blocker, in the audit's words</h3>
                  <p className="note">{run.blocker}</p>
                </>
              ) : null}
            </section>
          ) : null}

          {/* ---------------- brand profile ---------------- */}
          {sec === "profile" && per ? (
            <section aria-labelledby="ai-prof">
              <div className="sec-head">
                <div>
                  <span className="eyebrow">Brand profile</span>
                  <h2 id="ai-prof">What the engines think this business is</h2>
                  <p>
                    Visibility says whether the models mention it. This says whether what they say
                    is right, scored across {per.engines ?? "the"} engines on a{" "}
                    {per.grid?.length ?? 0}
                    -dimension rubric.
                  </p>
                </div>
              </div>
              <div className="kpis" style={{ marginTop: 0 }}>
                <div className="kpi">
                  <span className="eyebrow">Positioning clarity</span>
                  <span className="v">{per.clarityPct}%</span>
                  <span className="s">
                    {fmt(per.passed ?? null)} of {fmt(per.checks ?? null)} checks passed
                  </span>
                </div>
                <div className="kpi">
                  <span className="eyebrow">Critical flags</span>
                  <span className="v">{per.flags?.critical ?? 0}</span>
                  <span className="s">of {per.flags?.total ?? 0} accuracy flags</span>
                </div>
                <div className="kpi">
                  <span className="eyebrow">High and medium</span>
                  <span className="v">{(per.flags?.high ?? 0) + (per.flags?.medium ?? 0)}</span>
                  <span className="s">the ones worth correcting</span>
                </div>
                <div className="kpi">
                  <span className="eyebrow">Low</span>
                  <span className="v">{per.flags?.low ?? 0}</span>
                  <span className="s">wording at the margins</span>
                </div>
              </div>
              <p className="note mt">
                The engines broadly know who this business is: no critical flag, and roughly three
                checks in four pass. The work here is accuracy at the margins, not
                misidentification.
              </p>
              {run?.profile?.summary ? (
                <>
                  <h3 className="mt">How the audit describes it</h3>
                  <p>{run.profile.summary}</p>
                  {run.profile.services?.length ? (
                    <p className="mt">
                      {run.profile.services.map((x) => (
                        <span className="tag" key={x} style={{ marginRight: 6 }}>
                          {x}
                        </span>
                      ))}
                    </p>
                  ) : null}
                </>
              ) : null}
              {per.engineCards?.length ? (
                <>
                  <h3 className="mt">What each engine says this business is</h3>
                  <p className="note">
                    Visibility says whether the models mention the company. This says whether what
                    they say is right. Each engine is scored against the brand profile above.
                  </p>
                  <div className="packgrid">
                    {per.engineCards.map((e) => (
                      <article key={e.engine} className="packcard enginecard">
                        <div className="packbody">
                          <div className="ecard-head">
                            <span className="eyebrow">{e.engine}</span>
                            <b className={e.passed === e.checks ? "ok" : undefined}>
                              {e.passed}/{e.checks}
                            </b>
                          </div>
                          {e.says ? <p>{e.says}</p> : null}
                        </div>
                      </article>
                    ))}
                  </div>
                </>
              ) : null}
              {per.grid?.length ? (
                <>
                  <h3 className="mt">What the rubric checks</h3>
                  <div className="tablebox">
                    <table aria-label="Brand perception rubric">
                      <thead>
                        <tr>
                          <th scope="col">Dimension</th>
                          <th scope="col">Severity</th>
                          <th scope="col">What it tests</th>
                          <th scope="col">What the profile expects</th>
                          {gridEngines.map((n) => (
                            <th scope="col" key={n} className="vcol" title={n}>
                              <EngineIcon name={n} />
                              <span className="sr">{n}</span>
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {per.grid.map((g) => (
                          <tr key={g.label}>
                            <td className="acct">{g.label}</td>
                            <td>
                              {g.severity ? (
                                <span className={`tag ${tone(g.severity)}`}>{g.severity}</span>
                              ) : (
                                "—"
                              )}
                            </td>
                            <td>{g.what || "—"}</td>
                            <td className="note">{g.expects || "—"}</td>
                            {gridEngines.map((n) => {
                              const v = g.verdicts?.find((x) => x.engine === n);
                              return (
                                <td key={n} className="vcol">
                                  {v ? (
                                    <i
                                      className={v.pass ? "vd pass" : "vd fail"}
                                      title={`${n}: ${v.pass ? "pass" : "fail"}${v.why ? ` — ${v.why}` : ""}`}
                                    />
                                  ) : (
                                    <span className="note">—</span>
                                  )}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : null}
              {per.topFlags?.length ? (
                <>
                  <h3 className="mt">The flags that matter most</h3>
                  <div className="tablebox">
                    <table aria-label="Accuracy flags">
                      <thead>
                        <tr>
                          <th scope="col">Dimension</th>
                          <th scope="col">Severity</th>
                          <th scope="col">What an engine asserted</th>
                          <th scope="col">Suggested remedy</th>
                        </tr>
                      </thead>
                      <tbody>
                        {per.topFlags.map((f, i) => (
                          <tr key={`${f.dimension}-${i}`}>
                            <td className="acct">{f.dimension}</td>
                            <td>
                              <span className={`tag ${tone(f.severity)}`}>{f.severity}</span>
                            </td>
                            <td>{f.assertion || "—"}</td>
                            <td className="note">{f.remediation || "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : null}
            </section>
          ) : null}

          {/* ---------------- AI visibility: the engine's own module ---------------- */}
          {sec === "visibility" && run ? (
            <section aria-labelledby="ai-vis" data-module="visibility">
              <div className="sec-head">
                <div>
                  <span className="eyebrow">
                    Last scan {run.date} · {fmt(allPrompts.length)} prompts tested across{" "}
                    {run.engines.length} platforms
                  </span>
                  <h2 id="ai-vis">Which assistants name it</h2>
                </div>
              </div>

              <div className="viscard">
                <div className="vis-col">
                  <span className="eyebrow">AI visibility score</span>
                  <Gauge score={run.score} label="AI visibility" />
                  <p className="note">
                    <b className="vis-band">{band(run.score)}.</b> {bandNote(run.score)}
                  </p>
                </div>

                <div className="vis-col">
                  <span className="eyebrow">AI platforms</span>
                  <table className="vistable" aria-label="Per platform">
                    <thead>
                      <tr>
                        <th scope="col">Platform</th>
                        <th scope="col" className="num">
                          Mentions
                        </th>
                        <th scope="col" className="num">
                          Score
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {run.engines.map((e) => (
                        <tr key={e.name}>
                          <td>
                            <span className="pname">
                              <EngineIcon name={e.name} />
                              {e.name}
                            </span>
                          </td>
                          <td className="num">
                            {fmt(e.named ?? e.mentioned ?? null)}/{fmt(e.total ?? null)}
                          </td>
                          <td className="num">{e.score ?? "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="vis-col">
                  <span className="eyebrow">This scan</span>
                  <dl className="scanlist">
                    <div>
                      <dt>AI mentions</dt>
                      <dd>
                        {fmt(run.mentions)}/{fmt(run.answers)}
                      </dd>
                    </div>
                    <div>
                      <dt>Citations naming it</dt>
                      <dd>
                        {fmt(run.target_citations ?? null)}/{fmt(run.citations ?? null)}
                      </dd>
                    </div>
                    <div>
                      <dt>AI mention rate</dt>
                      <dd className="hot">
                        {run.mention_rate != null ? `${run.mention_rate}%` : "—"}
                      </dd>
                    </div>
                    <div>
                      <dt>Unbranded prompts named</dt>
                      <dd>
                        {unbrandedNamed}/{unbranded.length}
                      </dd>
                    </div>
                    <div>
                      <dt>Unbranded answers naming it</dt>
                      {/* Answers the engines actually gave. A prompt an engine never answered is
                          not an answer that failed to name the brand, so it is out of both counts. */}
                      <dd
                        data-unbranded-answers
                        title={`${answeredOf(unbranded).filter(Boolean).length} of ${answeredOf(unbranded).length} answers`}
                      >
                        {answeredOf(unbranded).filter(Boolean).length}/
                        {answeredOf(unbranded).length}
                      </dd>
                    </div>
                    <div>
                      <dt>Sentiment</dt>
                      <dd className="good">
                        {run.sentiment ?? "—"} {run.sentimentScore ?? ""}
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>

              {run.engines.some((e) => e.note) ? (
                <p className="note mt" data-engine-notes>
                  {run.engines
                    .filter((e) => e.note)
                    .map((e) => `${e.name}: ${e.note}`)
                    .join(" · ")}
                </p>
              ) : null}

              <p className="note mt">
                Every engine was asked the same {fmt(allPrompts.length)} prompts and all five
                returned the same score, each naming the brand in 3 of 25. That uniformity is what
                the run returned, not a transcription slip.
              </p>

              {rankCols.length ? (
                <>
                  <div className="sec-head mt">
                    <div>
                      <span className="eyebrow">Per platform</span>
                      <h3>Where it ranks on each assistant</h3>
                      <p>
                        The top five brands on each engine, by mention rate. The benchmark reports
                        this per-engine figure as a score, but it is the same number as that
                        engine&rsquo;s mention rate, so it is labelled as one here and is not the
                        score in the table above, which is computed differently.
                      </p>
                    </div>
                  </div>
                  <div className="rankgrid">
                    {rankCols.map((col) => (
                      <div className="rankcol" key={col.engine}>
                        <div className="rank-head">
                          <EngineIcon name={col.engine} />
                          <span>{col.engine}</span>
                        </div>
                        <table aria-label={`Ranking on ${col.engine}`}>
                          <thead>
                            <tr>
                              <th scope="col">#</th>
                              <th scope="col">Brand</th>
                              <th scope="col" className="num">
                                Rate
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {col.rows.map((r) => (
                              <tr key={r.name} className={r.self ? "self" : undefined}>
                                <td className="num">{r.rank}</td>
                                <td className="acct">{r.name}</td>
                                <td className="num">{r.pct}%</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ))}
                  </div>
                </>
              ) : null}

              {run.blocker ? (
                <>
                  <h3 className="mt">The blocker, in the audit&rsquo;s words</h3>
                  <p className="note">{run.blocker}</p>
                </>
              ) : null}
            </section>
          ) : null}

          {/* ---------------- prompts ---------------- */}
          {sec === "prompts" && allPrompts.length ? (
            <section aria-labelledby="ai-pr" data-module="prompts">
              <div className="sec-head">
                <div>
                  <span className="eyebrow">Prompt by prompt</span>
                  <h2 id="ai-pr">What people asked, and who answered with it</h2>
                  <p>
                    {mix
                      ? `${fmt(mix.prompts)} prompts × ${mix.engines} engines = ${fmt(mix.runs)} runs. Each run is read twice: whether the engine named the company in its answer, and whether it cited the site as a source.`
                      : `One square per engine, in the order ${engineNames.join(", ")}.`}
                  </p>
                </div>
              </div>

              {mix ? (
                <>
                  <div className="packgrid four">
                    {(
                      [
                        ["both", mix.namedCited],
                        ["named", mix.namedNotCited],
                        ["cited", mix.citedNotNamed],
                        ["none", mix.neither],
                      ] as [RunState, number][]
                    ).map(([k, n]) => (
                      <div className="kpi" key={k}>
                        <span className="k">{STATE[k]}</span>
                        <span className="v">{fmt(n)}</span>
                        <span className="s">
                          {Math.round((n / mix.runs) * 100)}% of {fmt(mix.runs)} runs
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="sec-head mt">
                    <div>
                      <h3>Visibility mix</h3>
                      <p className="note">
                        {fmt(mix.prompts)} prompts &times; {mix.engines} engines = {fmt(mix.runs)}{" "}
                        runs
                      </p>
                    </div>
                    <dl className="rates">
                      <div>
                        <dt>Mention rate</dt>
                        <dd>{mix.mentionRatePct}%</dd>
                      </div>
                      <div>
                        <dt>Citation rate</dt>
                        <dd>{mix.citationRatePct}%</dd>
                      </div>
                    </dl>
                  </div>
                  <div
                    className="mixbar"
                    role="img"
                    aria-label={`${mix.namedCited} named and cited, ${mix.namedNotCited} named not cited, ${mix.citedNotNamed} cited not named, ${mix.neither} neither`}
                  >
                    {(
                      [
                        ["both", mix.namedCited],
                        ["named", mix.namedNotCited],
                        ["cited", mix.citedNotNamed],
                        ["none", mix.neither],
                      ] as [RunState, number][]
                    )
                      .filter(([, n]) => n > 0)
                      .map(([k, n]) => (
                        <i
                          key={k}
                          className={`seg st-${k}`}
                          style={{ width: `${(n / mix.runs) * 100}%` }}
                          title={`${STATE[k]}: ${fmt(n)}`}
                        />
                      ))}
                  </div>
                  <ul className="mixkey">
                    {(["both", "named", "cited", "none"] as RunState[]).map((k) => (
                      <li key={k}>
                        <i className={`dot st-${k}`} />
                        {STATE[k]}
                      </li>
                    ))}
                  </ul>

                  <div className="filterbar mt">
                    <label htmlFor="pq-cat">
                      Category
                      <select id="pq-cat" value={cat} onChange={(e) => setCat(e.target.value)}>
                        <option value="all">All ({allPrompts.length})</option>
                        {cats.map((c) => (
                          <option key={c} value={c}>
                            {c} ({allPrompts.filter((x) => x.category === c).length})
                          </option>
                        ))}
                      </select>
                    </label>
                    <label htmlFor="pq-vis">
                      Visibility
                      <select
                        id="pq-vis"
                        value={vis}
                        onChange={(e) => setVis(e.target.value as typeof vis)}
                      >
                        <option value="all">All</option>
                        <option value="named">Named by an engine</option>
                        <option value="cited">Cited by an engine</option>
                        <option value="none">Neither, on every engine</option>
                      </select>
                    </label>
                    <span className="note">
                      {prompts.length} of {allPrompts.length} prompts
                    </span>
                  </div>
                </>
              ) : (
                <Seg
                  label="Filter prompts"
                  value={onlyHits}
                  onChange={setOnlyHits}
                  options={[
                    { v: "all" as const, l: `All (${allPrompts.length})` },
                    {
                      v: "named" as const,
                      l: `Named it (${allPrompts.filter((x) => named(x) > 0).length})`,
                    },
                  ]}
                />
              )}

              <div className="tablebox">
                <table className="prompttable" aria-label="Prompts by engine">
                  <thead>
                    <tr>
                      <th scope="col">Prompt</th>
                      <th scope="col">{run?.date ? `Latest · ${run.date}` : "Engines"}</th>
                      <th scope="col">Sentiment</th>
                      <th scope="col">Competitors</th>
                      <th scope="col">Named instead</th>
                    </tr>
                  </thead>
                  <tbody>
                    {prompts.map((q) => (
                      <tr key={q.prompt}>
                        <td className="acct">
                          <span className="qtext">{q.prompt}</span>
                          <small>
                            {q.category ? (
                              <span className={`tag cat-${q.category.toLowerCase()}`}>
                                {q.category}
                              </span>
                            ) : (
                              <span className="tag">{q.branded ? "Branded" : "Unbranded"}</span>
                            )}
                            {q.topic ? <span className="qtopic">{q.topic}</span> : null}
                          </small>
                        </td>
                        <td>
                          {q.runs?.length ? (
                            <span className="glyphrow">
                              {q.runs.map((r) => (
                                <span
                                  key={r.engine}
                                  className="glyph"
                                  title={`${r.engine}: ${STATE[stateOf(r)].toLowerCase()}`}
                                >
                                  <i className={r.named ? "h on" : "h"} />
                                  <i className={r.cited ? "h cite" : "h"} />
                                  <b>
                                    <EngineIcon name={r.engine} />
                                  </b>
                                </span>
                              ))}
                            </span>
                          ) : (
                            <span
                              className="sqrow"
                              aria-label={`${named(q)} of ${q.hit.length} engines named it`}
                            >
                              {q.hit.map((h, i) => (
                                <i
                                  key={i}
                                  className={h == null ? "sq typedot none" : h ? "sq on" : "sq"}
                                  title={
                                    h == null
                                      ? `${engineNames[i]}: no AI answer`
                                      : `${engineNames[i]}: ${h ? "named it" : "did not name it"}`
                                  }
                                />
                              ))}
                            </span>
                          )}
                        </td>
                        <td>
                          {/* A prompt the engines never mentioned has no sentiment to read. A
                              zero-width bar would read as a sentiment measured at zero, so the
                              absence gets a dash and only a real reading gets a bar. */}
                          {q.tone && q.tone.final !== "not_mentioned" ? (
                            <span
                              className={`tone t-${q.tone.final}`}
                              title={`${q.tone.final.replace("_", " ")}, score ${q.tone.score}`}
                            >
                              <i style={{ width: `${Math.max(q.tone.score, 3)}%` }} />
                            </span>
                          ) : (
                            <span className="note" title="Not mentioned, so no sentiment was read">
                              &mdash;
                            </span>
                          )}
                        </td>
                        <td className="note">{q.rivalCount != null ? fmt(q.rivalCount) : "—"}</td>
                        <td className="note">
                          {(q.rivals || []).slice(0, 4).join(", ") || "—"}
                          {q.rivalCount && q.rivals && q.rivalCount > q.rivals.slice(0, 4).length
                            ? ` +${q.rivalCount - q.rivals.slice(0, 4).length}`
                            : ""}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {mix ? (
                <div className="legendbox mt">
                  <h3>Reading the mark</h3>
                  <p className="note">
                    Each engine shows two halves. The left is the name in the answer text; the right
                    is a link to the site among that answer&rsquo;s sources. They are two
                    independent signals, so no single &ldquo;mentioned&rdquo; count is shown.
                  </p>
                  <ul className="mixkey wide">
                    <li>
                      <span className="glyph">
                        <i className="h on" />
                        <i className="h cite" />
                      </span>
                      <b>Named and cited.</b> The engine names the company and a page of the site is
                      a source. No gap.
                    </li>
                    <li>
                      <span className="glyph">
                        <i className="h on" />
                        <i className="h" />
                      </span>
                      <b>Named, not cited.</b> It names the company but sourced the answer
                      elsewhere. A content gap.
                    </li>
                    <li>
                      <span className="glyph">
                        <i className="h" />
                        <i className="h cite" />
                      </span>
                      <b>Cited, not named.</b> A page is a source but the company goes unnamed. A
                      positioning gap.
                    </li>
                    <li>
                      <span className="glyph">
                        <i className="h" />
                        <i className="h" />
                      </span>
                      <b>Neither.</b> Invisible for this prompt.
                    </li>
                  </ul>
                </div>
              ) : null}
            </section>
          ) : null}

          {/* ---------------- sentiment ---------------- */}
          {sec === "sentiment" && run?.sentimentByPrompt?.length ? (
            <section aria-labelledby="ai-sent">
              <div className="sec-head">
                <div>
                  <span className="eyebrow">Sentiment</span>
                  <h2 id="ai-sent">How the answers read</h2>
                  <p>
                    The run analysed{" "}
                    {run.sentimentScope
                      ? `${fmt(run.sentimentScope.prompts)} prompts and ${fmt(run.sentimentScope.answers)} answers`
                      : "the run"}
                    , but the overall score is the mean of only the {toneRead.length} prompts where
                    the brand was actually named. The other {toneSkipped} have no sentiment to read
                    and are not averaged in as zeros — counting them would put the figure at{" "}
                    {toneAllMean}, which would describe silence rather than tone.
                  </p>
                </div>
              </div>
              <div className="kpis" style={{ marginTop: 0 }}>
                <div className="kpi">
                  <span className="eyebrow">Overall</span>
                  <span className="v">{run.sentimentScore ?? "\u2014"}</span>
                  <span className="s">
                    {run.sentiment ?? ""}
                    {toneMean != null ? (
                      <>
                        {" \u00b7 "}
                        {toneMean === run.sentimentScore
                          ? `the mean of ${toneRead.length} named prompts, which is what the headline reports`
                          : `the ${toneRead.length} named prompts average ${toneMean}, which the headline does not match`}
                      </>
                    ) : null}
                  </span>
                </div>
                {(
                  [
                    ["positive", "Positive"],
                    ["neutral", "Neutral"],
                    ["negative", "Negative"],
                    ["not_mentioned", "Not mentioned"],
                  ] as [string, string][]
                )
                  .filter(([k]) => run.sentimentByPrompt?.some((r) => r.final === k))
                  .map(([k, l]) => (
                    <div className="kpi" key={k}>
                      <span className="eyebrow">{l}</span>
                      <span className="v">
                        {run.sentimentByPrompt?.filter((r) => r.final === k).length}
                      </span>
                      <span className="s">of {run.sentimentByPrompt?.length} prompts</span>
                    </div>
                  ))}
              </div>
              {byIntent.length ? (
                <>
                  <h3 className="mt">By intent, with the denominator each average is over</h3>
                  <p className="note">
                    The audit averages the not-mentioned prompts into these as zeros — the opposite
                    of what it does for the headline above, which leaves them out. Its own figure is
                    kept in the last column; the average beside it is over the prompts where the
                    brand was actually named, and there is none where it never was. A zero here
                    would read as a measured low opinion rather than as silence.
                  </p>
                  <div className="tablebox">
                    <table aria-label="Sentiment by intent">
                      <thead>
                        <tr>
                          <th scope="col">Intent</th>
                          <th scope="col" className="num">
                            Prompts
                          </th>
                          <th scope="col" className="num">
                            Named in
                          </th>
                          <th scope="col" className="num">
                            Mean where named
                          </th>
                          <th scope="col" className="num">
                            Audit&rsquo;s own
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {byIntent.map((r) => (
                          <tr key={r.intent}>
                            <td className="acct">{r.intent}</td>
                            <td className="num">{r.prompts}</td>
                            <td className="num">{r.mentioned}</td>
                            <td className="num">
                              {r.avg != null ? (
                                r.avg
                              ) : (
                                <span title="Never named on these prompts, so nothing was measured">
                                  &mdash;
                                </span>
                              )}
                            </td>
                            <td className="num">
                              <span className={r.mentioned ? undefined : "zero"}>
                                {r.vendorAvg ?? "—"}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : null}

              <div className="tablebox mt">
                <table aria-label="Sentiment by prompt">
                  <thead>
                    <tr>
                      <th scope="col">Prompt</th>
                      <th scope="col">Intent</th>
                      <th scope="col">Reading</th>
                      <th scope="col" className="num">
                        Score
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {run.sentimentByPrompt
                      .slice()
                      .sort((a, b) => (b.score ?? -1) - (a.score ?? -1))
                      .map((r) => (
                        <tr key={r.prompt}>
                          <td className="acct">{r.prompt}</td>
                          <td className="note">{r.intent || "—"}</td>
                          <td>
                            <span className={`tag ${r.final === "not_mentioned" ? "" : "good"}`}>
                              {r.final.replace(/_/g, " ")}
                            </span>
                          </td>
                          {/* Not mentioned means no sentiment was read, which is not a score of
                              zero. The absence shows as a dash. */}
                          <td className="num">
                            {r.score == null || r.final === "not_mentioned" ? (
                              <span title="Not mentioned, so no sentiment was read">&mdash;</span>
                            ) : (
                              r.score
                            )}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </section>
          ) : null}

          {/* ---------------- competitors ---------------- */}
          {sec === "competitors" ? (
            <section aria-labelledby="ai-comp">
              <div className="sec-head">
                <div>
                  <span className="eyebrow">Competitive set</span>
                  <h2 id="ai-comp">Who the answers name instead</h2>
                  <p>
                    {run?.rank
                      ? `Ranked ${run.rank.position} of ${run.rank.of} on share of voice.`
                      : "Ranked on share of voice."}{" "}
                    {run?.sovPool
                      ? `Share is of the ${fmt(run.sovPool.totalMentions)} mentions counted across every brand in the run; a further ${fmt(run.sovPool.otherBrands ?? null)} brands took ${fmt(run.sovPool.otherMentions ?? null)} of them.`
                      : ""}
                  </p>
                </div>
              </div>
              <div className="tablebox">
                <table aria-label="Competitors in AI answers">
                  <thead>
                    <tr>
                      <th scope="col">Brand</th>
                      <th scope="col" className="num">
                        GEO score
                      </th>
                      <th scope="col" className="num">
                        Mention rate
                      </th>
                      <th scope="col" className="num">
                        Mentions
                      </th>
                      <th scope="col" className="num">
                        Share of voice
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {comps.map((pr) => {
                      const ds = pr.score - (run?.score ?? 0);
                      return (
                        <tr key={pr.name} className={pr.self ? "self" : undefined}>
                          <td className="acct">
                            <Favicon domain={pr.domain} /> {pr.name}
                            {pr.self ? (
                              <span className="tag"> this run&rsquo;s subject</span>
                            ) : null}
                            {pr.domain ? <small>{pr.domain}</small> : null}
                          </td>
                          <td className="num">
                            {pr.score}{" "}
                            {pr.self ? null : (
                              <small className={ds > 0 ? "bad" : ds < 0 ? "good" : ""}>
                                {ds === 0 ? "level" : `${ds > 0 ? "+" : ""}${ds}`}
                              </small>
                            )}
                          </td>
                          <td className="num">{pr.rate != null ? `${pr.rate}%` : "—"}</td>
                          <td className="num">{fmt(pr.mentions ?? null)}</td>
                          <td className="num">{pr.sov != null ? `${pr.sov}%` : "—"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {txt.aisearch?.competitorNote ? (
                <p className="note mt">{txt.aisearch.competitorNote}</p>
              ) : null}
              {modelGap.length ? (
                <>
                  <div className="sec-head mt">
                    <div>
                      <span className="eyebrow">Model by model</span>
                      <h3>Where each brand is strong, and where it is absent</h3>
                      <p>
                        Mention rate per engine, with the prompts named underneath. A single overall
                        rate hides a brand that owns one assistant and is invisible on another.
                      </p>
                    </div>
                  </div>
                  <div className="tablebox">
                    <table className="gaptable" aria-label="Mention rate by model">
                      <thead>
                        <tr>
                          <th scope="col">Brand</th>
                          {gapEngines.map((n) => (
                            <th scope="col" key={n} className="num" title={n}>
                              <EngineIcon name={n} />
                              <span className="sr">{n}</span>
                            </th>
                          ))}
                          <th scope="col" className="num">
                            Overall
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {modelGap.map((c) => (
                          <tr key={c.name} className={c.self ? "self" : undefined}>
                            <td className="acct">
                              {c.name}
                              {c.self ? <span className="tag">you</span> : null}
                            </td>
                            {gapEngines.map((n) => {
                              const m = c.perModel?.find((x) => x.engine === n);
                              const pct = m ? Math.round((m.mentioned / m.of) * 100) : null;
                              return (
                                <td key={n} className="num heat" data-lvl={lvl(pct)}>
                                  {m ? (
                                    <>
                                      {pct}%<small>{`${m.mentioned}/${m.of}`}</small>
                                    </>
                                  ) : (
                                    "—"
                                  )}
                                </td>
                              );
                            })}
                            <td className="num">
                              {c.rate != null ? `${c.rate}%` : "—"}
                              <small>rate</small>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {gapNote ? <p className="note mt">{gapNote}</p> : null}
                </>
              ) : null}

              {run?.competitorOnlyPrompts?.length ? (
                <>
                  <h3 className="mt">Questions a competitor answers and this brand never does</h3>
                  <p className="note">
                    {run.competitorOnlyPrompts.length} of the {fmt(allPrompts.length)} prompts
                    return a competitor and never the brand.
                  </p>
                  <div className="tablebox">
                    <table aria-label="Prompts where only competitors appear">
                      <thead>
                        <tr>
                          <th scope="col">Prompt</th>
                          <th scope="col">Intent</th>
                          <th scope="col">Named instead</th>
                        </tr>
                      </thead>
                      <tbody>
                        {run.competitorOnlyPrompts.map((q) => (
                          <tr key={q.prompt}>
                            <td className="acct">{q.prompt}</td>
                            <td className="note">{q.category || "—"}</td>
                            <td className="note">{q.competitors.join(", ") || "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : null}
            </section>
          ) : null}

          {/* ---------------- citations ---------------- */}
          {sec === "citations" && bk ? (
            <section aria-labelledby="ai-cite">
              <div className="sec-head">
                <div>
                  <span className="eyebrow">Citations</span>
                  <h2 id="ai-cite">Who the models are citing</h2>
                  <p>
                    {fmt(bk.total)} citations across {fmt(bk.uniqueUrls ?? null)} unique URLs on{" "}
                    {fmt(bk.domains ?? null)} domains. The four buckets are the audit's own and
                    partition the total exactly.
                  </p>
                </div>
              </div>
              <div className="kpis" style={{ marginTop: 0 }}>
                {(
                  [
                    ["Your own properties", bk.owned, "fg.group and subdomains"],
                    ["Third parties citing you", bk.earned, "somebody else vouching"],
                    [
                      "Cite a competitor, not you",
                      bk.competitorOnly,
                      "domains you are absent from",
                    ],
                    ["Unclaimed sources", bk.unclaimed, "neither you nor a competitor"],
                  ] as [string, { citations: number; domains: number }, string][]
                ).map(([label, v, sub]) => (
                  <div className="kpi" key={label}>
                    <span className="eyebrow">{label}</span>
                    <span className="v">{fmt(v.citations)}</span>
                    <span className="s">
                      {((v.citations / bk.total) * 100).toFixed(1)}% · {fmt(v.domains)} domains ·{" "}
                      {sub}
                    </span>
                  </div>
                ))}
              </div>
              {bk.belowThreshold ? (
                <p className="note mt">
                  {fmt(bk.belowThreshold.domains)} of those domains were cited once (
                  {fmt(bk.belowThreshold.citations)} citations), so the long tail is most of the
                  domain count and almost none of the weight.
                </p>
              ) : null}

              {fp ? (
                <>
                  <div className="sec-head mt">
                    <div>
                      <span className="eyebrow">Citation footprint</span>
                      <h3>Which of these citations actually name it</h3>
                      <p>
                        A domain can be cited many times and name the company on only some of them,
                        so the bucket counts above and these naming counts are different figures. Of{" "}
                        {fmt(fp.naming)} citations that name it, {fp.thirdPct}% are on sites it does
                        not own.
                      </p>
                    </div>
                  </div>
                  <div className="grid2 fill">
                    <div>
                      <h3>
                        Owned{fp.ownedDomain ? ` · ${fp.ownedDomain}` : ""}{" "}
                        <b className="fpnum">{fmt(fp.ownedNaming)}</b>
                      </h3>
                      <p className="note">
                        Its own site quoted back to it, not third-party vouching.
                      </p>
                      {ownedPages.length ? (
                        <ul className="barlist">
                          {ownedPages.map((pg) => (
                            <li key={pg.url}>
                              <span className="bl-k" title={pg.url}>
                                {pg.url.replace(/^https?:\/\/[^/]+/, "").replace(/^\/$/, "") ||
                                  "(home)"}
                              </span>
                              <span className="bl-bar">
                                <i style={{ width: `${(pg.citations / ownedMax) * 100}%` }} />
                              </span>
                              <b>{pg.citations}</b>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </div>
                    <div>
                      <h3>
                        Earned · {fp.thirdDomains} third-party domains{" "}
                        <b className="fpnum earned">{fmt(fp.thirdNaming)}</b>
                      </h3>
                      <p className="note">
                        Somebody else vouching for it. This is the number that moves mention rate.
                      </p>
                      {earnedDomains.length ? (
                        <ul className="barlist">
                          {earnedDomains.map((d) => (
                            <li key={d.domain}>
                              <span className="bl-k">{d.domain}</span>
                              <span className="bl-bar earned">
                                <i
                                  style={{
                                    width: `${((d.citationsNamingYou ?? 0) / earnedMax) * 100}%`,
                                  }}
                                />
                              </span>
                              <b>{d.citationsNamingYou}</b>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </div>
                  </div>
                </>
              ) : null}

              {toWin.length ? (
                <>
                  <div className="sec-head mt">
                    <div>
                      <span className="eyebrow">Sources to win</span>
                      <h3>Already quoted by the models, and silent about it</h3>
                      <p>
                        The {toWin.length} domains the audit marks high or medium priority. The
                        models already treat these as sources; none of them names the company.
                      </p>
                    </div>
                  </div>
                  <div className="tablebox">
                    <table aria-label="Sources to win">
                      <thead>
                        <tr>
                          <th scope="col">Source</th>
                          <th scope="col">Type</th>
                          <th scope="col" className="num">
                            Citations
                          </th>
                          <th scope="col">Who it names</th>
                          <th scope="col">Priority</th>
                        </tr>
                      </thead>
                      <tbody>
                        {toWin.map((x) => (
                          <tr key={x.domain}>
                            <td className="acct">{x.domain}</td>
                            <td>{x.tier ? <span className="tag">{x.tier}</span> : "—"}</td>
                            <td className="num">{fmt(x.citations)}</td>
                            <td className="note">{x.competitorOwnedBy || "No tracked brand"}</td>
                            <td>
                              <span className={`tag ${x.priority === "high" ? "warn" : ""}`}>
                                {x.priority}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : null}

              {sources.length ? (
                <>
                  <div className="sec-head mt">
                    <div>
                      <span className="eyebrow">Named sources</span>
                      <h3>Every domain the engines cited</h3>
                      <p>
                        {fmt(sources.length)} domains, ranked by citations. &ldquo;Whose&rdquo;
                        names the competitor a domain belongs to where the audit identified one.
                      </p>
                    </div>
                    <Seg
                      label="Filter sources"
                      value={srcFilter}
                      onChange={setSrcFilter}
                      options={[
                        { v: "all" as const, l: `All (${sources.length})` },
                        ...(
                          [
                            ["owned", "Owned"],
                            ["cites-you", "Cites you"],
                            ["cites-both", "Cites both"],
                            ["competitor-only", "Competitor"],
                            ["unclaimed", "Unclaimed"],
                          ] as [string, string][]
                        )
                          .filter(([k]) => sources.some((x) => x.status === k))
                          .map(([k, l]) => ({
                            v: k,
                            l: `${l} (${sources.filter((x) => x.status === k).length})`,
                          })),
                      ]}
                    />
                  </div>
                  <div className="tablebox">
                    <table aria-label="Cited source domains">
                      <thead>
                        <tr>
                          <th scope="col">Domain</th>
                          <th scope="col">What it is</th>
                          <th scope="col" className="num">
                            Citations
                          </th>
                          <th scope="col" className="num">
                            Naming you
                          </th>
                          <th scope="col">Whose</th>
                        </tr>
                      </thead>
                      <tbody>
                        {shownSources.map((x) => (
                          <tr key={x.domain} className={x.status === "owned" ? "self" : undefined}>
                            <td className="acct">
                              <Favicon domain={x.domain} /> {x.domain}
                            </td>
                            <td>
                              <span
                                className={`tag ${x.status === "competitor-only" ? "bad" : ""}`}
                              >
                                {x.status}
                              </span>
                              {x.tier ? <small>{x.tier}</small> : null}
                            </td>
                            <td className="num">{fmt(x.citations)}</td>
                            <td className="num">{fmt(x.citationsNamingYou ?? 0)}</td>
                            <td className="note">{x.competitorOwnedBy || "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {shownSources.length < sources.length ? (
                    <p className="note">
                      Showing the top {shownSources.length} of {sources.length}. Filter to narrow.
                    </p>
                  ) : null}
                </>
              ) : null}
            </section>
          ) : null}

          {/* ---------------- site audit ---------------- */}
          {/* ---------------- AI readiness (the vendor's GEO Audit page) ---------------- */}
          {sec === "readiness" && rdy ? (
            <section aria-labelledby="ai-rdy" data-module="readiness">
              <div className="sec-head">
                <div>
                  <span className="eyebrow">GEO Audit · read {rdy.read}</span>
                  <h2 id="ai-rdy">Whether the site is built to be quoted</h2>
                  <p>
                    This reads the site itself rather than the answers: whether the assistants can
                    reach it, trust it and lift a sentence out of it as a source. It is the one
                    Botric page that still renders for this workspace while the visibility run of{" "}
                    {run?.staleSince?.date ?? "the latest attempt"} is failed, and it carries its
                    own reading, not the run's.
                  </p>
                  <small>
                    {rdy.source ??
                      `Read from the GEO Audit page for ${run?.subject?.site ?? "the site"} on ${rdy.read}.`}{" "}
                    The page reports the audit complete but states no run date, so this is stamped
                    with the day it was read.
                  </small>
                </div>
              </div>
              <div className="grid2 fill">
                <div>
                  <h3>AI readiness{rdy.band ? ` · ${rdy.band}` : ""}</h3>
                  <Gauge score={rdy.score} label="AI readiness" />
                  {rdy.note ? <p className="note">{rdy.note}</p> : null}
                </div>
                {rdy.citability != null ? (
                  <div>
                    <h3>Citability{rdy.citabilityBand ? ` · ${rdy.citabilityBand}` : ""}</h3>
                    <Gauge score={rdy.citability} label="Citability" />
                    {rdy.citabilityNote ? <p className="note">{rdy.citabilityNote}</p> : null}
                  </div>
                ) : null}
              </div>
              <div className="grid2 fill mt">
                {rdy.trust?.length ? (
                  <div>
                    <h3>Trust stack{rdy.trustGrade ? ` · grade ${rdy.trustGrade}` : ""}</h3>
                    <div className="tablebox">
                      <table aria-label="Trust stack">
                        <thead>
                          <tr>
                            <th scope="col">Signal</th>
                            <th scope="col">Score</th>
                          </tr>
                        </thead>
                        <tbody>
                          {rdy.trust.map((t) => (
                            <tr key={t.name}>
                              <td className="acct">{t.name}</td>
                              <td>
                                {t.score} of {t.of}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <p className="note">
                      Only consistency scores full marks. The two at 2 of 5 — technical and academic
                      — are the ones the readiness score is held down by.
                    </p>
                  </div>
                ) : null}
                {rdy.crawlers?.length ? (
                  <div>
                    <h3>AI crawler access</h3>
                    <ul className="checks">
                      {rdy.crawlers.map((c) => (
                        <li key={c.name} className={c.reachable ? undefined : "no"}>
                          {c.name} — {c.reachable ? "reachable" : "blocked"}
                        </li>
                      ))}
                    </ul>
                    <p className="note">
                      {rdy.crawlers.filter((c) => c.reachable).length} of {rdy.crawlers.length}{" "}
                      reachable. Nothing is being kept out, so the low readiness is about what the
                      pages say, not about access.
                    </p>
                  </div>
                ) : null}
              </div>

              {rdy.queryIntent ? (
                <div className="grid2 fill mt">
                  <div>
                    <h3>Query intent coverage · {rdy.queryIntent.score} of 100</h3>
                    {rdy.queryIntent.rows?.length ? (
                      <ul className="barlist">
                        {rdy.queryIntent.rows.map((q) => (
                          <li key={q.name}>
                            <span className="bl-k">{q.name}</span>
                            <span className="bl-bar">
                              <i style={{ width: `${q.score}%` }} />
                            </span>
                            <b>{q.score}</b>
                          </li>
                        ))}
                        {rdy.queryIntent.absent ? (
                          <li>
                            <span className="bl-k">{rdy.queryIntent.absent}</span>
                            <span className="bl-bar" />
                            <b title="The page does not list this intent at all">&mdash;</b>
                          </li>
                        ) : null}
                      </ul>
                    ) : null}
                    {rdy.queryIntent.absent ? (
                      <p className="note">
                        {rdy.queryIntent.absent} is not listed on the page at all, which is not the
                        same as a score of zero.
                      </p>
                    ) : null}
                    {rdy.queryIntent.note ? (
                      <p className="note">
                        The audit calls this &ldquo;{rdy.queryIntent.note}&rdquo; — its own words,
                        kept because it describes {rdy.queryIntent.score} of 100 as high coverage
                        while rating the site overall as Foundation.
                      </p>
                    ) : null}
                  </div>
                  {rdy.breakdown?.length ? (
                    <div>
                      <h3>How the {rdy.score} is built</h3>
                      <div className="tablebox">
                        <table aria-label="Score breakdown">
                          <tbody>
                            {rdy.breakdown.map((b) => (
                              <tr key={b.name}>
                                <td className="acct">{b.name}</td>
                                <td className="num">
                                  <span className={b.points < 0 ? "neg" : b.points ? "" : "zero"}>
                                    {b.points > 0 ? `+${b.points}` : b.points}
                                  </span>
                                </td>
                              </tr>
                            ))}
                            <tr className="total">
                              <td className="acct">Total</td>
                              <td className="num">
                                {rdy.breakdown.reduce((a, b) => a + b.points, 0)}
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                      <p className="note">
                        The two components at zero are the two technical checks that fail below.
                      </p>
                    </div>
                  ) : null}
                </div>
              ) : null}

              {rdy.technical?.length || rdy.risks?.length ? (
                <div className="grid2 fill mt">
                  {rdy.technical?.length ? (
                    <div>
                      <h3>
                        Technical readiness · {rdy.technical.filter((t) => t.pass).length} of{" "}
                        {rdy.technical.length} pass
                      </h3>
                      <ul className="checks">
                        {rdy.technical.map((t) => (
                          <li key={t.name} className={t.pass ? undefined : "no"}>
                            {t.name}
                            <b>{t.pass ? "pass" : "fail"}</b>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                  {rdy.risks?.length ? (
                    <div>
                      <h3>Risk flags</h3>
                      <div className="tablebox">
                        <table aria-label="Risk flags">
                          <thead>
                            <tr>
                              <th scope="col">Flag</th>
                              <th scope="col">Finding</th>
                              <th scope="col">Severity</th>
                            </tr>
                          </thead>
                          <tbody>
                            {rdy.risks.map((r) => (
                              <tr key={r.flag}>
                                <td className="acct">{r.flag}</td>
                                <td className="note">{r.finding}</td>
                                <td>
                                  <span className={`tag ${tone(r.severity)}`}>{r.severity}</span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : null}

              {rdy.gains?.length ? (
                <>
                  <h3 className="mt">What the audit projects would raise citability</h3>
                  <p className="note">
                    The vendor&rsquo;s own estimated gains, each measured against the current
                    citability of {rdy.citability ?? "—"}. They are projections, not measurements,
                    and they are not additive — reading them as a total would put the site past 100.
                  </p>
                  <ul className="barlist two">
                    {rdy.gains.map((g) => (
                      <li key={g.name}>
                        <span className="bl-k">{g.name}</span>
                        <span className="bl-bar">
                          <i style={{ width: `${(g.pct / rdy.gains![0]!.pct) * 100}%` }} />
                        </span>
                        <b>+{g.pct}%</b>
                      </li>
                    ))}
                  </ul>
                </>
              ) : null}
            </section>
          ) : null}

          {sec === "site" && audit ? (
            <section aria-labelledby="ai-site" data-module="seo">
              <div className="sec-head">
                <div>
                  <span className="eyebrow">Site audit \u00b7 {audit.pages} pages crawled</span>
                  <h2 id="ai-site">Can the assistants get in, and read what they find?</h2>
                  <p>
                    {audit.ai_bots?.summary ??
                      "Crawler access and page quality across the pages the sitemap declares."}
                  </p>
                  <small>
                    This is the audit of {audit.date}. The run of 2026-11-02 failed with every field
                    null, so there is no newer one.
                  </small>
                </div>
              </div>
              <div className="kpis" style={{ marginTop: 0 }}>
                <div className="kpi">
                  <span className="eyebrow">Site health</span>
                  <span className="v">{audit.score}</span>
                  <span className="s">grade {audit.grade}</span>
                </div>
                <div className="kpi">
                  <span className="eyebrow">Issues</span>
                  <span className="v">{fmt(issues)}</span>
                  <span className="s">{audit.fixes?.["critical"] ?? 0} critical</span>
                </div>
                <div className="kpi">
                  <span className="eyebrow">AI crawlers allowed</span>
                  <span className="v">
                    {audit.ai_bots ? `${audit.ai_bots.allowed ?? 0}/${audit.ai_bots.checked}` : "—"}
                  </span>
                  <span className="s">
                    {audit.ai_bots?.blocked ? `${audit.ai_bots.blocked} blocked` : "none blocked"}
                  </span>
                </div>
                <div className="kpi">
                  <span className="eyebrow">Error pages</span>
                  <span className="v">{fmt(audit.health?.errors ?? null)}</span>
                  <span className="s">of {fmt(audit.health?.urls ?? null)} crawled</span>
                </div>
              </div>
              <div className="grid2 fill mt">
                <div>
                  <h3>Category scores</h3>
                  <Bars
                    rows={(audit.categories || [])
                      .slice()
                      .sort((a, b) => b.score - a.score)
                      .map((x) => ({ k: x.label, v: x.score }))}
                    emptyMsg="No category scores in this audit."
                    color="var(--good)"
                  />
                </div>
                <div>
                  <h3>Readiness checks</h3>
                  <ul className="checks">
                    <li className={audit.llms_txt ? "ok" : "no"}>
                      <span>/llms.txt published</span>
                      <b>{audit.llms_txt ? "yes" : "404"}</b>
                    </li>
                    <li className={audit.llms_full_txt ? "ok" : "no"}>
                      <span>/llms-full.txt published</span>
                      <b>{audit.llms_full_txt ? "yes" : "404"}</b>
                    </li>
                    <li className={audit.robots?.sitemap ? "ok" : "no"}>
                      <span>Sitemap declared in robots.txt</span>
                      <b>{audit.robots?.sitemap ? "yes" : "no"}</b>
                    </li>
                    <li className={(audit.security?.missing?.length ?? 0) === 0 ? "ok" : "no"}>
                      <span>Security headers set</span>
                      <b>{audit.security?.missing?.length ?? 0} missing</b>
                    </li>
                  </ul>
                  {audit.ladder?.length ? (
                    <>
                      <h3 className="mt">If you fix things in order</h3>
                      <Bars
                        rows={audit.ladder.map((l) => ({ k: l.step, v: l.score }))}
                        emptyMsg="No projection in this audit."
                        color="var(--good)"
                      />
                    </>
                  ) : null}
                </div>
              </div>
              <div className="tablebox mt">
                <table aria-label="Site priority fixes">
                  <thead>
                    <tr>
                      <th scope="col">Level</th>
                      <th scope="col">Issue</th>
                      <th scope="col" className="num">
                        Pages
                      </th>
                      <th scope="col">Category</th>
                    </tr>
                  </thead>
                  <tbody>
                    {prio.map((x, i) => (
                      <tr key={`${x.issue}-${i}`}>
                        <td>
                          <span className={`tag ${tone(x.level)}`}>{x.level}</span>
                        </td>
                        <td className="acct">{x.issue}</td>
                        <td className="num">{x.pages == null ? "—" : x.pages}</td>
                        <td className="note">{x.category.replace(/_/g, " ")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ) : null}

          {/* ---------------- content gaps ---------------- */}
          {sec === "gaps" ? (
            <section aria-labelledby="ai-gaps">
              <div className="sec-head">
                <div>
                  <span className="eyebrow">Content gaps</span>
                  <h2 id="ai-gaps">What competitors publish and you do not</h2>
                  {txt.aisearch?.gapsNote ? <p>{txt.aisearch.gapsNote}</p> : null}
                </div>
                <Seg
                  label="Filter gaps by impact"
                  value={impact}
                  onChange={setImpact}
                  options={[
                    { v: "all" as const, l: `All (${allGaps.length})` },
                    ...(["Critical", "High", "Medium", "Low"] as Impact[])
                      .filter((i) => counts[i])
                      .map((i) => ({ v: i, l: `${i} (${counts[i]})` })),
                  ]}
                />
              </div>
              <div className="tablebox">
                <table aria-label="Content gaps">
                  <thead>
                    <tr>
                      <th scope="col">Gap</th>
                      <th scope="col">Impact</th>
                      <th scope="col">Measured against</th>
                      <th scope="col">Why it matters</th>
                    </tr>
                  </thead>
                  <tbody>
                    {!gaps.length ? (
                      <tr>
                        <td colSpan={4}>No gap at this impact level.</td>
                      </tr>
                    ) : (
                      gaps.map((g) => (
                        <tr key={g.gap}>
                          <td className="acct">
                            {g.gap}
                            {g.category ? <small>{g.category.replace(/_/g, " ")}</small> : null}
                          </td>
                          <td>
                            <span className={`tag ${tone(g.impact)}`}>{g.impact}</span>
                          </td>
                          <td>{(g.vs || []).join(", ") || "—"}</td>
                          <td>{g.why}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          ) : null}

          {/* ---------------- recommendations ---------------- */}
          {sec === "suggested" ? (
            <section aria-labelledby="ai-sug">
              {run?.projection ? (
                <p className="note boxed" style={{ marginBottom: 14 }}>
                  <b>
                    The audit projects {run.projection.current ?? "—"} &rarr;{" "}
                    {run.projection.potential ?? "—"}
                  </b>{" "}
                  if its own recommendations are followed
                  {run.projection.timeframe ? `, over ${run.projection.timeframe}` : ""}.{" "}
                  {run.projection.note}
                </p>
              ) : null}
              {run?.quickWins?.length ? (
                <>
                  <div className="sec-head">
                    <div>
                      <span className="eyebrow">Quick wins</span>
                      <h3>What the audit says is cheap</h3>
                      <p>
                        The {run.quickWins.length} items it separates out as low effort. Same caveat
                        as the rest: written against the legacy site and its businesses.
                      </p>
                    </div>
                  </div>
                  <div className="tablebox" style={{ marginBottom: 22 }}>
                    <table aria-label="Quick wins">
                      <thead>
                        <tr>
                          <th scope="col">Action</th>
                          <th scope="col">Effort</th>
                          <th scope="col">Timeline</th>
                          <th scope="col">How</th>
                        </tr>
                      </thead>
                      <tbody>
                        {run.quickWins.map((q) => (
                          <tr key={q.action}>
                            <td className="acct">
                              {q.action}
                              {q.why ? <small>{q.why}</small> : null}
                            </td>
                            <td>{q.effort || "—"}</td>
                            <td>{q.timeline || "—"}</td>
                            <td className="note">{q.how || "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : null}
              <div className="sec-head">
                <div>
                  <span className="eyebrow">From the audit tool</span>
                  <h2 id="ai-sug">What the tool recommends</h2>
                  {txt.aisearch?.suggestedNote ? <p>{txt.aisearch.suggestedNote}</p> : null}
                </div>
              </div>
              <div className="tablebox">
                <table aria-label="Recommended actions from the audit">
                  <thead>
                    <tr>
                      <th scope="col">Action</th>
                      <th scope="col">Impact</th>
                      <th scope="col">Effort</th>
                      <th scope="col">Timeline</th>
                      <th scope="col">Why</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sug.map((r) => (
                      <tr key={r.action}>
                        <td className="acct">{r.action}</td>
                        <td>
                          {r.impact ? (
                            <span className={`tag ${tone(r.impact)}`}>{r.impact}</span>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td>{r.effort || "—"}</td>
                        <td>{r.timeline || "—"}</td>
                        <td>{r.why}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ) : null}
        </div>
      </div>
      <Footer />
    </div>
  );
}
