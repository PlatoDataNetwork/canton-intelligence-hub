/* The data contract. One zod schema per collection; the TypeScript types in types.ts are inferred from
   these, and src/test/datasets.test.ts validates every example dataset against them. Every collection is
   a list of documents with an `id`; in Lovable Cloud each document is one row of public.dashboard_docs
   (collection, id, data). Field-by-field notes and where to source them: docs/data-contract.md.

   1.3.0: a superset of everything COPR, SNES and QUCY hold. zod strips unknown keys silently, so
   src/test/contract-loss.test.ts walks the real snapshots and fails on any key this file would drop, and
   on any value the legacy mapping (src/dash/legacy.ts) would lose. Every field added for one dashboard is
   optional and named for what it is, not for one company's file (financials.cash + cashAsOf, never
   cash_jun30). */
import { z } from "zod";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}/, "YYYY-MM-DD");
const url = z.string().nullable().optional();
const n = z.number().nullable().optional();
/** Legacy documents folded into this one by fromLegacy (src/dash/legacy.ts): their ids and stamps. */
const merged = z
  .array(
    z.object({
      id: z.string(),
      updated: z.string().optional(),
      year: z.string().optional(),
      source: z.string().optional(),
    }),
  )
  .optional();

/** Every document: its id, the time it was last written (ISO), and any legacy docs folded into it. */
const doc = { id: z.string().min(1), updated: z.string().optional(), merged };
const scoped = { ...doc, campaign: z.string().optional() };

export const CampaignSchema = z.object({
  ...doc,
  current: z.boolean().optional(),
  date: date.optional(),
  end: date.optional(),
  name: z.string(),
  short: z.string().optional(),
  kicker: z.string().optional(),
  headline: z.string().optional(),
  headlineTail: z.string().optional(),
  summary: z.string().optional(),
  status: z.string().optional(),
  statusLabel: z.string().optional(),
  wire: z.string().optional(),
  partner: z.string().optional(),
  url: url,
  urlLabel: z.string().optional(),
  /* Release desk (SNES). A campaign that is one press release carries its text, facts and embargo. */
  /** "release" for a single-release campaign; a program has none. */
  type: z.string().optional(),
  /** Tab label override: "Oct 15 · 8:00 AM ET". */
  dateLabel: z.string().optional(),
  dateline: z.string().optional(),
  releaseHeadline: z.string().optional(),
  subhead: z.string().optional(),
  /** Draft status line: "Draft v7 · last edited by …". */
  version: z.string().optional(),
  /** What comes after this release. */
  next: z.string().optional(),
  /** ISO time the release may go public; the desk counts down to it. */
  embargo: z.string().optional(),
  /** Hero pill once the embargo has lifted. */
  liveLabel: z.string().optional(),
  facts: z.array(z.object({ v: z.string(), d: z.string() })).optional(),
  quotes: z.array(z.object({ text: z.string(), by: z.string() })).optional(),
  /** Release paragraphs, in order. */
  body: z.array(z.string()).optional(),
  /** Pre-publication review notes: tag, text, tone (good | warn | bad). */
  review: z.array(z.object({ tag: z.string(), text: z.string(), tone: z.string() })).optional(),
});

export const WeekSchema = z.object({
  ...scoped,
  n: z.number().int(),
  start: date,
  end: date,
  theme: z.string().optional(),
  line: z.string().optional(),
  goal: z.string().optional(),
  hero: z.string().optional(),
  investor: z.string().optional(),
  kpi: z.string().optional(),
  anchors: z.array(z.string()).optional(),
  /** The daily series running through this week: [{ label: "9:00 AM ET · The story", theme: "Who we are" }]. */
  tracks: z.array(z.object({ label: z.string(), theme: z.string() })).optional(),
  mix: z.record(z.number()).optional(),
});

export const CalEventSchema = z.object({
  ...scoped,
  date,
  end: date.optional(),
  kind: z.string(),
  title: z.string().optional(),
  detail: z.string().optional(),
  url: url,
  tbc: z.boolean().optional(),
});

export const PostSchema = z.object({
  ...scoped,
  week: z.number().int().optional(),
  date: date.optional(),
  platform: z.string().optional(),
  account: z.string().optional(),
  item: z.string().optional(),
  library: z.string().optional(),
  paid: z.boolean().optional(),
  status: z.string().optional(),
  url: url,
  views: n,
  likes: n,
  reposts: n,
  replies: n,
  clicks: n,
  engagements: n,
  updated: z.string().optional(),
});

export const BacklinkSchema = z.object({
  ...scoped,
  date: date.optional(),
  outlet: z.string().optional(),
  domain: z.string().optional(),
  url: url,
  type: z.string().optional(),
  note: z.string().optional(),
  status: z.string().optional(),
  sponsored: z.boolean().optional(),
  /** Domain authority (0–100) of the linking site, when a tool reports it (old SNES). */
  da: z.number().optional(),
});

export const LibraryItemSchema = z.object({
  ...scoped,
  week: z.number().int().optional(),
  when: z.string().optional(),
  order: z.number().optional(),
  title: z.string().optional(),
  copy: z.string().optional(),
  /** Different copy per platform: [{ label: "X", copy: "..." }, { label: "LinkedIn", copy: "..." }].
      Each gets its own copy button; `copy` stays the fallback for anything reading one text. */
  versions: z.array(z.object({ label: z.string(), copy: z.string() })).optional(),
  /** The card or poster frame that runs with the post, in this dashboard's public/. */
  image: z.string().optional(),
  flags: z.array(z.string()).optional(),
  pillar: z.string().optional(),
  platforms: z.union([z.array(z.string()), z.string()]).optional(),
  source: z.string().optional(),
  status: z.string().optional(),
});

export const MetricSchema = z.object({
  ...scoped,
  date,
  metric: z.string(),
  account: z.string().optional(),
  /** The platform of `account` ("Instagram", "TikTok"). Needed whenever two channels share a handle, which
      is ordinary: a metric without it is attributed only to a handle no other channel uses. */
  platform: z.string().optional(),
  value: z.union([z.number(), z.string()]).nullable(),
  /**
   * How this reading was obtained. "public": anyone looking at the profile sees it. "restricted": it
   * needed an account or a private dashboard, so a reader cannot re-derive it. It sits on the reading
   * and not the channel because it describes an act, not an account: the same account can be read both
   * ways on different dates, and a figure a reader cannot check must say so where it is shown.
   */
  basis: z.enum(["public", "restricted"]).optional(),
  source: z.string().optional(),
  updated: z.string().optional(),
});

