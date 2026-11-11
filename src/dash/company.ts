/* What a company supplies besides its data: brand/config (src/dashboard.config.ts) and copy
   (src/dashboard.content.ts). The engine in src/dash/ reads only these shapes, so it stays identical in
   every dashboard built from the template. */

/** [value, label] — a hero figure or a small stat. */
export type Figure = { v: string; l: string };

export type Config = {
  /** Used for localStorage keys ("<key>-look", "<key>-view", "<key>-campaign") and UTM campaign ids. */
  key: string;
  company: {
    /** Short name as people say it: "Idaho Copper". */
    name: string;
    /** Full legal name: "Idaho Copper Corporation". */
    legal: string;
    ticker: string;
    /** "NYSE American", "Nasdaq". Empty string for a private company. */
    exchange: string;
    /**
     * Whether the subject is a listed issuer. Default true. Set `false` for a brand, band, estate or
     * private company: the Intelligence view then leaves out the quote strip and the nine modules that
     * exist only for a security (price chart, event study, PR effect, by-period, peers, StockTwits,
     * chatter, overhang and capital at a glance), instead of rendering nine empty states that nothing
     * will ever fill.
     *
     * It is config and not a count of `market` rows on purpose. A Cloud read that comes back short must
     * never silently remove half a view: the engine serves the snapshot quietly when Cloud is missing
     * (CLAUDE.md rule “Cloud model”), so a data-derived gate would make a loading failure look like a design. What
     * the subject *is* does not change between page loads, so it is declared, once, here.
     */
    issuer?: boolean;
    /** Main website host, no scheme: "idaho-copper.com". */
    site: string;
    /** The company's own one-line description, shown in the footer. */
    tagline: string;
  };
  /** Browser tab and social-card title, plus the meta description. */
  title: string;
  description: string;
  /**
   * Three short labels for the header mark tiles; the first is the solid one (and the favicon). One to
   * three characters each: two-letter labels keep the 22px tile, longer ones widen it with the same side
   * room ("Cu", "Ev", "UAS").
   */
  mark: [string, string, string];
  /**
   * Optional single brand accent. Must pass the no-brown rule: a light, saturated colour on the
   * dark canvas and a clear one on white. Defaults to the COPR accent (#FF9A5C / #F97316).
   */
  accent?: { dark: string; light: string };
  /**
   * Optional second brand variable: the colour of the **active chrome** — the selected tab, the CTA,
   * primary buttons, the pressed segmented control, the solid mark tile, today's calendar cell, the
   * current-week marker and the KPI progress bar. COPR paints all of those white on the dark canvas
   * and near-black on white, and that stays the default: a dashboard that does not set `chrome`
   * renders exactly as it did before this field existed.
   *
   * Set it where the brand's own site uses its colour for chrome rather than for decoration.
   * SurgePays is the worked example: its site paints the same elements #0075C9, which is the whole
   * visual difference between its own design and this one (1.10.0).
   *
   * `onDark` / `onLight` are the label colour that sits on top of the fill and must contrast with it;
   * they are required rather than derived, because a wrong guess makes the label vanish into the
   * button. All four values are scanned by `src/test/no-brown.test.ts` like any other hex: `--solid`
   * is a large fill on the dark canvas, so a warm brand colour that is dark or muted is refused.
   */
  chrome?: { dark: string; light: string; onDark: string; onLight: string };
  /**
   * Optional link on the first mark tile. With it set the tile becomes its own anchor beside the brand
   * link rather than inside it (an anchor cannot nest), and opens in a new tab. Use it where the brand
   * has a public site of its own that is not the dashboard.
   */
  markHref?: string;
  /**
   * Optional display face for the first mark tile, so a brand whose own site has a wordmark can carry it
   * into the tile. `family` is the CSS family name, `url` the stylesheet that provides it (a Google Fonts
   * href). Loaded only when set; every other tile keeps the mono face. The tile still has to read at 16px,
   * so a single letter is the safe label with a display face.
   */
  markFont?: { family: string; url: string };
  /**
   * Optional hash for the Website view, defaulting to "#website". Section anchors keep the #w- prefix
   * either way, and "#website" keeps working so older links still land.
   */
  siteHash?: string;
  /**
   * Old public URLs this dashboard must keep answering (SNES): "intelligence" redirects /intelligence to
   * the Intelligence view; "pr" opens /pr/<campaign> on that campaign. Off unless listed; 404 otherwise.
   */
  aliases?: ("intelligence" | "pr")[];
  /** Languages in the header's translate picker, as [Google code, name]; defaults to 15 major languages. */
  languages?: [string, string][];
  hero: {
    /** Eyebrow over the three hero tiles. */
    eyebrow: string;
    /** Three tiles: small code, big symbol, name, quantity, unit. The first symbol takes the accent. */
    tiles: [HeroTile, HeroTile, HeroTile];
    /** Four headline figures under the tiles. */
    figures: [Figure, Figure, Figure, Figure];
    /** Caveat line under the figures (study status, price deck, source). */
    note: string;
  };
  market: {
    /** market[] id of the company's own daily bars. */
    main: string;
    benchmark: {
      /** market[] id of the benchmark's daily bars. */
      id: string;
      /** Short label used in tables: "COPX", "IWM". */
      label: string;
      /** Plain name for sentences: "copper miners", "small caps". */
      name: string;
    };
    /** Extra quotes shown next to the as-of line: other share classes, the commodity. */
    extras: { id: string; label: string; unit?: string }[];
    /** First trading day of the series and what to call the full range ("Since listing"). */
    since: { date: string; label: string };
    /**
     * Reference line on the price chart (offer price, minimum bid). With floor: true the page also
     * counts closes under it (the exchange minimum-bid clock).
     */
    reference?: { value: number; label: string; floor?: boolean };
  };
  /** Investor funnel stages after views / engagements / link clicks: label, sub-label, metric name. */
  funnel: [string, string, string][];
  links: {
    destinations: { url: string; label: string }[];
    sources: string[];
    mediums: string[];
  };
  footer: {
    /** Disclaimer paragraphs, shown in the footer of both views. */
    disclaimers: string[];
    /** Where the Campaign view's figures come from. Always shown, after the "Data last updated" stamp.
        (Until 1.4.0 it showed only when no data had an update time, which is never, and a generic line
        took its place.) */
    sources: string;
  };
};

