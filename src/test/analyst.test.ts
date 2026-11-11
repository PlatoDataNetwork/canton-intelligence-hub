/**
 * The analyst console's server side.
 *
 * Two things matter here and neither is reachable from the page: that the Lovable AI Gateway is
 * addressed correctly when a key exists, and that nothing is invented when one does not. The console
 * is gated, so "it renders" proves only the gate.
 */
import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  getAiGatewayKey,
  hasAiGatewayAccess,
  resolveAiGatewayTransport,
} from "@/analyst/ai-gateway.server";
import { splitFollowups } from "@/analyst/synthesize.server";
import { buildGround } from "@/analyst/context";
import { isArticle, isFiller, parseYou, questionQuery } from "@/analyst/websearch";
import { AREAS, PROMPTS, byArea, pickPrompts } from "@/analyst/prompts";
import snapshot from "@/dashboard.data.json";
import type { Data } from "@/dash/types";

/** resolveAiGatewayTransport reads process.env, so each case sets and restores it. */
function withEnv<T>(vars: Record<string, string | undefined>, fn: () => T): T {
  const prev: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(vars)) {
    prev[k] = process.env[k];
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  try {
    return fn();
  } finally {
    for (const [k, v] of Object.entries(prev)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}

const NO_KEYS = {
  LOVABLE_API_KEY: undefined,
  LOVABLE_AI_GATEWAY_KEY: undefined,
  INFINITI: undefined,
  infiniti: undefined,
  AI_PROXY_URL: undefined,
  AI_PROXY_SECRET: undefined,
};

describe("the Lovable AI Gateway", () => {
  it("is unconfigured when no key and no proxy are set", () => {
    withEnv(NO_KEYS, () => {
      expect(getAiGatewayKey()).toBe("");
      expect(resolveAiGatewayTransport()).toBeNull();
      expect(hasAiGatewayAccess()).toBe(false);
    });
  });

  it("addresses the gateway with the Lovable key header, not a provider key", () => {
    withEnv({ ...NO_KEYS, LOVABLE_API_KEY: "lk-test" }, () => {
      const t = resolveAiGatewayTransport();
      expect(t).not.toBeNull();
      expect(t!.baseURL).toBe("https://ai.gateway.lovable.dev/v1");
      expect(t!.headers["Lovable-API-Key"]).toBe("lk-test");
      // The gateway identifies the calling SDK; infiniti-terminal sends the same value.
      expect(t!.headers["X-Lovable-AIG-SDK"]).toBe("vercel-ai-sdk");
      // No provider key is ever sent from here.
      expect(JSON.stringify(t!.headers)).not.toMatch(/authorization|x-api-key/i);
    });
  });

  it("accepts the other names this fleet has used for the same key", () => {
    for (const name of ["LOVABLE_AI_GATEWAY_KEY", "INFINITI", "infiniti"])
      withEnv({ ...NO_KEYS, [name]: "lk-alt" }, () =>
        expect(resolveAiGatewayTransport()?.headers["Lovable-API-Key"]).toBe("lk-alt"),
      );
  });

  it("falls back to the ai-proxy when there is no key of its own", () => {
    withEnv(
      { ...NO_KEYS, AI_PROXY_URL: "https://proxy.example.test/", AI_PROXY_SECRET: "s3cret" },
      () => {
        const t = resolveAiGatewayTransport();
        // The trailing slash is dropped, or every URL would carry a double slash.
        expect(t!.baseURL).toBe("https://proxy.example.test/v1");
        expect(t!.headers["X-AI-Proxy-Secret"]).toBe("s3cret");
      },
    );
  });

  it("needs both halves of the proxy, not one", () => {
    withEnv({ ...NO_KEYS, AI_PROXY_URL: "https://proxy.example.test" }, () =>
      expect(resolveAiGatewayTransport()).toBeNull(),
    );
    withEnv({ ...NO_KEYS, AI_PROXY_SECRET: "s3cret" }, () =>
      expect(resolveAiGatewayTransport()).toBeNull(),
    );
  });

  it("prefers a direct key over the proxy", () => {
    withEnv(
      {
        ...NO_KEYS,
        LOVABLE_API_KEY: "lk-test",
        AI_PROXY_URL: "https://proxy.example.test",
        AI_PROXY_SECRET: "s3cret",
      },
      () => expect(resolveAiGatewayTransport()!.baseURL).toContain("gateway.lovable.dev"),
    );
  });
});

describe("the analyst's reply format", () => {
  it("splits the three follow-ups off the end", () => {
    const { markdown, followups } = splitFollowups(
      "Closing cash is set by redemptions [1].\n\n---\nQ: What happens at maximum redemptions?\nQ: When is the deadline?\nQ: Who decides?",
    );
    expect(markdown).toBe("Closing cash is set by redemptions [1].");
    expect(followups).toHaveLength(3);
    expect(followups[0]).toBe("What happens at maximum redemptions?");
  });

  it("keeps the whole reply when the model omits them", () => {
    const { markdown, followups } = splitFollowups("A plain answer with no tail.");
    expect(markdown).toBe("A plain answer with no tail.");
    expect(followups).toEqual([]);
  });

  it("does not mistake a horizontal rule in the body for the follow-up marker", () => {
    const { markdown, followups } = splitFollowups("One.\n\n---\n\nTwo, still the answer.");
    expect(followups).toEqual([]);
    expect(markdown).toContain("Two, still the answer.");
  });
});

describe("the grounding pack", () => {
  const ground = buildGround(
    snapshot as unknown as Data,
    "FG Communities Holdings",
    "FGC",
    "November 9, 2026",
  );

  it("is built from the dashboard's own dataset, so it cannot drift from the page", () => {
    // Twenty: the capital block's nineteen filed figures plus the reported share count. The net-loss
    // line dedupes against the capital row of the same name, which is the dedupe doing its job.
    expect(ground.facts.length).toBeGreaterThanOrEqual(20);
    expect(ground.markdown).toContain("FG Communities Holdings");
    // Figures the capital block leads with must reach the model: cash at the last balance sheet
    // date, and the share count every per-share figure divides by.
    expect(ground.markdown).toContain("$35.1M");
    expect(ground.markdown).toContain("4,575,300");
  });

  it("carries the basis tags, which is what stops a derived figure reading as a filed one", () => {
    expect(ground.markdown).toMatch(/\[R\]/);
    expect(ground.markdown).toContain("Never quote an E or D figure");
    // Every figure in this dashboard's pack is reported in a filing, so R is the only tag that
    // appears. That is asserted rather than assumed: if a derived or estimated figure is ever added
    // to the pack without its own tag, it would read as filed, and this is what catches it.
    const tagged = ground.facts.filter((f) => f.basis);
    expect(tagged.length).toBeGreaterThanOrEqual(20);
    expect(tagged.every((f) => f.basis === "R")).toBe(true);
    expect(ground.markdown).not.toMatch(/\[E\]/);
  });

  it("fills every section this dashboard can fill, named one by one", () => {
    // Aggregate size is not enough. MVIS shipped a grounding pack that was empty because the walk
    // read a collection it did not have, and a test that only asked whether the pack was large
    // stayed green. Each section is asserted by its own heading, so one going silently missing is
    // a red test rather than an answer written from the system prompt alone.
    for (const section of [
      "## Key figures",
      "## Market",
      "## Peers",
      "## Risk register",
      "## Timeline",
      "## Digital footprint",
    ])
      expect(ground.markdown, `missing section: ${section}`).toContain(section);

    // And the two this dashboard genuinely cannot fill. They are absent because FGC's contract has
    // no `deepdive` collection, not because a walk broke: if either ever appears, the no-op walks in
    // context.ts have been restored and the comment there is out of date.
    expect(ground.markdown).not.toContain("## Red flags");
    expect(ground.markdown).not.toContain("## Tables");
  });

  it("names its sources so the model can cite them by number", () => {
    expect(ground.sources.length).toBeGreaterThan(3);
    expect(ground.sources[0]!.title).toMatch(/10-Q/);
  });
});

describe("you.com result filtering", () => {
  it("drops quote and ticker pages, which are not articles", () => {
    expect(isArticle("https://finance.example.com/quote/FGC")).toBe(false);
    expect(isArticle("https://example.com/news/")).toBe(false);
    expect(isArticle("https://example.com/2026/11/elroy-air-vote")).toBe(true);
  });

  it("drops the automated fund-holdings posts", () => {
    expect(isFiller("Shares of FGC Acquired by Example Capital LLC")).toBe(true);
    expect(isFiller("Example Fund Makes New Investment in FG Communities Holdings")).toBe(true);
    expect(isFiller("FG Communities Holdings sets shareholder vote for November 30")).toBe(false);
  });

  it("keeps at most two results per site, so one network cannot take the list", () => {
    const item = (host: string, n: number) => ({
      url: `https://${host}/2026/11/story-${n}`,
      title: `FG Communities Holdings story ${n}`,
      description: "…",
    });
    const hits = parseYou({
      results: {
        news: [1, 2, 3, 4].map((n) => item("syndicate.example.com", n)),
        web: [5].map((n) => item("other.example.com", n)),
      },
    });
    expect(hits.filter((h) => h.host === "syndicate.example.com")).toHaveLength(2);
    expect(hits.some((h) => h.host === "other.example.com")).toBe(true);
  });

  it("scopes a question to the company without repeating a name already in it", () => {
    expect(questionQuery("What sets closing cash?", "FG Communities Holdings", "FGC")).toBe(
      "What sets closing cash? FG Communities Holdings FGC",
    );
    expect(
      questionQuery("Is FG Communities Holdings listed?", "FG Communities Holdings", "FGC"),
    ).toBe("Is FG Communities Holdings listed?");
  });
});

describe("the prompt set", () => {
  it("covers every research area with enough prompts to fill and refill the grid", () => {
    for (const a of AREAS) expect(byArea(a.key).length).toBeGreaterThanOrEqual(9);
  });

  it("gives the grid nine distinct prompts, and different ones when regenerated", () => {
    const first = pickPrompts("financials", 0);
    const second = pickPrompts("financials", 1);
    expect(first).toHaveLength(9);
    expect(new Set(first.map((p) => p.q)).size).toBe(9);
    expect(first.map((p) => p.q)).not.toEqual(second.map((p) => p.q));
  });

  it("is deterministic, so a reload does not silently change the page", () => {
    expect(pickPrompts("valuation", 2)).toEqual(pickPrompts("valuation", 2));
  });

  it("asks rather than asserts", () => {
    // A prompt either ends in a question mark or opens with a request verb ("Compare…", "Rank…").
    // Both ask; what must never appear is a prompt that states the conclusion it wants back, because
    // the card would then be the answer and the analyst would only be agreeing with it.
    // The verb need not open the prompt — most carry a sentence of context first ("FY2025's net
    // loss was $155.6M … Explain the difference"), so the request is matched at any sentence start.
    const ASKS =
      /(^|\. )(analyse|analyze|assess|build|compare|explain|map|rank|separate|spot-check|test|walk)\b/i;
    for (const p of PROMPTS) {
      const q = p.q.trim();
      expect(q.endsWith("?") || ASKS.test(q), `not a question: ${q}`).toBe(true);
    }
  });

  it("never states the conclusion it wants back", () => {
    // "X is overvalued, explain why" would make the card the answer. A prompt may carry a figure, but
    // not a verdict.
    const VERDICT =
      /\b(is|are) (clearly|obviously|certainly|definitely) \w+|\b(overvalued|undervalued|a scam|doomed|a bargain|guaranteed)\b/i;
    for (const p of PROMPTS) expect(VERDICT.test(p.q), `states a verdict: ${p.q}`).toBe(false);
  });

  it("belongs to a declared area, so no prompt is unreachable from the pills", () => {
    const keys = new Set(AREAS.map((a) => a.key));
    for (const p of PROMPTS) expect(keys.has(p.area)).toBe(true);
  });
});

describe("the console's stylesheet", () => {
  const css = readFileSync(path.resolve(__dirname, "../analyst/analyst.css"), "utf8");

  it("never floats a bare translucent tint over scrolling content", () => {
    // --surface and --surface-2 are 2-3% tints that assume an opaque page beneath them. That holds
    // for a card sitting on the page and fails for anything fixed or sticky over scrolling content,
    // where page text composites straight through. Two separate instances of this shipped - the
    // composer and the panel handle - so assert the shape rather than the two elements.
    // --glass is exempt: it is a 72-80% scrim that pairs with backdrop-filter, and is deliberate.
    // .an-panel is the one real exception: it is sticky, but it is its own grid column beside
    // .an-main rather than an overlay on it, so no content ever passes under it. Exempted by name so
    // a future floating element cannot inherit the exemption by accident.
    const EXEMPT = /^\.an-panel$/;
    const bare = css.replace(/\/\*[\s\S]*?\*\//g, "");
    const rules = bare.match(/[^{}]+\{[^}]*\}/g) ?? [];
    const floating = rules.filter((r) => /position: *(fixed|sticky)/.test(r));
    expect(floating.length).toBeGreaterThan(2);
    const offenders = floating
      .filter((r) => /background: *var\(--surface/.test(r))
      .map((r) => r.split("{")[0]!.trim())
      .filter((sel) => !EXEMPT.test(sel));
    expect(offenders, `bare tint on a floating element: ${offenders.join(", ")}`).toEqual([]);

    // The handle's own hover state is floating too, though the rule does not repeat `position`.
    const hover = css.match(/\.an-tab:hover \{[^}]*\}/)?.[0] ?? "";
    expect(hover).toBeTruthy();
    expect(hover).not.toMatch(/background: *var\(--surface/);
  });

  it("gives the sticky composer an opaque background", () => {
    // --surface is rgba(255,255,255,.035) on dark and rgba(0,0,0,.022) on light: a tint meant to sit
    // on an opaque page. The composer is sticky over scrolling cards, so a bare token let card text
    // read straight through the input at every width (MVIS, 2026-11-09). The pills and the turn cards
    // keep the bare token on purpose - they scroll with the page rather than floating over it.
    const rule = css.match(/\.an-composer form \{[^}]*\}/)?.[0] ?? "";
    expect(rule).toBeTruthy();
    const background = rule.match(/background:([^;]*);/)?.[1]?.trim() ?? "";
    expect(background).not.toBe("var(--surface)");
    expect(background).toContain("var(--bg)");
  });

  it("keeps the fixed panel handle clear of answer text", () => {
    // The handle is fixed over the scrolling page with a bare --surface tint - the composer's shape.
    // It is not a bug, but only because of three numbers that live in three different rules: the
    // handle's width, the floor of the content gutter, and the turn card's side padding. Measured at
    // 1024px (the narrowest width it renders at): the card reaches 14px under the handle and text
    // clears it by 9px. Assert the arithmetic, so widening the handle or trimming either of the other
    // two fails here rather than silently printing text under an almost-transparent button.
    const num = (re: RegExp) => Number(css.match(re)?.[1]);
    const handleWidth = num(/\.an-tab \{[^}]*?width: (\d+)px/s);
    const gutterFloor = num(/--gl: max\((\d+)px/);
    const cardPadding = num(/\.an-turn \{[^}]*?padding: \d+px (\d+)px/s);
    expect([handleWidth, gutterFloor, cardPadding].every(Number.isFinite)).toBe(true);
    expect(handleWidth - gutterFloor).toBeLessThan(cardPadding);

    // And it is hidden below 1024px, so there is no narrow-viewport case to reason about.
    const narrow = css.match(/@media \(max-width: 1023px\) \{[\s\S]*?\n\}/)?.[0] ?? "";
    expect(narrow).toMatch(/\.an-tab[^;]*display: none/);
  });
});