export const ChannelSchema = z.object({
  ...doc,
  account: z.string(),
  platform: z.string().optional(),
  role: z.string().optional(),
  note: z.string().optional(),
  cadence: z.string().optional(),
  followers: n,
  order: z.number().optional(),
  scheduler: z.string().optional(),
  url: url,
  verified: z.string().optional(),
  /** Date of the `followers` reading (SNES). */
  followersDate: date.optional(),
  /**
   * A thumbnail for the channel presence grid: a path under public/ or an https URL, gated by
   * publicHref like placements[].shot. Only worth setting when the picture is the artefact — a post or
   * an ad. A screenshot of a profile page tells a reader nothing the platform mark and the number do
   * not, so channels without one render a letter mark instead, and that is the normal case.
   */
  shot: z.string().optional(),
});

/** Daily bar: [date, open, high, low, close, volume]. */
export const BarSchema = z.tuple([
  date,
  z.number(),
  z.number(),
  z.number(),
  z.number(),
  z.number(),
]);

export const QuoteSchema = z.object({
  price: z.number(),
  /** "intraday" (delayed live quote) or "eod" (end-of-day snapshot). */
  mode: z.enum(["intraday", "eod"]),
  time: z.string(),
  change: z.number().optional(),
  bid: z.number().optional(),
  ask: z.number().optional(),
  session: z.string().optional(),
  /** The feed's own last-trade text, "Oct 15, 2026 7:04 AM ET" (QUCY). */
  lastTrade: z.string().optional(),
  /** Free-text source list for the quote (QUCY). */
  sources: z.string().optional(),
});

export const MarketSchema = z.object({
  ...doc,
  name: z.string().optional(),
  symbol: z.string().optional(),
  /** self, peer or benchmark: what this series is to the company (optional; config also says). */
  role: z.enum(["self", "peer", "benchmark"]).optional(),
  source: z.string().optional(),
  rows: z.array(BarSchema),
  last: z.number().optional(),
  asof: z.string().optional(),
  currency: z.string().optional(),
  exchange: z.string().optional(),
  /** Latest quote, when a feed is refreshed more often than the daily bars. */
  quote: QuoteSchema.optional(),
});

export const IntelEventSchema = z.object({
  ...scoped,
  date,
  title: z.string(),
  type: z.string(),
  session: z.enum(["pre", "post"]).optional(),
  ref: z.number().optional(),
  note: z.string().optional(),
  url: url,
  /** First trading session the event can move, when known (QUCY releases and capital events). */
  day0: date.optional(),
  /** Issuer era for renamed companies: "Mainz Biomed", "Quantum Cyber" (QUCY). */
  era: z.string().optional(),
  /** Release category: product, orders, capital, legal, people, policy, events, corporate (QUCY). */
  cat: z.string().optional(),
  /** Capital-event kind: offering, shelf, insider, listing, financing, governance, corporate (QUCY). */
  kind: z.string().optional(),
  detail: z.string().optional(),
  source: z.string().optional(),
});

export const StockTwitsMessageSchema = z.object({
  date,
  /** The author's follower count. Optional: only the StockTwits JSON API carries it, and that sits behind
      a bot challenge; the public symbol page gives date, user, text and likes (Martı). */
  followers: z.number().optional(),
  kind: z.string(),
  likes: z.number(),
  text: z.string(),
  url: z.string().optional(),
  user: z.string(),
  /** Time of day, "13:28" (SNES). */
  ts: z.string().optional(),
  /** Promotional post (SNES). */
  promo: z.boolean().optional(),
});

/** StockTwits: the message stream, dated watcher readings, and daily counts (QUCY). */
export const SocialSchema = z.object({
  ...doc,
  asof: z.string().optional(),
  listedAs: z.string().optional(),
  source: z.string().optional(),
  symbol: z.string().optional(),
  title: z.string().optional(),
  messages: z.array(StockTwitsMessageSchema).optional(),
  watchers: z
    .array(z.object({ date, value: z.number(), source: z.string().optional() }))
    .optional(),
  /** Messages per day, with distinct users and bullish / bearish tags (QUCY). */
  daily: z
    .array(
      z.object({
        date,
        msgs: z.number(),
        users: z.number().optional(),
        bull: z.number().optional(),
        bear: z.number().optional(),
      }),
    )
    .optional(),
});

/** [strike, shares] or [strike, shares, label]. */
const dilutive = z.array(z.tuple([z.number(), z.number()]).rest(z.string()));