export type HeroTile = { z: string; sym: string; name: string; q: string; u: string };

/**
 * How this pillar came to be, rendered as the same tag the risk register uses. "sourced": the framing
 * itself is the company's own, from its deck or its site. "editorial": proposed by the dashboard team
 * from the cited material. Missing means not stated.
 *
 * It is a tag and not a sentence because a sentence gets skimmed: a proposed pillar sitting in the same
 * panel, type and weight as a measured figure is indistinguishable from one, and no test can see the
 * difference (1.6.0).
 */
export type Basis = "sourced" | "editorial";

type Pillar = { t: string; say: string; proof: string[]; who: string; basis?: Basis };
type Phase = { when: string; t: string; d: string };
/** A strategy phase or lever: title, when, why, [action, detail, measure] items, and who owns it. */
type Strategy = {
  t: string;
  w: string;
  why: string;
  items: [string, string, string][];
  owner?: string;
  /** Where this phase comes from: the company's own stated plan, or one the dashboard team proposes. */
  basis?: Basis;
};

/** A "By period" row: fixed dates, or a rolling window of `days` ending at the latest bar. */
export type Period =
  | { label: string; from: string; to?: string; note?: string; days?: undefined }
  | { label: string; days: number; note?: string; from?: undefined; to?: undefined };

/** Computed measures the liquidity scorecard can show; the engine works each one out from the data. */
export type ScoreKey =
  | "adv20"
  | "dadv20"
  | "turnover"
  | "inst"
  | "short"
  | "watchers"
  | "alerts"
  | "shortVolShare"
  | "spread"
  | "medDv60"
  | "sessionsTo100k"
  | "refStreak"
  | "warrantsOut"
  | "optionsOut";

/** One scorecard row: a computed measure (`compute`) or a stated value (`value`), with its target. */
export type ScoreRow = {
  measure: string;
  compute?: ScoreKey;
  /** A value the data cannot compute ("0 unpaid analysts", "3 one-on-ones"), stated with its source. */
  value?: string;
  target?: string;
  source?: string;
  /** sessionsTo100k only: the share of each session's volume a buyer can take without moving the price
      (0.1 = 10%). Without it the measure assumes all of the volume (100%). SNES plans at 10%, which is ten
      times the sessions; the assumption is printed with the source so two dashboards never read alike. */
  participation?: number;
};

