import { describe, expect, it } from "vitest";

import { DATASETS } from "./datasets";

/**
 * Named in the answer text and cited as a source are two independent signals. A positional `hit`
 * array can carry only one of them, and it encodes which engine a flag belongs to by array index,
 * so a reordered export silently relabels every mark. `prompts[].runs` carries both signals and
 * names its engine; `mix` carries the vendor's own totals over them.
 *
 * These checks are the contract between the three, for whichever dataset the dashboard is built on.
 * A run with no `runs` predates the two-signal export and is skipped rather than failed.
 */
describe("prompt signals: named and cited are independent, and the totals agree", () => {
  for (const [key, set] of Object.entries(DATASETS)) {
    for (const run of set.data.geo ?? []) {
      const withRuns = run.prompts.filter((p) => p.runs?.length);
      if (!withRuns.length) continue;

      it(`${key}/${run.id}: every run names an engine the run declares`, () => {
        const declared = new Set(run.engines.map((e) => e.name));
        for (const p of withRuns)
          for (const r of p.runs!)
            expect(declared, `prompt "${p.prompt}" names engine "${r.engine}"`).toContain(r.engine);
      });

      it(`${key}/${run.id}: no prompt reports an engine twice`, () => {
        for (const p of withRuns) {
          const names = p.runs!.map((r) => r.engine);
          expect(new Set(names).size, `prompt "${p.prompt}"`).toBe(names.length);
        }
      });

      const mix = run.mix;
      if (!mix) continue;

      it(`${key}/${run.id}: mix matches the runs it is counted from`, () => {
        const all = withRuns.flatMap((p) => p.runs!);
        const both = all.filter((r) => r.named && r.cited).length;
        const named = all.filter((r) => r.named && !r.cited).length;
        const cited = all.filter((r) => !r.named && r.cited).length;
        expect({
          runs: all.length,
          prompts: withRuns.length,
          namedCited: both,
          namedNotCited: named,
          citedNotNamed: cited,
          neither: all.length - both - named - cited,
        }).toEqual({
          runs: mix.runs,
          prompts: mix.prompts,
          namedCited: mix.namedCited,
          namedNotCited: mix.namedNotCited,
          citedNotNamed: mix.citedNotNamed,
          neither: mix.neither,
        });
      });

      it(`${key}/${run.id}: the four states partition every run`, () => {
        expect(mix.namedCited + mix.namedNotCited + mix.citedNotNamed + mix.neither).toBe(mix.runs);
        expect(mix.prompts * mix.engines).toBe(mix.runs);
      });

      it(`${key}/${run.id}: the two rates are over runs, and are not the same count`, () => {
        const rate = (n: number) => Math.round((n / mix.runs) * 1000) / 10;
        expect(mix.mentionRatePct).toBe(rate(mix.namedCited + mix.namedNotCited));
        expect(mix.citationRatePct).toBe(rate(mix.namedCited + mix.citedNotNamed));
      });

      it(`${key}/${run.id}: a named count is never read off the citation signal`, () => {
        // The headline `mentions` is how many answers named the company. It must agree with the
        // named half of the mix, never with the cited half: the two differ, and conflating them is
        // the whole reason this file exists.
        if (run.mentions != null) expect(run.mentions).toBe(mix.namedCited + mix.namedNotCited);
      });
    }
  }
});