/** Market metadata: one document, id "meta". */
export const IntelMetaSchema = z.object({
  ...doc,
  asof: z.string().optional(),
  calendar: z
    .array(
      z.object({
        date,
        kind: z.string(),
        title: z.string(),
        tbc: z.boolean().optional(),
        done: z.boolean().optional(),
      }),
    )
    .optional(),
  float: z.number().optional(),
  /** Date of the float figure; floatSrc says whether it is sourced or derived. */
  floatAsOf: date.optional(),
  floatSrc: z.string().optional(),
  insiderPct: z.number().optional(),
  instPct: z.number().optional(),
  notes: z.array(z.string()).optional(),
  offerPrice: z.number().optional(),
  options: dilutive.optional(),
  warrants: dilutive.optional(),
  /** Other shares that can come: preferred conversions, ATM capacity, plan reserve. */
  supply: z
    .array(
      z.object({
        label: z.string(),
        shares: z.number(),
        note: z.string().optional(),
        /** Who holds it, e.g. "David Lazar (CEO)". */
        holder: z.string().optional(),
      }),
    )
    .optional(),
  /** "Capital at a glance": label, value, source. */
  /** [label, value, source] or [label, value, source, asOf]. asOf dates a figure that is right but not
      current: MVIS's note balance "as of Jul 7, 2026", the last dated balance filed. The date is the whole
      story there, so it is shown, not folded into the source text. */
  capital: z
    .array(
      z.union([
        z.tuple([z.string(), z.string(), z.string()]),
        z.tuple([z.string(), z.string(), z.string(), z.string()]),
      ]),
    )
    .optional(),
  ownSrc: z.string().optional(),
  sharesBasic: z.number().optional(),
  sharesBasicSrc: z.string().optional(),
  /** Short interest (shares held short, bi-monthly). */
  short: z
    .array(
      z.object({
        date,
        shares: z.number(),
        dtc: z.number().optional(),
        src: z.string().optional(),
      }),
    )
    .optional(),
  /** Daily short-sale volume (FINRA Reg SHO): not short interest (QUCY). */
  shortVolume: z.array(z.object({ date, short: z.number(), total: z.number() })).optional(),
  shortVolumeSrc: z.string().optional(),
  sources: z.array(z.string()).optional(),
  warrantSrc: z.string().optional(),
  /** Reference-line label from the data, e.g. "$1 Nasdaq minimum" (SNES); overrides config. */
  refLabel: z.string().optional(),
  source: z.string().optional(),
  /** Where and when a legacy export was taken (QUCY artifact export). */
  exportedFrom: z.string().optional(),
  exportedAt: z.string().optional(),
  /** At-the-market program (QUCY). Shares at today's price are computed, not stored. */
  atm: z
    .object({
      agent: z.string().optional(),
      fee: z.number().optional(),
      capUsd: z.number().optional(),
      /** The filing's own assumed price and share count. */
      assumedPx: z.number().optional(),
      assumedShares: z.number().optional(),
    })
    .optional(),
  /** Latest reported financials, in dollars (QUCY). */
  financials: z
    .object({
      cash: z.number().optional(),
      cashAsOf: date.optional(),
      /** Debt (notes, loans), with the date of that balance: often older than the cash date. */
      debt: z.number().optional(),
      debtAsOf: date.optional(),
      netLoss: z.number().optional(),
      revenue: z.number().optional(),
      /** Period of netLoss and revenue: "H1 2026". */
      period: z.string().optional(),
      accDeficit: z.number().optional(),
      /** Net tangible book value per share. */
      ntbvPs: z.number().optional(),
      ntbvPsBasis: z.string().optional(),
      /** Unit of every amount here; amounts are plain numbers, never formatted strings. */
      currency: z.string().optional(),
      source: z.string().optional(),
      asOf: date.optional(),
    })
    .optional(),
});

/* ---------- modules added by the template ---------- */