export type Content = {
  /** Optional Ask view: questions about the market data, answered by Lovable AI with cited records.
      `guardrails` are company facts the model must respect; they are copy, not data. */
  ask?: {
    title: string;
    intro: string;
    suggestions: string[];
    guardrails: string[];
  };
  /** Optional brand-review workspace; company copy remains outside the shared engine and Cloud data. */
  rebranding?: {
    title: string;
    summary: string;
    status: string;
    source: string;
    briefUrl?: string;
    preview: { url: string; name: string; note: string };
    sections: {
      id: string;
      title: string;
      intro?: string;
      /** Column headers, when the default three do not describe what the rows hold. */
      headers?: [string, string, string];
      rows: [string, string, string][];
    }[];
    /** A delivered kit: the pieces a table cannot show — colours, logo files, rendered cards, downloads.
        Every field is optional, so a brief with no kit yet renders exactly as it did before. */
    kit?: {
      title: string;
      status: string;
      intro: string;
      /** Boxed caveat above the kit, for what is proposed rather than approved. */
      note?: string;
      palette?: { name: string; hex: string; use: string }[];
      /** `bg` is the shelf the file is shown on, so the engine holds no company colour. */
      logos?: { name: string; file: string; alt: string; bg: string; note: string }[];
      cards?: { id: string; channel: string; size: string; image: string; alt: string; note: string }[];
      files?: { name: string; url: string; note: string }[];
    };
  };
  /** Fallbacks for the hero while a campaign has no copy of its own. */
  hero: { kicker: string; headline: string; summary: string };
  intros: {
    /** Short intro under each section heading; company-specific wording lives here. */
    schedule: string;
    library: string;
    social: string;
    /** Under "Channel presence"; a neutral line when absent. */
    presence?: string;
    investors: string;
    visibility: string;
    backlinks: string;
    narrative: string;
    intel: string;
    peers: string;
    /** Under the Calendar view's month grid; a neutral line when absent. */
    calendar?: string;
    /** Under "Price and liquidity plan"; a neutral line when absent. */
    strategy?: string;
    /** Under the catalogue heading; a neutral line when absent. */
    catalogue?: string;
    /** Under "Who built on the catalogue"; a neutral line when absent. */
    samples?: string;
    /** Under "Who holds what"; a neutral line when absent. */
    partners?: string;
    /** Under the Website view's heading; a neutral line when absent. */
    site?: string;
    /** Under the AI Search view's heading; a neutral line when absent. */
    aisearch?: string;
    /** Under the Communities Holding view's heading; a neutral line when absent. */
    communities?: string;
    company: string;
  };
  touch: [string, string, string, string, string][];
  faq: [string, string, string][];
  story: {
    paragraphs: string[];
    quote: string;
    /** Possessive for the quote: "the CEO's". */
    quoteBy: string;
    phases: Phase[];
    sources: string;
  };
  pillars: Pillar[];
  facts: [string, string, string][];
  claims: [string, [string, string], string][];
  rules: { do: string[]; dont: string[] };
  guardrails: { note: string; paid: string; disclosure: string };
  verdict: { eyebrow: string; q: string; note: string; plus: string[]; minus: string[] };
  kpidefs: [string, string, string, string][];
  roles: [string, string, string][];
  /** AI visibility: what the audit report itself gets wrong, checked by hand (QUCY "CORR"). */
  visibility?: { corrections?: string[] };
  /** Wording for the AI Search view. */
  aisearch?: AiSearchCopy;
  /** The social launch pack shown on the Communities Holding view. */
  communities?: CommunitiesPack;
  intel: {
    /**
     * Named date ranges for the "By period" table under PR effect: issuer eras, a rebrand, a pivot
     * (QUCY "ERAS"). Fixed: `from` (and `to`; empty means up to the latest bar). Rolling: `days`, the last
     * N calendar days counted back from the latest bar in the data, never from the viewer's clock, so the
     * window is the same for every viewer and moves only when new bars arrive.
     */
    periods?: Period[];
    /** Intelligence headline: plain part, then the muted tail. */
    headline: [string, string];
    social: {
      /** Label of the fourth attention tile (messages that are not about this company). */
      otherIssuer: string;
      otherIssuerNote: string;
      /** Shown when StockTwits lists the stock on the wrong venue. */
      venueWarning: string;
    };
    /**
     * Liquidity scorecard rows. Absent: the default set of computed measures. Each row is a computed
     * measure or a stated value, with a target; `targets` below still supplies targets by measure name.
     */
    scorecard?: ScoreRow[];
    /** Liquidity scorecard targets, by measure name; the "Now" column is computed. */
    targets: Record<string, string>;
    targetBy: string;
    /** Optional source overrides for scorecard rows, by measure name. */
    sources?: Record<string, string>;
    strategy: Strategy[];
    never: string[];
  };
};

/**
 * The social launch pack, as the agency's draft states it. The page reports what the deck says and
 * marks it as a draft under review; it does not adopt the deck's figures as the dashboard's own.
 */
export type CommunitiesPack = {
  title: string;
  status: string;
  summary: string;
  source: string;
  /** The PDF itself, under public/, offered as a download. */
  pdf?: string;
  pdfLabel?: string;
  /** What the pack asks the company to confirm before anything is posted. */
  asks?: string[];
  /** What the pack deliberately leaves out. */
  excluded?: string[];
  /** How the deck frames the two companies, in its own words. */
  framing?: string[];
  /** A profile or page set-up block: label/value rows plus an optional image. */
  setups?: {
    id: string;
    channel: string;
    title: string;
    rows: [string, string][];
    image?: string;
    alt?: string;
    note?: string;
  }[];
  /** The drafted posts and cards. */
  posts?: {
    id: string;
    channel: string;
    n: string;
    text: string[];
    image?: string;
    alt?: string;
    cite?: string;
  }[];
  /** Where the deck's figures differ from the dashboard's own filed figures. */
  checks?: { what: string; deck: string; filings: string }[];
};

/** Copy for the AI Search view. Figures stay in the `geo` run; only wording lives here. */
export type AiSearchCopy = {
  /** How to name this company in the competitor table. */
  selfLabel?: string;
  /** This company's share of voice, derived the same way as the competitors'. */
  selfSov?: number;
  /** What the competitor set is and is not. */
  competitorNote?: string;
  gapsNote?: string;
  suggestedNote?: string;
};

export type Company = { config: Config; content: Content };