/** One AI-visibility audit run: the same prompts asked of several answer engines. */
export const GeoRunSchema = z.object({
  ...doc,
  date,
  label: z.string().optional(),
  source: z.string().optional(),
  /** 0–100 visibility score. */
  score: z.number().min(0).max(100),
  /** Score of the first run, for the gauge marker. */
  baseline: z.number().optional(),
  mentions: z.number(),
  answers: z.number(),
  /** How answers describe the company, as a label: "neutral", "positive". */
  sentiment: z.string().optional(),
  /** The same as a 0–100 score, when the tool reports one (SNES 57, QUCY 51). */
  sentimentScore: z.number().optional(),
  campaign: z.string().optional(),
  /** Audit tool: "Botric GEO Agent", "GEO agent · 25 prompts × 5 engines". */
  tool: z.string().optional(),
  grade: z.string().optional(),
  /** % of answers naming the company, when the tool reports it directly. */
  mention_rate: z.number().optional(),
  citations: z.number().optional(),
  target_citations: z.number().optional(),
  /** One row per engine; the per-engine numbers a tool reports sit on the row. */
  engines: z
    .array(
      z.object({
        name: z.string(),
        score: z.number(),
        /** Prompts that name the company / all prompts. */
        named: z.number(),
        total: z.number(),
        /** The tool's own key, e.g. "google_ai_overview". */
        key: z.string().optional(),
        /** % of answers naming the company. */
        rate: z.number().optional(),
        /** Answers that name the company, as the tool counts them. */
        mentioned: z.number().optional(),
        /** Citations of the company's own site. */
        cited: z.number().optional(),
        citations: z.number().optional(),
        target_citations: z.number().optional(),
        /** Why this engine's numbers are partial or not comparable: "one engine reached; not comparable
            with a five-engine run", "rate-limited after 3 of 14" (MVIS, Martı). Shown on the page. */
        note: z.string().optional(),
      }),
    )
    .min(1),
  prompts: z
    .array(
      z.object({
        id: z.string().optional(),
        prompt: z.string(),
        /** Intent: general, comparison, commercial, branded… (SNES and QUCY use the same set). */
        type: z.string(),
        /** Names the company in the prompt. Missing means type === "branded". */
        branded: z.boolean().optional(),
        topic: z.string().optional(),
        /** One flag per engine, in the order of `engines`. null: the engine gave no AI answer at all
            (Google shows no AI Overview for some queries), which is not the same as answering without
            naming the company. null answers are left out of every count. */
        hit: z.array(z.boolean().nullable()),
        /**
         * Per engine, named in the answer text and cited as a source: two independent signals the
         * vendor never collapses into one "mentioned" count, and which `hit` cannot carry. Each row
         * names its engine, so nothing here depends on array position the way `hit` does.
         */
        runs: z
          .array(z.object({ engine: z.string(), named: z.boolean(), cited: z.boolean() }))
          .optional(),
        /** The vendor's own category for the prompt: Branded, General, Comparison, Commercial. */
        category: z.string().optional(),
        /** This prompt's own sentiment reading. Named `tone` because `sentiment` is already SNES's
            per-engine array below. */
        tone: z.object({ final: z.string(), score: z.number() }).optional(),
        /** How many competitors the answers named on this prompt, which exceeds the names carried. */
        rivalCount: z.number().optional(),
        rivals: z.array(z.string()),
        /** Per-engine sentiment, same order as hit (SNES). */
        sentiment: z.array(z.string()).optional(),
      }),
    )
    .min(1),
  competitors: z.array(
    z.object({
      name: z.string(),
      score: z.number(),
      domain: z.string().optional(),
      /** % of answers naming this competitor. */
      rate: z.number().optional(),
      type: z.string().nullable().optional(),
      /** Answers naming this brand, as the tool counts them. */
      mentions: z.number().optional(),
      /** The run's own subject, where the benchmark includes it as a row. */
      self: z.boolean().optional(),
      /**
       * Share of all mentions counted across the brands in the run. Derived, not exported: state the
       * denominator in `citations.note` or the section copy, because a share with an unstated
       * denominator is a real number under an unverifiable label.
       */
      sov: z.number().optional(),
      /** Mention rate per engine, so a brand strong on one model and absent on another shows it. */
      perModel: z
        .array(
          z.object({
            engine: z.string(),
            mentioned: z.number(),
            of: z.number(),
            ratePct: z.number().optional(),
          }),
        )
        .optional(),
      /** The vendor's own gap against the run's subject. Absent on the subject's own row. */
      vsYou: z
        .object({
          geoScore: z.number().optional(),
          mentionRate: z.number().optional(),
          shareOfVoice: z.number().optional(),
        })
        .optional(),
    }),
  ),
  /**
   * Where the citations in this run went. Counted from the run's own citation URLs, so each figure is
   * reproducible from the export rather than read off a summary.
   */
  citations_split: z
    .object({
      total: z.number(),
      uniqueUrls: z.number().optional(),
      domains: z.number().optional(),
      /** Citations of the company's own properties. */
      own: z.number(),
      /**
       * The audit tool's own count of citations it treats as mentioning the company. Stated by the
       * tool, not counted here, so it is kept under its own name rather than folded into a
       * derived "earned" figure.
       */
      mentionedByTool: z.number().optional(),
      /**
       * Citations on somebody else's domain inside answers that actually named the company, counted
       * from the run's URLs. This is a different measure from `mentionedByTool` and the two must not
       * be subtracted from one another.
       */
      inNamingAnswers: z.number().optional(),
      inNamingAnswerDomains: z.number().optional(),
      /** Citations of a competitor's domain. */
      competitor: z.number(),
      competitorDomains: z.number().optional(),
      /** [path, count] on the company's own site. */
      ownPages: z.array(z.tuple([z.string(), z.number()])).optional(),
      /** [domain, count] for other domains cited inside answers that named the company. */
      namingTop: z.array(z.tuple([z.string(), z.number()])).optional(),
      note: z.string().optional(),
    })
    .optional(),
  /** Content gaps the audit found against the competitor set. */
  gaps_found: z
    .array(
      z.object({
        gap: z.string(),
        impact: z.enum(["Critical", "High", "Medium", "Low"]),
        category: z.string().optional(),
        why: z.string().optional(),
        example: z.string().optional(),
        /** Competitor names this gap was measured against. */
        vs: z.array(z.string()).optional(),
      }),
    )
    .optional(),
  /**
   * Whose visibility this run measures, when that is not the dashboard's own subject. FG's Botric
   * workspace is fg.group / FG Group Holdings while the dashboard reports FG Communities Holdings,
   * and a share-of-voice figure for cinema screens must never read as the issuer's. Set it and the
   * view labels every figure in the section with it.
   */
  subject: z.object({ name: z.string(), site: z.string(), note: z.string().optional() }).optional(),
  /** A later run that did not complete, so the figures here are not the newest attempt. */
  staleSince: z.object({ date, status: z.string(), note: z.string().optional() }).optional(),
  /** The vendor's own citation buckets. They partition the total, so they are not re-derived here. */
  buckets: z
    .object({
      total: z.number(),
      uniqueUrls: z.number().optional(),
      domains: z.number().optional(),
      owned: z.object({ citations: z.number(), domains: z.number() }),
      earned: z.object({ citations: z.number(), domains: z.number() }),
      competitorOnly: z.object({ citations: z.number(), domains: z.number() }),
      unclaimed: z.object({ citations: z.number(), domains: z.number() }),
      belowThreshold: z.object({ domains: z.number(), citations: z.number() }).optional(),
    })
    .optional(),
  /** Every domain the engines cited, named, with what it is and whose it is. */
  sources: z
    .array(
      z.object({
        domain: z.string(),
        tier: z.string().optional(),
        /** owned | cites-you | cites-both | competitor-only | unclaimed. */
        status: z.string().optional(),
        citations: z.number(),
        uniqueUrls: z.number().optional(),
        citationsNamingYou: z.number().optional(),
        competitorOwnedBy: z.string().nullable().optional(),
        /** The vendor's own priority for winning this source: high | medium | low. */
        priority: z.string().nullable().optional(),
        /** How many of the run's prompts this domain was cited on. */
        prompts: z.number().optional(),
        /** The individual pages cited, which is what makes an owned footprint readable. */
        pages: z
          .array(z.object({ url: z.string(), citations: z.number(), naming: z.number() }))
          .optional(),
      }),
    )
    .optional(),
  /**
   * Which citations actually name the company, split by whether the page is its own. A domain can
   * be cited many times and name it on only some of them, so the earned bucket's citation count
   * and its naming count are different figures and are kept apart.
   */
  footprint: z
    .object({
      naming: z.number(),
      ownedNaming: z.number(),
      thirdNaming: z.number(),
      thirdDomains: z.number(),
      thirdPct: z.number(),
      ownedDomain: z.string().nullable().optional(),
    })
    .optional(),
  /** Where this brand ranks in the benchmarked set, on the vendor's own basis. */
  rank: z
    .object({ position: z.number(), of: z.number(), basis: z.string().optional() })
    .optional(),
  /** The denominator behind every share-of-voice figure in `competitors`. */
  sovPool: z
    .object({
      totalMentions: z.number(),
      otherBrands: z.number().optional(),
      otherMentions: z.number().optional(),
    })
    .optional(),
  /** How well the engines describe the business, as the vendor scores it. */
  perception: z
    .object({
      clarityPct: z.number(),
      passed: z.number().optional(),
      checks: z.number().optional(),
      engines: z.number().optional(),
      flags: z
        .object({
          total: z.number(),
          critical: z.number(),
          high: z.number(),
          medium: z.number(),
          low: z.number(),
        })
        .optional(),
      grid: z
        .array(
          z.object({
            label: z.string(),
            /** What this dimension tests, in the vendor's words. Prose, not a count. */
            what: z.string().optional(),
            severity: z.string().optional(),
            expects: z.string().nullable().optional(),
            weight: z.number().optional(),
            /** Pass or fail per engine. These are the individual checks the headline counts. */
            verdicts: z
              .array(
                z.object({
                  engine: z.string(),
                  pass: z.boolean(),
                  why: z.string().nullable().optional(),
                }),
              )
              .optional(),
          }),
        )
        .optional(),
      /**
       * What each engine says the business is, and how many checks it passed. `engines` above is
       * only how many were scored; these are the readings themselves, which is what the vendor's
       * own page leads with.
       */
      engineCards: z
        .array(
          z.object({
            engine: z.string(),
            passed: z.number(),
            checks: z.number(),
            says: z.string().nullable().optional(),
          }),
        )
        .optional(),
      topFlags: z
        .array(
          z.object({
            dimension: z.string(),
            severity: z.string(),
            assertion: z.string().nullable().optional(),
            remediation: z.string().nullable().optional(),
          }),
        )
        .optional(),
    })
    .optional(),
  /** How the answers read, per prompt and per engine, as the vendor scores it. */
  sentimentByPrompt: z
    .array(
      z.object({
        prompt: z.string(),
        intent: z.string().optional(),
        final: z.string(),
        score: z.number().nullable().optional(),
        byEngine: z.array(z.object({ engine: z.string(), sentiment: z.string() })).optional(),
      }),
    )
    .optional(),
  /** How many answers the sentiment pass read, so the headline score has a denominator. */
  sentimentScope: z
    .object({
      prompts: z.number(),
      answers: z.number(),
      /**
       * How many of those prompts the brand was actually named in. The headline score is the mean
       * of these alone, so it travels with the score: a caption that reads `prompts` instead will
       * describe a figure built from a handful as though it came from all of them.
       */
      mentionedPrompts: z.number().optional(),
      /**
       * Per intent. The vendor averages the not-mentioned prompts in here as zeros, the opposite
       * of what it does for the headline, so `vendorAvg` is kept beside a mean over the prompts
       * that were actually measured. Where none was, there is no average and `avg` is absent.
       */
      byIntent: z
        .array(
          z.object({
            intent: z.string(),
            prompts: z.number(),
            mentioned: z.number(),
            vendorAvg: z.number().optional(),
            avg: z.number().optional(),
          }),
        )
        .optional(),
    })
    .optional(),
  /** What the audit tool offers that this export does not carry, named rather than silently absent. */
  notInExport: z.array(z.object({ name: z.string(), why: z.string() })).optional(),
  /**
   * The four states every prompt-engine run falls into, and the two rates over them. Counted from
   * `prompts[].runs`, but carried so the page states the vendor's own totals rather than a figure
   * re-derived at render time: one number, one route.
   */
  mix: z
    .object({
      runs: z.number(),
      prompts: z.number(),
      engines: z.number(),
      namedCited: z.number(),
      namedNotCited: z.number(),
      citedNotNamed: z.number(),
      neither: z.number(),
      mentionRatePct: z.number(),
      citationRatePct: z.number(),
    })
    .optional(),
  /**
   * The vendor's GEO Audit page: a readiness read of the site itself, separate from the visibility
   * run and carrying its own date, because it is the one page that still renders while the latest
   * visibility run is failed. `read` is the day the page was read, not a run date the page states.
   */
  readiness: z
    .object({
      read: date,
      score: z.number(),
      band: z.string().optional(),
      note: z.string().optional(),
      citability: z.number().optional(),
      citabilityBand: z.string().optional(),
      citabilityNote: z.string().optional(),
      trustGrade: z.string().optional(),
      trust: z.array(z.object({ name: z.string(), score: z.number(), of: z.number() })).optional(),
      crawlers: z.array(z.object({ name: z.string(), reachable: z.boolean() })).optional(),
      /** How the reading was obtained, since no tool returns this page. */
      source: z.string().optional(),
      /** Coverage by query intent, with the vendor's own wording for the headline. */
      queryIntent: z
        .object({
          score: z.number(),
          note: z.string().optional(),
          rows: z.array(z.object({ name: z.string(), score: z.number() })).optional(),
          /** An intent the page does not list at all, which is not the same as a zero. */
          absent: z.string().optional(),
        })
        .optional(),
      technical: z.array(z.object({ name: z.string(), pass: z.boolean() })).optional(),
      risks: z
        .array(z.object({ flag: z.string(), finding: z.string(), severity: z.string() }))
        .optional(),
      /** The components the score is built from. They sum to it, so neither is re-derived. */
      breakdown: z.array(z.object({ name: z.string(), points: z.number() })).optional(),
      /** The vendor's projected gains. Projections, never measurements, and never summed. */
      gains: z.array(z.object({ name: z.string(), pct: z.number() })).optional(),
    })
    .optional(),
  /** The vendor's quick wins: low-effort items it separates from the main list. */
  quickWins: z
    .array(
      z.object({
        action: z.string(),
        why: z.string().optional(),
        effort: z.string().optional(),
        timeline: z.string().optional(),
        how: z.string().optional(),
      }),
    )
    .optional(),
  /** The vendor's own projection of what the work is worth. A projection, never summed with others. */
  projection: z
    .object({
      current: z.number().optional(),
      potential: z.number().optional(),
      improvement: z.string().optional(),
      timeframe: z.string().optional(),
      note: z.string().optional(),
    })
    .optional(),
  /** Prompts where a competitor is named and this brand never is. */
  competitorOnlyPrompts: z
    .array(z.object({ prompt: z.string(), category: z.string().optional(), competitors: z.array(z.string()) }))
    .optional(),
  /** The audit tool's own recommended actions, as it states them. Not the dashboard's fix list
      (`actions`), which is a separate, edited set with owners and weeks. */
  suggested: z
    .array(
      z.object({
        action: z.string(),
        impact: z.enum(["Critical", "High", "Medium", "Low"]).optional(),
        effort: z.string().optional(),
        timeline: z.string().optional(),
        why: z.string().optional(),
        category: z.string().optional(),
      }),
    )
    .optional(),
  /** Sites the engines cite, [domain, count] (SNES). */
  domains: z.array(z.tuple([z.string(), z.number()])).optional(),
  /** Reachable score: { score, gain, timeframe } (SNES). */
  potential: z
    .object({ score: z.number(), gain: z.number().optional(), timeframe: z.string().optional() })
    .optional(),
  /** The single biggest obstacle, in one sentence (SNES). */
  blocker: z.string().optional(),
  /**
   * How the audit itself describes the company, from reading the site. Kept because it is evidence
   * about the site, not a description of the business: where the site is out of date, so is this.
   */
  profile: z
    .object({
      summary: z.string().optional(),
      vertical: z.string().optional(),
      segment: z.string().optional(),
      buyer: z.string().optional(),
      services: z.array(z.string()).optional(),
      aliases: z.array(z.string()).optional(),
    })
    .optional(),
  milestones: z
    .array(z.object({ phase: z.string(), target: z.string(), expected_outcome: z.string() }))
    .optional(),
});

export const ActionSchema = z.object({
  ...scoped,
  rid: z.string().optional(),
  action: z.string(),
  note: z.string().optional(),
  impact: z.enum(["critical", "high", "medium", "low"]),
  area: z.string().optional(),
  week: z.number().int().optional(),
  owner: z.string().optional(),
  /** open, in-progress, done, or parked (set aside on purpose; QUCY). */
  status: z.enum(["open", "in-progress", "done", "parked"]),
  /** Longer instructions (SNES, QUCY). */
  details: z.string().optional(),
  /** Why the fix matters (SNES). */
  why: z.string().optional(),
  effort: z.string().optional(),
  /** "30 days", "4-6 weeks". */
  timeline: z.string().optional(),
  /** "quick-win", "short-term", "medium-term" (SNES). */
  when: z.string().optional(),
  /** geo[] run id the action came from (SNES). */
  run: z.string().optional(),
  /** Gap ids from the audit report (QUCY). */
  gaps: z.array(z.string()).optional(),
});

export const OutletSchema = z.object({
  ...scoped,
  name: z.string(),
  url: url,
  type: z.string().optional(),
  /** Ring or tier: Owned, Partners, Trade, Finance, Mainstream… */
  tier: z.string(),
  region: z.string().optional(),
  angle: z.string().optional(),
  status: z.enum(["target", "pitched", "placed", "declined"]),
  order: z.number().optional(),
});

export const PeerSchema = z.object({
  ...doc,
  name: z.string(),
  ticker: z.string().optional(),
  /** market[] id holding this peer's daily bars, for returns and liquidity. */
  market: z.string().optional(),
  what: z.string().optional(),
  differ: z.string().optional(),
  /** Market cap in the quote currency. */
  cap: z.number().optional(),
  /** The company itself (one row), highlighted. */
  self: z.boolean().optional(),
  order: z.number().optional(),
  src: z.string().optional(),
  /**
   * Sourced fundamentals for the comparison table (SNES carries 12 per peer). Each value says what it is,
   * its unit, the period it covers and where it comes from; amounts are plain numbers.
   */
  fundamentals: z
    .array(
      z.object({
        /** Stable key across peers: revenue, cash, debt, shares, netLoss… */
        key: z.string(),
        label: z.string(),
        value: z.number(),
        /** USD, shares, %, x (a multiple), or another unit word. */
        unit: z.string(),
        /** "FY2025", "Q2 2026", "TTM". */
        period: z.string().optional(),
        asOf: date.optional(),
        source: z.string(),
      }),
    )
    .optional(),
});

export const CompanyDocSchema = z.object({
  ...doc,
  facts: z.array(z.tuple([z.string(), z.string()])),
  products: z
    .array(
      z.object({
        name: z.string(),
        kicker: z.string().optional(),
        text: z.string(),
        url: url,
        /** Path under public/ (e.g. /products/rat.webp) or an https URL. */
        image: z.string().optional(),
        alt: z.string().optional(),
      }),
    )
    .min(1),
  proof: z
    .array(
      z.object({
        client: z.string(),
        what: z.string(),
        grade: z.string(),
        tone: z.enum(["good", "warn", "bad", ""]),
      }),
    )
    .optional(),
  /** A dated line on the timeline chart: a filing deadline, a permit decision. */
  deadline: z.object({ date, label: z.string() }).optional(),
  sources: z.array(z.string()).optional(),
});

export const TimelineItemSchema = z.object({
  ...doc,
  group: z.string().optional(),
  name: z.string(),
  start: date,
  end: date.optional(),
  status: z.enum(["active", "pending", "done", "lapsed", "target"]),
  note: z.string().optional(),
  url: url,
  order: z.number().optional(),
});

/**
 * One work in a catalogue: a song, a recording, a video, a title. Added in 1.6.0 for subjects whose
 * principal asset is a body of work rather than a security.
 *
 * Shares and totals are **computed from these rows**, never stored: a share that is both written down
 * and derivable is one number with two routes, which is how a plausible figure ends up under the wrong
 * label (data-contract.md, "One number, one route").
 */
export const WorkSchema = z.object({
  ...doc,
  title: z.string(),
  /** What kind of work, for the breakdown: "Song", "Recording", "Video", "Film". */
  group: z.string().optional(),
  /** Lifetime plays on the streaming service `source` names. */
  streams: z.number().optional(),
  /** Plays on the latest day the source reports. */
  daily: z.number().optional(),
  /** Views, where the work is a video. */
  views: z.number().optional(),
  /**
   * How many separately released versions of this work the source counted. A catalogue split across
   * many versions of the same title is a finding in itself, so it is a column, not a footnote.
   */
  versions: z.number().optional(),
  /** Year of release. */
  year: z.number().optional(),
  /** Chart peak and which chart it peaked on ("Hot 100"). Both or neither. */
  peak: z.number().optional(),
  chart: z.string().optional(),
  /**
   * A row that stands for everything not itemised above ("All other songs"). It is kept out of the
   * ranked bars and named in the table, so the concentration measure counts the whole catalogue
   * without pretending the remainder is one work.
   */
  rest: z.boolean().optional(),
  /**
   * How many works this row stands for. 1 for an ordinary row, and on a `rest` row the number of
   * titles it covers. Without it a remainder row counts as one title and "releases per title" divides
   * by the number of rows instead of the number of works — a real figure under a label that means
   * something else, which is the failure no test catches.
   */
  titles: z.number().optional(),
  note: z.string().optional(),
  order: z.number().optional(),
  /** Where the figures come from, with the date the source itself gives.
   *  Required: CLAUDE.md rule “Never invent numbers”. */
  source: z.string(),
});

/**
 * One recorded use of the catalogue by someone else: who sampled which work, in what, and when.
 * Added in 1.7.0. For a catalogue brand this is an asset register, not trivia — it is the evidence
 * behind any claim about influence.
 *
 * The document with id **"register"** is the exception: it carries no pairing, only `logged`, the
 * total a sample register reports with its citation. That designated-id pattern is the same one
 * `intel.meta` and `social.stocktwits` already use.
 */
export const SampleSchema = z.object({
  ...doc,
  /** The work of this company's that was sampled. Required on a pairing, absent on the register. */
  work: z.string().optional(),
  /** The record that sampled it, and who made it. */
  track: z.string().optional(),
  artist: z.string().optional(),
  year: z.number().optional(),
  /**
   * Register document only: the total a sample register logs, as text because registers report a
   * range ("about 1,900-1,950"). Never a bare number: a count nobody can reproduce must read as the
   * register's claim, not as this dashboard's measurement.
   */
  logged: z.string().optional(),
  note: z.string().optional(),
  order: z.number().optional(),
  /**
   * Required on every row. A pairing nobody sourced is a plausible sentence, and a list of famous
   * names with nothing attached reads as evidence while being nothing (1.7.0).
   */
  source: z.string(),
});

/**
 * A relationship the brand actually has: rights partner, licensee, venue, foundation. Added in 1.7.0
 * because the contract had no shape for one — `company.products[]` was the nearest home and it is the
 * wrong one, since a partner is not a product.
 *
 * **One entity, one place.** Anything listed here does not also appear as a `company.products[]` card.
 * The same partner in two collections drifts the moment its status changes in one of them.
 */
export const PartnerSchema = z.object({
  ...doc,
  name: z.string(),
  /** What kind of relationship: "Rights partner", "Spirits", "Residency", "Foundation". */
  type: z.string(),
  /**
   * `active` and `past` are commercial relationships. `cultural` is an association the brand does not
   * own or earn from, which must never be counted as a deal. `proposed` is one the dashboard team
   * suggests, not one that exists; it is tagged on the page like an editorial risk.
   */
  status: z.enum(["active", "past", "cultural", "proposed"]),
  /** When it began, as the source states it; a range or a year is fine. */
  since: z.string().optional(),
  /** What the relationship covers. */
  scope: z.string(),
  url: url,
  order: z.number().optional(),
  source: z.string(),
});

/**
 * A site or page the brand owns, described rather than reproduced. Added in 1.8.0 for the Website
 * view.
 *
 * **This collection holds no figures on purpose.** Its whole basis is that the dashboard describes an
 * owned property and does not become a second copy of it: a section that restates numbers the
 * dashboard already carries puts the same figure on the page by two routes, on one deployment. So
 * `sections[].source` *names* the collection that drives a part of the site; it never repeats what
 * that collection says.
 */
export const SiteSchema = z.object({
  ...doc,
  name: z.string(),
  url: url,
  /** `live` is published. `built` exists but is not published. `concept` is a design. `retired` is off. */
  status: z.enum(["live", "built", "concept", "retired"]),
  /**
   * The site itself, served from this dashboard's own `public/` (e.g. `/fansite/`). When set, the
   * Website view shows the real page rather than a picture of it: it is the site, in its own look,
   * not reskinned into dashboard components.
   */
  embed: z.string().optional(),
  /** How tall to render the embedded page, in px. Defaults to 900. */
  embedHeight: z.number().optional(),
  /** A screenshot under `public/`, gated by `publicHref` like `channels[].shot`. */
  shot: z.string().optional(),
  alt: z.string().optional(),
  summary: z.string(),
  /** What each part of the site does, and which collection here drives it — named, never restated. */
  sections: z
    .array(z.object({ name: z.string(), what: z.string(), source: z.string().optional() }))
    .optional(),
  /** What actually works on it today. */
  works: z.array(z.string()).optional(),
  /**
   * What cannot ship, and why. A decision taken about the data has to travel to every artefact that
   * carries it, including a site built from the same research: this is where that is written down.
   */
  blocked: z.array(z.object({ what: z.string(), why: z.string() })).optional(),
  /** What publishing it would take. */
  next: z.array(z.string()).optional(),
  order: z.number().optional(),
  source: z.string(),
});

export const RiskSchema = z.object({
  ...doc,
  risk: z.string(),
  level: z.enum(["high", "medium", "low"]),
  found: z.string(),
  response: z.string(),
  order: z.number().optional(),
  /**
   * Where the level comes from. "sourced": stated in a filing or report (cite it in `source`). "editorial":
   * graded by the dashboard team from the material in `source`; the register tags the row and adds a
   * caveat, so a judgement never reads as a sourced figure. Missing means not stated.
   */
  basis: z.enum(["sourced", "editorial"]).optional(),
  source: z.string().optional(),
});

/** Release-day run sheet (SNES): timed steps for one release campaign, ticked through Cloud SQL. */
export const TaskSchema = z.object({
  ...scoped,
  /** ISO time the step is due. */
  at: z.string(),
  order: z.number().optional(),
  title: z.string(),
  detail: z.string().optional(),
  done: z.boolean().optional(),
});

/** A labelled share or count: ["News and media", 73.04]. */
const mix = z.array(z.tuple([z.string(), z.number()]));

/**
 * What one campaign's release reached, as its own reports state it (SNES, Q3 preliminary release). The
 * module is shaped by the report a campaign produces, not by the company: every release goes through a
 * wire service with a placement report, and most campaigns run paid amplification.
 * Aggregates that only the provider can know (views, CTR, the industry mix) are stored here, each block
 * with its `source`; counts that the placement rows allow are computed from `placements`, never stored.
 * Every block is optional, and a report with none renders nothing missing.
 */
export const ReportSchema = z.object({
  ...scoped,
  title: z.string(),
  /** "Oct 15 – Oct 16, 2026": the period the report covers. */
  window: z.string().optional(),
  date: date.optional(),
  source: z.string(),
  /** The wire service's distribution report. */
  wire: z
    .object({
      service: z.string().optional(),
      source: z.string().optional(),
      placements: z.object({ full: n, headline: n, social: n }).partial().optional(),
      views: z
        .object({ total: n, unique: n, desktop: n, mobile: n, search: n })
        .partial()
        .optional(),
      /** Potential audience of the outlets that ran it, as the service states it; `visits` is the
          outlets' monthly site visits (SNES's report: 1.3B). */
      reach: z.object({ full: n, headline: n, visits: n }).partial().optional(),
      /** An earlier cut of the same report (SNES: 9:39 PM ET on release night against the final next
          day), shown beside the final figures. `label` says when it was generated. */
      early: z
        .object({ label: z.string(), full: n, total: n, unique: n, clicks: n })
        .partial()
        .optional(),
      clicks: n,
      /** 0–1. */
      ctr: n,
      /** Views per day: ["Oct 15", 820], or with the device split ["Oct 15", 750, 70] (desktop, mobile). */
      byDay: z
        .array(
          z.union([
            z.tuple([z.string(), z.number()]),
            z.tuple([z.string(), z.number(), z.number()]),
          ]),
        )
        .optional(),
      /** Readers by country, as the service reports them (SNES: 38 countries). Not publishers by
          country, which the module counts from `placements`. */
      countries: mix.optional(),
      /** Outlet industry and outlet type, % of placements, as the service reports them. */
      industry: mix.optional(),
      outletType: mix.optional(),
      /** Clicks per link in the release. */
      links: mix.optional(),
    })
    .optional(),
  /** Paid amplification (display, social). */
  paid: z
    .object({
      service: z.string().optional(),
      source: z.string().optional(),
      /** Impressions across every channel. */
      total: n,
      /** The split of `total` by channel: [["Premium display", 402000], ["Facebook", 46000]]. */
      channels: mix.optional(),
      /** Screenshots that belong to the campaign rather than one site (SNES's Facebook ad). */
      shots: z.array(z.object({ label: z.string(), shot: z.string() })).optional(),
      /** Premium sites the ads ran on; `shot` is a screenshot in the dashboard's own public/. */
      sites: z
        .array(
          z.object({
            name: z.string(),
            site: z.string(),
            views: n,
            shot: z.string().optional(),
          }),
        )
        .optional(),
      keywords: z.array(z.string()).optional(),
      targeting: z.string().optional(),
    })
    .optional(),
  /** Finance portals carrying the release, with their audience. Never a URL that needs a token. */
  live: z.array(z.object({ domain: z.string(), url: z.string().optional(), reach: n })).optional(),
  /** Downloadable reports: a path in the dashboard's own public/ ("/reports/q3/release-report.pdf"). */
  docs: z
    .array(
      z.object({
        title: z.string(),
        desc: z.string().optional(),
        file: z.string(),
        kind: z.string().optional(),
        /** File size in bytes: shown, so a phone user knows before tapping a 68-page PDF. */
        bytes: z.number().optional(),
      }),
    )
    .optional(),
});

/** One publisher that ran the release, from the wire service's placement list. Not `outlets` (the pitch
    list) and not `backlinks` (no reach or country). */
export const PlacementSchema = z.object({
  ...scoped,
  name: z.string(),
  site: z.string(),
  /** "Full text" or "Headline". */
  type: z.string(),
  reach: n,
  url: z.string().optional(),
  country: z.string().optional(),
  /** Pickups of the release on this publisher. */
  n: z.number().optional(),
});

/** A crawl-based site audit: page scores, AI-crawler access, llms.txt, fixes (SNES). */
export const SeoAuditSchema = z.object({
  ...doc,
  date,
  pages: z.number(),
  score: z.number(),
  grade: z.string(),
  range: z.object({ min: z.number(), max: z.number() }).optional(),
  /** Pages per grade: { A: 12, B: 44, … }. */
  grades: z.record(z.number()).optional(),
  /** Fix counts per level. */
  fixes: z.record(z.number()).optional(),
  /** Why the headline score is held below the average, when the tool caps it. */
  cap: z.object({ value: z.number(), reason: z.string() }).optional(),
  /** What the score reaches after each tranche of fixes, as the tool projects it. */
  ladder: z.array(z.object({ step: z.string(), score: z.number() })).optional(),
  categories: z
    .array(
      z.object({
        id: z.string(),
        label: z.string(),
        score: z.number(),
        gain: z.number().optional(),
        ok: z.number().optional(),
        issues: z.number().optional(),
      }),
    )
    .optional(),
  robots: z.object({ score: z.number().optional(), sitemap: z.boolean().optional() }).optional(),
  llms_txt: z.boolean().optional(),
  llms_full_txt: z.boolean().optional(),
  ai_bots: z
    .object({
      checked: z.number(),
      allowed: z.number().optional(),
      partial: z.number().optional(),
      blocked: z.number().optional(),
      summary: z.string().optional(),
      names: z.array(z.string()).optional(),
    })
    .optional(),
  security: z
    .object({ score: z.number().optional(), missing: z.array(z.string()).optional() })
    .optional(),
  health: z
    .object({
      urls: z.number().optional(),
      errors: z.number().optional(),
      error_pages: z.array(z.string()).optional(),
    })
    .optional(),
  priorities: z
    .array(
      z.object({
        level: z.string(),
        category: z.string(),
        issue: z.string(),
        pages: z.number().optional(),
      }),
    )
    .optional(),
});

export const DataSchema = z.object({
  campaigns: z.array(CampaignSchema),
  weeks: z.array(WeekSchema),
  events: z.array(CalEventSchema),
  posts: z.array(PostSchema),
  backlinks: z.array(BacklinkSchema),
  library: z.array(LibraryItemSchema),
  metrics: z.array(MetricSchema),
  channels: z.array(ChannelSchema),
  market: z.array(MarketSchema),
  intel_events: z.array(IntelEventSchema),
  social: z.array(SocialSchema),
  intel: z.array(IntelMetaSchema),
  geo: z.array(GeoRunSchema),
  actions: z.array(ActionSchema),
  outlets: z.array(OutletSchema),
  peers: z.array(PeerSchema),
  company: z.array(CompanyDocSchema),
  timeline: z.array(TimelineItemSchema),
  catalogue: z.array(WorkSchema),
  samples: z.array(SampleSchema),
  partners: z.array(PartnerSchema),
  sites: z.array(SiteSchema),
  risks: z.array(RiskSchema),
  tasks: z.array(TaskSchema),
  seo: z.array(SeoAuditSchema),
  reports: z.array(ReportSchema),
  placements: z.array(PlacementSchema),
});

/** Every collection, in the order the loader and seed script use. */
export const COLLECTIONS = Object.keys(DataSchema.shape) as (keyof z.infer<typeof DataSchema>)[];
