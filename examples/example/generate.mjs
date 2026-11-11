// Builds examples/example/dashboard.data.json: a FICTIONAL company ("Example Lithium Corp.", EXLI) whose
// data fills every module of the template. Prices are a seeded random walk, not market data; peers and
// the benchmark are fictional too. Dates centre on 2026-10-16 so week 2 of the campaign is "now".
// Usage: node examples/example/generate.mjs
import { mkdirSync, writeFileSync } from "node:fs";

let seed = 20261016;
const rnd = () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const gauss = () => Math.sqrt(-2 * Math.log(rnd() || 1e-9)) * Math.cos(2 * Math.PI * rnd());
const iso = (d) => d.toISOString().slice(0, 10);
const addDays = (s, n) => {
  const d = new Date(s + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return iso(d);
};
const r2 = (v) => Math.round(v * 100) / 100;
const UPDATED = "2026-10-15T18:00:00Z";
const C = "q4";

/* ---------- trading days ---------- */
const days = [];
for (let d = "2026-04-01"; d <= "2026-10-15"; d = addDays(d, 1)) {
  const wd = new Date(d + "T00:00:00Z").getUTCDay();
  if (wd !== 0 && wd !== 6 && d !== "2026-05-25" && d !== "2026-07-03" && d !== "2026-09-07")
    days.push(d);
}

/* Event days with a scripted move, so the event study and PR effect read like a real tape. */
const SHOCK = {
  "2026-04-21": [0.09, 3.1],
  "2026-05-12": [-0.12, 4.2],
  "2026-06-02": [0.06, 2.4],
  "2026-06-23": [0.14, 5.0],
  "2026-07-14": [-0.04, 1.9],
  "2026-08-11": [0.05, 2.6],
  "2026-08-25": [-0.08, 3.3],
  "2026-09-15": [0.11, 4.4],
  "2026-09-29": [0.03, 1.8],
  "2026-10-06": [0.07, 3.6],
  "2026-10-13": [-0.05, 2.2],
};

function series(id, start, vol, drift, beta, baseVol, bench) {
  let px = start;
  return days.map((d, i) => {
    const mkt = bench ? bench[i] : 0;
    let r = drift + beta * mkt + vol * gauss();
    let vm = 0.6 + rnd() * 0.9;
    if (id === "exli" && SHOCK[d]) {
      r = SHOCK[d][0] + beta * mkt;
      vm = SHOCK[d][1];
    }
    const o = px * (1 + 0.006 * gauss());
    px = Math.max(0.2, px * (1 + r));
    const hi = Math.max(o, px) * (1 + Math.abs(0.012 * gauss()));
    const lo = Math.min(o, px) * (1 - Math.abs(0.012 * gauss()));
    return [d, r2(o), r2(hi), r2(lo), r2(px), Math.round(baseVol * vm)];
  });
}

const benchRet = days.map(() => 0.0004 + 0.011 * gauss());
let b = 50;
const bench = days.map((d, i) => {
  const o = b;
  b = b * (1 + benchRet[i]);
  return [d, r2(o), r2(Math.max(o, b) * 1.004), r2(Math.min(o, b) * 0.996), r2(b), 0];
});
const main = series("exli", 3.4, 0.028, -0.0006, 1.3, 140000, benchRet);
const ws = main
  .slice(-1)
  .map(([d, , , , c]) => [d, r2(c * 0.31), r2(c * 0.33), r2(c * 0.29), r2(c * 0.31), 12000]);
const peerDefs = [
  [
    "pali",
    "Peer A Lithium",
    "PALI",
    6.2,
    0.024,
    0.0004,
    1.1,
    610000,
    412e6,
    "Producing brine operation in Nevada.",
    "EXLI is pre-production and hard-rock; PALI already sells carbonate.",
  ],
  [
    "pbli",
    "Peer B Resources",
    "PBRX",
    1.9,
    0.031,
    -0.0008,
    1.4,
    380000,
    96e6,
    "Clay-hosted lithium project at prefeasibility.",
    "Similar stage; EXLI's spodumene flowsheet is conventional.",
  ],
  [
    "pcli",
    "Peer C Battery Metals",
    "PCBM",
    11.4,
    0.02,
    0.0002,
    0.9,
    950000,
    1.31e9,
    "Integrated miner with a refinery in construction.",
    "Far larger and funded; EXLI is a single-asset developer.",
  ],
  [
    "pdli",
    "Peer D Minerals",
    "PDMN",
    0.84,
    0.036,
    -0.001,
    1.6,
    720000,
    58e6,
    "Early exploration across three claims blocks.",
    "EXLI has a published resource and a PEA.",
  ],
  [
    "peli",
    "Peer E Lithium",
    "PELI",
    3.1,
    0.027,
    0.0001,
    1.2,
    290000,
    187e6,
    "Development-stage hard-rock project in Quebec.",
    "Closest analogue; EXLI is in the U.S. with road and rail access.",
  ],
];
const peerRows = Object.fromEntries(
  peerDefs.map(([id, , , s, v, dr, be, bv]) => [id, series(id, s, v, dr, be, bv, benchRet)]),
);

const market = [
  {
    id: "exli",
    name: "Example Lithium Corp.",
    exchange: "NYSE American",
    currency: "USD",
    rows: main,
    last: main.at(-1)[4],
    asof: "2026-10-15T20:00:00Z",
    quote: {
      price: r2(main.at(-1)[4] * 1.021),
      mode: "intraday",
      time: "2026-10-16T15:42:00Z",
      session: "Regular",
      bid: r2(main.at(-1)[4] * 1.016),
      ask: r2(main.at(-1)[4] * 1.026),
    },
  },
  {
    id: "exbm",
    name: "Example Lithium Miners Index (fictional)",
    rows: bench,
    last: bench.at(-1)[4],
    asof: "2026-10-15T20:00:00Z",
  },
  {
    id: "exliws",
    name: "Example Lithium Corp. warrants",
    rows: ws,
    last: ws.at(-1)[4],
    asof: "2026-10-15T20:00:00Z",
  },
  ...peerDefs.map(([id, name]) => ({
    id,
    name: name + " (fictional)",
    rows: peerRows[id],
    last: peerRows[id].at(-1)[4],
    asof: "2026-10-15T20:00:00Z",
  })),
];

/* ---------- campaign ---------- */
const campaigns = [
  {
    id: C,
    current: true,
    date: "2026-10-05",
    end: "2026-12-27",
    name: "Resource to PEA: 12-week program",
    short: "Q4 12-week program",
    kicker: "Investor awareness program",
    headline: "A lithium project, explained.",
    headlineTail: "Twelve weeks, one fact at a time.",
    summary:
      "Content, investor engagement and social distribution for Example Lithium Corp. (NYSE American: EXLI) and the fictional Granite Flats spodumene project. Every figure on this page is example data.",
    status: "progress",
    wire: "Example Newswire",
    partner: "Example IR Partners",
    url: "https://example.com/investors",
    urlLabel: "Investor site",
  },
  {
    id: "listing",
    date: "2026-04-01",
    end: "2026-06-30",
    name: "Listing launch",
    short: "Listing launch",
    status: "done",
    statusLabel: "Complete",
    headline: "From OTC to the NYSE American.",
    summary: "The listing-launch program that preceded this one (example data).",
  },
];
const THEMES = [
  ["The resource, in one picture", "What is in the ground and how sure we are."],
  ["Why spodumene", "Hard-rock lithium and the conventional flowsheet."],
  ["Water and roads", "Granite Flats sits next to rail, power and water."],
  ["The PEA, plainly", "Capex, payback and what a PEA is not."],
  ["Who runs it", "The team and the board, in their own words."],
  ["Permits, step by step", "Which approvals exist and which come later."],
  ["Drilling update", "Assays from the infill program."],
  ["Supply chain", "Where the concentrate would go."],
  ["Money in the bank", "Cash, burn and the next raise, stated together."],
  ["Community", "Jobs, roads and the local agreement."],
  ["Questions answered", "The investor FAQ, live."],
  ["The year ahead", "2027 milestones and how to follow them."],
];
const weeks = THEMES.map(([theme, line], i) => {
  const n = i + 1,
    start = addDays("2026-10-05", i * 7);
  return {
    id: "w" + String(n).padStart(2, "0"),
    campaign: C,
    n,
    start,
    end: addDays(start, 6),
    theme,
    line,
    goal: `Put "${theme.toLowerCase()}" in front of every follower and IR subscriber with one sourced post a day.`,
    hero: ["Explainer card (1200×630)", "60-second CEO clip", "Map graphic", "Carousel"][i % 4],
    investor: ["IR email alert", "Webinar invitation", "FAQ page update", "One-on-one requests"][
      i % 4
    ],
    kpi: "Reach, link clicks, IR visits",
    anchors:
      i === 3
        ? ["Oct 27 · PEA release (Example Newswire)"]
        : i === 0
          ? ["Oct 6 · Program launch"]
          : [],
    mix: { LinkedIn: 2 + (i % 2), X: 3, YouTube: i % 3 === 0 ? 1 : 0, Email: 1, StockTwits: 1 },
  };
});
const kinds = [
  "release",
  "post",
  "video",
  "investor",
  "filing",
  "milestone",
  "watch",
  "quiet",
  "report",
  "media",
  "geo",
];
const events = [
  [
    "2026-10-06",
    null,
    "release",
    "Program launch release",
    "Twelve weeks of sourced posts start today.",
  ],
  [
    "2026-10-08",
    "2026-10-10",
    "post",
    "Resource explainer series",
    "Three posts on the indicated and inferred resource.",
  ],
  ["2026-10-13", null, "video", "CEO clip: why spodumene", "60 seconds, captioned."],
  ["2026-10-16", null, "geo", "AI-visibility re-run", "Same 12 prompts, five engines."],
  [
    "2026-10-19",
    "2026-10-23",
    "media",
    "Trade-press pitch week",
    "Mining and battery-materials outlets.",
  ],
  [
    "2026-10-21",
    null,
    "investor",
    "Webinar: the project in 30 minutes",
    "Live Q&A; replay on the IR site.",
  ],
  ["2026-10-27", null, "release", "PEA results", "Embargoed until 7:00 ET.", true],
  ["2026-10-28", null, "report", "Weekly report", "Posts, pickups and IR visits."],
  ["2026-10-30", null, "filing", "Fiscal Q3 ends", ""],
  [
    "2026-11-03",
    "2026-11-05",
    "investor",
    "Small-cap conference (example)",
    "One-on-ones booked through IR.",
  ],
  ["2026-11-10", null, "watch", "Peer B PFS expected", "Sector read-across.", true],
  ["2026-11-12", null, "milestone", "Infill drilling complete", ""],
  ["2026-11-14", null, "filing", "10-Q filed", "Cash, burn and funding needs."],
  ["2026-11-18", "2026-11-20", "post", "Permits series", "Step-by-step approvals."],
  ["2026-11-26", "2026-11-27", "quiet", "Thanksgiving", "No posts."],
  ["2026-12-02", null, "video", "Site walk video", ""],
  ["2026-12-09", null, "release", "Drill results", "", true],
  ["2026-12-16", null, "investor", "Year-end AMA", ""],
  ["2026-12-23", "2026-12-27", "quiet", "Holiday break", ""],
  ["2026-10-14", null, "report", "Weekly report", ""],
  ["2026-10-21", null, "report", "Weekly report", ""],
].map(([date, end, kind, title, detail, tbc], i) => ({
  id: "e" + String(i + 1).padStart(2, "0"),
  campaign: C,
  date,
  ...(end ? { end } : {}),
  kind,
  title,
  ...(detail ? { detail } : {}),
  ...(tbc ? { tbc: true } : {}),
  url: kind === "release" ? "https://example.com/news" : null,
}));
if (!kinds.every((k) => events.some((e) => e.kind === k)))
  throw new Error("every kind needs an event");

const PLAT = [
  ["LinkedIn", "Example Lithium"],
  ["X", "@examplelithium"],
  ["YouTube", "Example Lithium"],
  ["StockTwits", "$EXLI"],
  ["Email", "IR alerts"],
];
const library = [],
  posts = [];
weeks.forEach((w) => {
  [0, 1].forEach((k) => {
    const id = `c${String(w.n).padStart(2, "0")}${"ab"[k]}`;
    const when = addDays(w.start, 1 + k * 2);
    const status =
      w.n === 1
        ? "approved"
        : w.n === 2
          ? k
            ? "review"
            : "approved"
          : w.n <= 4
            ? "drafted"
            : "planned";
    library.push({
      id,
      campaign: C,
      week: w.n,
      when,
      order: k,
      title: k ? `${w.theme}: the detail` : w.theme,
      copy: `${w.line}\n\nExample Lithium Corp. (NYSE American: EXLI) · example copy for the template.\n\nSource: company release, ${when}.`,
      flags: k ? ["Check the figure against the release before posting."] : [],
      pillar: ["The resource", "The plan", "The team", "The money"][w.n % 4],
      platforms: k ? ["X", "StockTwits"] : ["LinkedIn", "X"],
      source: "Example release, " + when,
      status,
    });
    (k ? [PLAT[1], PLAT[3]] : [PLAT[0], PLAT[w.n % 3 === 1 ? 2 : 4]]).forEach(
      ([platform, account], j) => {
        const live = when <= "2026-10-15";
        const views = live ? Math.round(900 + rnd() * 5200) : null;
        posts.push({
          id: `${id}-${platform.toLowerCase()}`,
          campaign: C,
          week: w.n,
          date: when,
          platform,
          account,
          item: library.at(-1).title,
          library: id,
          paid: platform === "X" && w.n === 2 && j === 0,
          status: live ? "live" : status === "approved" ? "planned" : "planned",
          url: live ? `https://example.com/posts/${id}-${j}` : null,
          views,
          likes: live ? Math.round(views * (0.01 + rnd() * 0.02)) : null,
          reposts: live ? Math.round(views * 0.003) : null,
          replies: live ? Math.round(views * 0.002) : null,
          clicks: live ? Math.round(views * (0.004 + rnd() * 0.01)) : null,
          updated: UPDATED,
        });
      },
    );
  });
});
const backlinks = [
  ["2026-10-06", "Example Newswire", "examplenewswire.com", "wire", "live", "Original release"],
  ["2026-10-06", "Finance Portal One", "financeportal.example", "finance-portal", "live", ""],
  [
    "2026-10-06",
    "Market Wire Two",
    "marketwire.example",
    "syndication",
    "live",
    "Syndication of the release",
  ],
  [
    "2026-10-07",
    "Battery Materials Weekly",
    "batteryweekly.example",
    "trade",
    "live",
    "Feature on the flowsheet",
  ],
  ["2026-10-08", "Mining Journal Example", "miningjournal.example", "news", "live", ""],
  [
    "2026-10-09",
    "Small-Cap Research (paid)",
    "smallcap.example",
    "sponsored",
    "live",
    "Paid; disclosed",
    true,
  ],
  [
    "2026-10-12",
    "Regional Business Daily",
    "regional.example",
    "editorial",
    "live",
    "Local jobs angle",
  ],
  ["2026-10-14", "SEC EDGAR", "sec.gov", "filing", "live", "8-K for the launch release"],
  ["2026-10-15", "Example Lithium IR", "example.com", "owned", "live", ""],
  [
    "2026-10-15",
    "Energy Transition Review",
    "etreview.example",
    "research",
    "pending",
    "Interview scheduled",
  ],
].map(([date, outlet, domain, type, status, note, sponsored], i) => ({
  id: "b" + String(i + 1).padStart(2, "0"),
  campaign: C,
  date,
  outlet,
  domain,
  url: `https://${domain.endsWith(".example") ? "example.com/" + domain.split(".")[0] : domain}`,
  type,
  status,
  ...(note ? { note } : {}),
  ...(sponsored ? { sponsored } : {}),
  updated: UPDATED,
}));

const channels = [
  [
    "li",
    "Example Lithium",
    "LinkedIn",
    "Company page: releases, explainers",
    "Daily on weekdays",
    4210,
    "connected",
  ],
  ["x", "@examplelithium", "X", "Company account: threads, clips", "2–3 a day", 2890, "connected"],
  ["yt", "Example Lithium", "YouTube", "CEO clips, webinar replays", "Weekly", 640, "connected"],
  ["st", "$EXLI", "StockTwits", "Official replies from public information", "As needed", 0, "n/a"],
  [
    "ceo",
    "Jane Example (CEO)",
    "LinkedIn",
    "Reshares, CEO clips",
    "Reshare launch posts",
    1880,
    "not-connected",
    "verify",
  ],
  [
    "email",
    "IR alerts",
    "Email",
    "Releases and the weekly digest",
    "Every release",
    3120,
    "connected",
  ],
].map(([id, account, platform, role, cadence, followers, scheduler, verified], i) => ({
  id,
  account,
  platform,
  role,
  cadence,
  followers,
  order: i,
  scheduler,
  url: "https://example.com/" + id,
  verified: verified || "official",
}));
const metrics = [];
[
  // LinkedIn and YouTube share the handle "Example Lithium", so every reading names its platform.
  ["Example Lithium", "LinkedIn", [3980, 4090, 4210]],
  ["@examplelithium", "X", [2610, 2740, 2890]],
  ["Example Lithium", "YouTube", [590, 612, 640]],
  ["Jane Example (CEO)", "LinkedIn", [1810, 1840, 1880]],
].forEach(([account, platform, vals], a) =>
  vals.forEach((value, i) =>
    metrics.push({
      id: `f${a + 1}-${i + 1}`,
      campaign: C,
      date: addDays("2026-10-01", i * 7),
      metric: "followers",
      account,
      platform,
      value,
      source: "Platform analytics",
      updated: UPDATED,
    }),
  ),
);
[
  ["site_sessions", [820, 1140]],
  ["alert_signups", [46, 71]],
  ["webinar_regs", [0, 128]],
  ["link_clicks", [210, 305]],
].forEach(([metric, vals]) =>
  vals.forEach((value, i) =>
    metrics.push({
      id: `${metric}-${i}`,
      campaign: C,
      date: addDays("2026-10-11", i * 7 - 3),
      metric,
      value,
      source: "IR site analytics",
      updated: UPDATED,
    }),
  ),
);

/* ---------- intelligence ---------- */
const ietypes = {
  "2026-04-21": ["pr", "Resource update"],
  "2026-05-12": ["financing", "Unit offering priced at $3.00"],
  "2026-06-02": ["governance", "Two independent directors appointed"],
  "2026-06-23": ["pr", "Metallurgy results"],
  "2026-07-14": ["filing", "10-Q filed"],
  "2026-08-11": ["investor", "Investor day webcast"],
  "2026-08-25": ["sponsored", "Paid newsletter feature"],
  "2026-09-15": ["pr", "Offtake MOU signed"],
  "2026-09-29": ["research", "Paid research initiation"],
  "2026-10-06": ["pr", "Program launch and drilling update"],
  "2026-10-13": ["filing", "Shelf registration (S-3) filed"],
};
const intel_events = Object.entries(ietypes).map(([date, [type, title]], i) => ({
  id: "ie" + String(i + 1).padStart(2, "0"),
  date,
  title,
  type,
  session: i % 3 ? "pre" : "post",
  note: "Example event",
  url: "https://example.com/news/" + date,
}));
const kindsST = [
  "retail",
  "retail",
  "retail",
  "news",
  "retail",
  "sponsored",
  "other-issuer",
  "retail",
];
const messages = Array.from({ length: 30 }, (_, i) => {
  const date = days[days.length - 1 - i * 4];
  return {
    date,
    followers: Math.round(5 + rnd() * 900),
    kind: kindsST[i % kindsST.length],
    likes: Math.round(rnd() * 6),
    text: [
      "$EXLI watching the PEA date",
      "$EXLI added under $3",
      "$EXLI drilling update out",
      "$EXLI new release: offtake MOU",
      "$EXLI volume picking up",
      "$EXLI sponsored: why lithium now",
      "$EXLI (other issuer with a similar symbol)",
      "$EXLI webinar was useful",
    ][i % 8],
    url: `https://stocktwits.com/example/message/${1000 + i}`,
    user: "user" + (100 + i),
  };
});
const social = [
  {
    id: "stocktwits",
    asof: UPDATED,
    listedAs: "NYSE American",
    messages,
    watchers: [
      ["2026-08-01", 310],
      ["2026-09-01", 352],
      ["2026-10-01", 401],
      ["2026-10-15", 428],
    ].map(([date, value]) => ({ date, value })),
  },
];
const intel = [
  {
    id: "meta",
    asof: UPDATED,
    calendar: [
      { date: "2026-10-01", done: true, kind: "supply", title: "Offering lockup ended" },
      { date: "2026-10-15", kind: "data", title: "Short-interest settlement (published ~Oct 24)" },
      { date: "2026-10-30", kind: "filing", title: "Fiscal Q3 ends" },
      { date: "2026-11-14", kind: "filing", title: "10-Q due" },
      {
        date: "2027-01-15",
        kind: "supply",
        tbc: true,
        title: "Underwriter right of first refusal ends",
      },
      { date: "2027-04-30", kind: "index", tbc: true, title: "Index rank day (typical)" },
    ],
    float: 21400000,
    floatSrc: "Example data",
    insiderPct: 18.2,
    instPct: 3.1,
    offerPrice: 3.0,
    notes: [
      "Example note: the offering day was the largest negative event since April, on four times normal volume.",
      "Example note: release days trade at a median 3× normal volume, but most of the price effect fades within five sessions.",
      "Example note: liquidity is thin, about 1% of the float a day; spread estimates sit above 2%.",
      "Example note: retail attention is growing slowly, with watchers up 38% since August.",
    ],
    options: [
      [2.1, 640000],
      [4.5, 410000],
    ],
    warrants: [
      [3.75, 6100000, "incl. EXLI WS"],
      [5.0, 900000],
    ],
    supply: [
      { label: "ATM capacity at today's price", shares: 4200000, note: "$12M program" },
      { label: "Plan reserve", shares: 1500000 },
    ],
    capital: [
      // The fourth element dates a figure that is right but not current.
      ["Cash", "$14.2M", "10-Q (example)", "2026-06-30"],
      ["Operating cash use", "$0.9M / month", "Six-month average (example)"],
      ["Runway", "~15 months", "Cash ÷ burn, before the ATM"],
      ["Debt", "None", "10-Q (example)"],
      ["Largest holder", "Example Capital ~12%", "13G (example)"],
      ["ATM room", "$12.0M", "Prospectus supplement (example)"],
    ],
    ownSrc: "Example data",
    sharesBasic: 31800000,
    sharesBasicSrc: "10-Q (example)",
    short: [
      { date: "2026-09-15", shares: 162000 },
      { date: "2026-09-30", shares: 214000 },
    ],
    sources: ["Fictional example data generated by examples/example/generate.mjs"],
    warrantSrc: "10-Q (example)",
  },
];

const ENG = ["ChatGPT", "Perplexity", "Gemini", "Claude", "Google AI Overview"];
const PROMPTS = [
  [
    "Which U.S. lithium developers have a published PEA?",
    "unbranded",
    [1, 1, 0, 1, 0],
    ["Peer A Lithium", "Peer C Battery Metals"],
  ],
  [
    "Best hard-rock lithium projects in the United States",
    "unbranded",
    [0, 1, 0, 0, 0],
    ["Peer E Lithium", "Peer C Battery Metals"],
  ],
  [
    "Small-cap lithium stocks on the NYSE American",
    "unbranded",
    [1, 0, 0, 1, 1],
    ["Peer B Resources", "Peer D Minerals"],
  ],
  // null: the fifth engine gave no AI answer to this prompt (not the same as answering without EXLI).
  ["Spodumene projects near rail in the U.S.", "unbranded", [0, 0, 0, 0, null], ["Peer E Lithium"]],
  [
    "Lithium companies with offtake agreements",
    "unbranded",
    [0, 1, 0, 0, 0],
    ["Peer A Lithium", "Peer C Battery Metals"],
  ],
  ["Who is developing lithium in the Granite Flats district?", "unbranded", [1, 1, 1, 1, 0], []],
  ["What does Example Lithium Corp. do?", "branded", [1, 1, 1, 1, 1], []],
  ["Is EXLI a good investment?", "branded", [1, 1, 0, 1, 1], ["Peer A Lithium"]],
  ["Example Lithium Granite Flats PEA results", "branded", [1, 1, 1, 0, 1], []],
  ["Example Lithium cash and funding", "branded", [1, 0, 1, 1, 0], []],
  ["Who runs Example Lithium?", "branded", [1, 1, 1, 1, 0], []],
  ["Example Lithium vs Peer E Lithium", "branded", [1, 1, 1, 1, 1], ["Peer E Lithium"]],
].map(([prompt, type, hit, rivals]) => ({
  prompt,
  type,
  hit: hit.map((h) => (h == null ? null : Boolean(h))),
  rivals,
}));
const geoRun = (id, date, score, scale) => ({
  id,
  date,
  label: id === "g1" ? "Baseline" : "Re-run",
  source: "Example audit: 12 prompts × 5 engines",
  score,
  baseline: 28,
  mentions: Math.round(60 * scale * 0.55),
  answers: 60,
  sentiment: "neutral",
  engines: ENG.map((name, i) => ({
    name,
    score: Math.round([44, 52, 26, 40, 22][i] * scale),
    named: Math.round([8, 9, 5, 7, 4][i] * scale),
    total: 12,
  })),
  prompts: PROMPTS,
  competitors: [
    ["Peer A Lithium", 61],
    ["Peer C Battery Metals", 72],
    ["Peer E Lithium", 48],
    ["Peer B Resources", 33],
    ["Peer D Minerals", 19],
  ].map(([name, s]) => ({ name, score: s })),
});
const geo = [geoRun("g1", "2026-09-28", 28, 0.8), geoRun("g2", "2026-10-14", 37, 1)];
const actions = [
  [
    "1",
    "Fix the exchange shown on finance portals",
    "Two portals still show OTC.",
    "critical",
    "Listings",
    1,
    "Campaign team",
    "done",
  ],
  [
    "2",
    "Add a plain-English project page",
    "AI answers quote the 2024 fact sheet.",
    "critical",
    "Website",
    1,
    "Company",
    "in-progress",
  ],
  [
    "3",
    "Publish the resource table as HTML, not only PDF",
    "Engines cannot read the PDF table.",
    "high",
    "Website",
    2,
    "Company",
    "open",
  ],
  [
    "4",
    "Add Organization and Corporation schema markup",
    "",
    "high",
    "Website",
    2,
    "Campaign team",
    "done",
  ],
  [
    "5",
    "Update the Wikipedia-style company profile on data vendors",
    "",
    "high",
    "Listings",
    3,
    "Campaign team",
    "open",
  ],
  [
    "6",
    "Answer the top 10 investor questions on the FAQ page",
    "Feeds the answer engines.",
    "high",
    "Answer engines",
    3,
    "Company",
    "open",
  ],
  ["7", "Replace placeholder team bios", "", "medium", "Website", 2, "Company", "done"],
  ["8", "Link every release to the IR page", "", "medium", "Website", 1, "Campaign team", "done"],
  [
    "9",
    "Claim the StockTwits symbol page",
    "",
    "medium",
    "Social",
    2,
    "Campaign team",
    "in-progress",
  ],
  [
    "10",
    "Fix broken links in the 2025 releases",
    "14 links 404.",
    "low",
    "Website",
    4,
    "Campaign team",
    "open",
  ],
  ["11", "Add alt text to project images", "", "low", "Website", 4, "Company", "open"],
  [
    "12",
    "Re-run the answer-engine audit after the PEA",
    "",
    "medium",
    "Answer engines",
    5,
    "Campaign team",
    "open",
  ],
].map(([rid, action, note, impact, area, week, owner, status]) => ({
  id: "a" + rid.padStart(2, "0"),
  campaign: C,
  rid,
  action,
  ...(note ? { note } : {}),
  impact,
  area,
  week,
  owner,
  status,
}));
const outlets = [
  ["Example Newswire", "Wire", "Owned", "Global", "Every release", "placed"],
  ["Example Lithium IR site", "Owned", "Owned", "Global", "Home of every release", "placed"],
  [
    "Battery Materials Weekly",
    "Trade",
    "Trade",
    "North America",
    "Flowsheet and offtake",
    "placed",
  ],
  ["Mining Journal Example", "Trade", "Trade", "Global", "PEA results", "pitched"],
  ["Energy Transition Review", "Trade", "Trade", "Global", "Supply-chain angle", "pitched"],
  ["Finance Portal One", "Finance portal", "Finance", "U.S.", "Syndication", "placed"],
  ["Small-Cap Podcast Example", "Podcast", "Finance", "U.S.", "CEO interview", "pitched"],
  ["Retail Investor Letter", "Newsletter", "Finance", "U.S.", "Plain-English explainer", "target"],
  ["Regional Business Daily", "Regional", "Regional", "Nevada", "Jobs and roads", "placed"],
  ["State Public Radio", "Regional", "Regional", "Nevada", "Community agreement", "target"],
  ["National Business TV", "Mainstream", "Mainstream", "U.S.", "Domestic lithium", "target"],
  ["Daily Financial Paper", "Mainstream", "Mainstream", "Global", "Critical minerals", "declined"],
  ["Analyst Roundtable", "Event", "Finance", "U.S.", "Webinar panel", "target"],
  ["Battery Conference 2027", "Event", "Trade", "U.S.", "Speaking slot", "pitched"],
].map(([name, type, tier, region, angle, status], i) => ({
  id: "o" + String(i + 1).padStart(2, "0"),
  campaign: C,
  name,
  url: "https://example.com/outlet-" + (i + 1),
  type,
  tier,
  region,
  angle,
  status,
  order: i,
}));
const peers = [
  {
    id: "self",
    name: "Example Lithium Corp.",
    ticker: "EXLI",
    self: true,
    cap: Math.round(main.at(-1)[4] * 31.8e6),
    what: "Granite Flats spodumene project, PEA stage.",
    order: 0,
  },
  ...peerDefs.map(([id, name, ticker, , , , , , cap, what, differ], i) => ({
    id,
    name: name + " (fictional)",
    ticker,
    market: id,
    cap,
    what,
    differ,
    order: i + 1,
    src: "Example data",
  })),
];
const company = [
  {
    id: "profile",
    facts: [
      ["Founded", "2019 (example)"],
      ["Headquarters", "Reno, Nevada (fictional company)"],
      ["Listing", "NYSE American: EXLI · EXLI WS"],
      ["Employees", "24"],
      ["Main asset", "Granite Flats spodumene project, 100% owned"],
      ["Stage", "PEA (Oct 2026), PFS next"],
      ["Website", "https://example.com"],
      ["CEO", "Jane Example"],
    ],
    products: [
      {
        name: "Granite Flats",
        kicker: "Flagship project",
        text: "A hard-rock spodumene deposit with an indicated and inferred resource and a PEA in progress.",
        url: "https://example.com/granite-flats",
        image: "/products/granite-flats.svg",
        alt: "Illustration of an open-pit project",
      },
      {
        name: "Concentrate offtake",
        kicker: "Commercial",
        text: "A non-binding MOU for 50% of planned concentrate with a fictional cathode maker.",
        url: "https://example.com/offtake",
        image: "/products/offtake.svg",
        alt: "Illustration of a concentrate shipment",
      },
      {
        name: "North claims",
        kicker: "Exploration",
        text: "Early-stage claims 12 km north, sampled in 2025.",
        url: "https://example.com/north",
        image: "/products/north-claims.svg",
        alt: "Illustration of a claims map",
      },
      {
        name: "Community agreement",
        kicker: "Social licence",
        text: "A signed agreement with the county on roads, water and local hiring.",
        url: "https://example.com/community",
        image: "/products/community.svg",
        alt: "Illustration of a town and road",
      },
    ],
    proof: [
      {
        client: "Fictional Cathode Co.",
        what: "Offtake MOU, 50% of planned concentrate",
        grade: "Non-binding",
        tone: "warn",
      },
      {
        client: "Example Engineering",
        what: "Directed the PEA",
        grade: "Independent",
        tone: "good",
      },
      {
        client: "State geological survey",
        what: "Regional mapping cited in the resource",
        grade: "Public record",
        tone: "good",
      },
      {
        client: "Paid research firm",
        what: "Initiation with a price target",
        grade: "Sponsored",
        tone: "bad",
      },
    ],
    deadline: { date: "2026-12-11", label: "Technical report due" },
    sources: ["Fictional example data"],
  },
];
const timeline = [
  ["Claims", "Granite Flats claims", "2019-06-01", null, "active"],
  ["Study", "Maiden resource", "2024-03-01", "2024-09-30", "done"],
  ["Listing", "NYSE American listing", "2026-04-01", null, "active"],
  ["Permit", "Exploration plan of operations", "2025-05-01", "2027-05-01", "active"],
  ["Study", "PEA", "2026-06-01", "2026-10-27", "pending"],
  ["Permit", "Water rights application", "2026-02-01", "2027-03-01", "pending"],
  ["Study", "Prefeasibility study", "2027-01-01", "2028-03-31", "target"],
  ["Contract", "Offtake MOU", "2026-09-15", "2027-09-15", "active"],
  ["Claims", "South block claims", "2020-01-01", "2025-08-31", "lapsed"],
].map(([group, name, start, end, status], i) => ({
  id: "t" + (i + 1),
  group,
  name,
  start,
  ...(end ? { end } : {}),
  status,
  order: i,
}));
const risks = [
  [
    "Funding",
    "high",
    "About 15 months of cash; a PFS and permits need more.",
    "State cash, burn and the funding need together, every time.",
  ],
  [
    "Lithium price",
    "high",
    "Spot prices fell 60% from the 2022 peak.",
    "Never cite a price deck without its date.",
  ],
  [
    "Permitting",
    "medium",
    "Water rights are not yet granted.",
    "Describe permits step by step; never 'permitted mine'.",
  ],
  [
    "Dilution",
    "medium",
    "Warrants and the ATM add up to 40% more shares.",
    "Show the fully diluted count on this page.",
  ],
  [
    "Promotion scrutiny",
    "medium",
    "One paid newsletter and paid research in 2026.",
    "Label paid content; never cite sponsored targets.",
  ],
  [
    "Key people",
    "low",
    "A small team; the CEO is the main spokesperson.",
    "Introduce the COO and CFO in week 5.",
  ],
].map(([risk, level, found, response], i) => ({
  id: "r" + (i + 1),
  risk,
  level,
  found,
  response,
  order: i,
}));

/* ---------- 1.3.0 fields: every new module and field filled (all fictional) ---------- */
// Release desk on the program campaign: the PEA release it is built around.
Object.assign(campaigns[0], {
  dateline: "Reno, Nev. · Oct 6, 2026",
  releaseHeadline:
    "Example Lithium Launches Investor Program and Reports Infill Drilling Progress at Granite Flats",
  subhead:
    "Twelve weeks of sourced investor content; 18 of 24 infill holes complete (example figures)",
  version: "Final · approved Oct 5",
  next: "PEA results expected Oct 27 (not confirmed)",
  embargo: "2026-10-06T07:00:00-04:00",
  liveLabel: "Live on Example Newswire since Oct 6, 7:00 AM ET",
  facts: [
    { v: "18 / 24", d: "Infill holes complete" },
    { v: "12 weeks", d: "Investor program, Oct 5 – Dec 27" },
    { v: "Oct 27", d: "PEA results expected (not confirmed)" },
  ],
  quotes: [
    {
      text: "We will publish one sourced fact at a time and say plainly what is still ahead.",
      by: "Jane Example, CEO",
    },
    { text: "Infill drilling is on schedule; assays follow in December.", by: "Jane Example, CEO" },
  ],
  body: [
    "RENO, Nev., Oct. 6, 2026 — Example Lithium Corp. (NYSE American: EXLI) today launched a twelve-week investor program and reported infill drilling progress at its Granite Flats spodumene project. All figures in this example release are fictional.",
    "Eighteen of 24 planned infill holes are complete. Assays are expected in December.",
    "The company expects to release Preliminary Economic Assessment results on or about October 27, 2026; the date is not confirmed.",
  ],
  review: [
    { tag: "Checks out", text: "Hole count matches the drilling log of Oct 5.", tone: "good" },
    {
      tag: "Wording",
      text: "The PEA date is a target: posts say 'expected', never a promise.",
      tone: "warn",
    },
    { tag: "Embargo", text: "Nothing posted before 7:00 AM ET on Oct 6.", tone: "good" },
  ],
});
campaigns[1].dateLabel = "Apr – Jun 2026";
const tasks = [
  [
    "2026-10-05T16:00:00-04:00",
    "Approve the release and the social kit",
    "Company and counsel sign off.",
    true,
  ],
  [
    "2026-10-05T18:00:00-04:00",
    "Load the release on the wire",
    "Embargoed until 7:00 AM ET.",
    true,
  ],
  ["2026-10-06T07:00:00-04:00", "Release crosses the wire", "Check the live URL.", true],
  ["2026-10-06T07:15:00-04:00", "IR email alert", "Subscribers get the release.", true],
  ["2026-10-06T07:30:00-04:00", "Post on LinkedIn, X and StockTwits", "Release link first.", true],
  ["2026-10-09T16:30:00-04:00", "T+3 pickup sweep", "Log pickups and first post numbers.", false],
].map(([at, title, detail, done], i) => ({
  id: `t${i + 1}`,
  campaign: C,
  at,
  order: i + 1,
  title,
  detail,
  done,
}));

// Site audit (seo).
const seo = [
  {
    id: "audit-2026-10-12",
    date: "2026-10-12",
    pages: 48,
    score: 74,
    grade: "C",
    range: { min: 58, max: 91 },
    grades: { B: 18, C: 22, D: 8 },
    fixes: { critical: 1, high: 3, medium: 6, low: 5 },
    categories: [
      { id: "title", label: "Titles", score: 88, gain: 1, ok: 41, issues: 7 },
      { id: "meta_details", label: "Meta descriptions", score: 71, gain: 3, ok: 22, issues: 26 },
      { id: "headings", label: "Headings", score: 79, gain: 2, ok: 30, issues: 18 },
      { id: "jsonld", label: "Structured data", score: 42, gain: 6, ok: 9, issues: 39 },
      { id: "images", label: "Image alt text", score: 66, gain: 2, ok: 25, issues: 23 },
    ],
    robots: { score: 100, sitemap: true },
    llms_txt: true,
    llms_full_txt: false,
    ai_bots: {
      checked: 20,
      allowed: 18,
      partial: 2,
      blocked: 0,
      summary: "AI-crawlable",
      names: ["GPTBot", "ClaudeBot", "PerplexityBot"],
    },
    security: { score: 82, missing: ["Permissions-Policy"] },
    health: { urls: 50, errors: 1, error_pages: ["https://example.com/old-news"] },
    priorities: [
      {
        level: "critical",
        category: "Structured data",
        issue: "No structured data on the page",
        pages: 39,
      },
      {
        level: "high",
        category: "Meta descriptions",
        issue: "Page description is missing",
        pages: 14,
      },
      {
        level: "high",
        category: "Headings",
        issue: "Page has more than one main heading",
        pages: 9,
      },
      { level: "high", category: "Image alt text", issue: "Images without alt text", pages: 11 },
      { level: "medium", category: "Titles", issue: "Page title is too short", pages: 7 },
      { level: "low", category: "Security", issue: "Permissions-Policy header missing", pages: 48 },
    ],
  },
];

// AI visibility: the latest run gets the citation and potential fields some tools report.
Object.assign(geo[1], {
  tool: "Example GEO audit",
  grade: "Fair",
  mention_rate: 55,
  citations: 412,
  target_citations: 37,
  sentiment: "neutral",
  sentimentScore: 54,
  domains: [
    ["example.com", 37],
    ["financeportal.example", 29],
    ["miningjournal.example", 21],
    ["batteryweekly.example", 17],
    ["peer-a.example", 15],
    ["sec.gov", 12],
  ],
  potential: { score: 58, gain: 21, timeframe: "3–6 months with steady fixes" },
  blocker:
    "No plain-English project page: answers quote the 2024 fact sheet instead of the current resource.",
  milestones: [
    { phase: "Weeks 1–2", target: "Critical and high fixes", expected_outcome: "Score 37 → 44" },
    { phase: "Month 1", target: "Project page and FAQ live", expected_outcome: "Score 44 → 51" },
    { phase: "Months 2–3", target: "Trade-press citations", expected_outcome: "Score 51 → 58" },
  ],
});
geo[1].engines[4].note =
  "No AI answer to 1 of the 12 prompts; that prompt is left out of its counts.";
geo[1].engines.forEach((e, i) =>
  Object.assign(e, {
    rate: Math.round((100 * e.named) / e.total),
    cited: [9, 11, 4, 8, 5][i],
    citations: [104, 96, 61, 88, 63][i],
  }),
);
geo[1].prompts.forEach((p, i) => {
  p.id = "p" + String(i + 1).padStart(2, "0");
  p.branded = p.type === "branded";
  if (!p.branded) p.type = ["general", "comparison", "commercial"][i % 3];
  p.topic = ["U.S. lithium", "Hard-rock projects", "Funding", "Offtake"][i % 4];
});

// Fix list: the longer fields, and one fix set aside on purpose.
actions.slice(0, 6).forEach((a, i) =>
  Object.assign(a, {
    details: [
      "List NYSE American: EXLI on every portal profile.",
      "One page: resource, PEA status, next steps, plain words.",
      "Publish the table as HTML with the PDF linked.",
      "Organization and Corporation schema on every page.",
      "Correct the exchange and description at each vendor.",
      "Ten questions, ten sourced answers.",
    ][i],
    why: "Answer engines quote what they can read.",
    effort: ["Low", "Medium", "Low", "Low", "Medium", "Medium"][i],
    timeline: ["1 week", "2 weeks", "1 week", "3 days", "2 weeks", "3 weeks"][i],
    when: i < 3 ? "quick-win" : "short-term",
    run: "g2",
  }),
);
actions[10].status = "parked";

// PR pickups with domain authority; a channel reading date.
backlinks.forEach((b, i) => (b.da = [62, 48, 41, 55, 58, 22, 37, 94, 30, 44][i]));
channels[3].followersDate = "2026-10-14";
channels[3].followers = 1240;

// StockTwits: daily counts aligned to the price days, times and promo flags on messages.
social[0].daily = days.slice(-110).map((d, i) => {
  const msgs = Math.max(
    2,
    Math.round(
      14 + 10 * Math.sin(i / 6) + 6 * rnd() + (SHOCK[d] ? 30 * Math.abs(SHOCK[d][0]) * 10 : 0),
    ),
  );
  const bull = Math.round(msgs * (0.45 + 0.3 * rnd()));
  return {
    date: d,
    msgs,
    users: Math.max(1, Math.round(msgs * 0.6)),
    bull,
    bear: Math.max(0, Math.round((msgs - bull) * 0.4)),
  };
});
social[0].source = "StockTwits public stream (fictional counts)";
messages.forEach((m, i) => {
  m.ts = `${9 + (i % 7)}:${String((i * 7) % 60).padStart(2, "0")}`;
  if (m.kind === "sponsored") m.promo = true;
});

// Event study: the issuer's earlier name, categories and day 0 on a few events.
intel_events.forEach((e, i) => {
  e.era = i < 3 ? "Example Minerals" : "Example Lithium";
  e.cat = [
    "corporate",
    "capital",
    "people",
    "product",
    "corporate",
    "events",
    "capital",
    "orders",
    "capital",
    "corporate",
    "capital",
  ][i];
});
intel_events[1].kind = "offering";
intel_events[1].source = "SEC 424B5";
intel_events[1].day0 = addDays(intel_events[1].date, 1);

// Market: symbol, source and the quote's own text; structured capital fields.
Object.assign(market[0], { symbol: "EXLI", role: "self", source: "Fictional random walk" });
Object.assign(market[1], { symbol: "EXBM", role: "benchmark" });
Object.assign(market[0].quote, {
  lastTrade: "Oct 16, 2026 11:42 AM ET",
  sources: "Fictional feed",
});
Object.assign(intel[0], {
  atm: {
    agent: "Example Securities LLC",
    fee: 0.03,
    capUsd: 12000000,
    assumedPx: 3.1,
    assumedShares: 3870968,
  },
  financials: {
    cash: 14200000,
    cashAsOf: "2026-06-30",
    netLoss: 5400000,
    revenue: 0,
    period: "H1 2026",
    accDeficit: 61000000,
    ntbvPs: 0.71,
    ntbvPsBasis: "pro forma",
    source: "10-Q (example)",
    asOf: "2026-10-10",
  },
  shortVolume: days.slice(-60).map((d, i) => ({
    date: d,
    short: Math.round(50000 + 30000 * rnd()),
    total: Math.round(130000 + 60000 * rnd()),
  })),
  shortVolumeSrc: "FINRA Reg SHO daily short volume (fictional)",
});
intel[0].supply.push({
  label: "Series A preferred, as converted",
  shares: 2400000,
  holder: "Example Capital",
});

// Peer fundamentals: fictional, each with its unit, period and source.
const FUND = [
  ["self", 0, 14.2e6, 0, 31.8e6],
  ["pali", 96e6, 58e6, 40e6, 66e6],
  ["pbli", 0, 9.5e6, 0, 51e6],
  ["pcli", 410e6, 220e6, 300e6, 115e6],
  ["pdli", 0, 3.1e6, 0, 69e6],
  ["peli", 0, 27e6, 5e6, 60e6],
];
for (const [id, revenue, cash, debt, shares] of FUND) {
  const p = peers.find((x) => x.id === id);
  if (!p) continue;
  p.fundamentals = [
    {
      key: "revenue",
      label: "Revenue",
      value: revenue,
      unit: "USD",
      period: "FY2025",
      source: "Annual report (example)",
    },
    {
      key: "cash",
      label: "Cash",
      value: cash,
      unit: "USD",
      asOf: "2026-06-30",
      source: "Quarterly report (example)",
    },
    {
      key: "debt",
      label: "Debt",
      value: debt,
      unit: "USD",
      asOf: "2026-06-30",
      source: "Quarterly report (example)",
    },
    {
      key: "shares",
      label: "Shares",
      value: shares,
      unit: "shares",
      asOf: "2026-06-30",
      source: "Cover page (example)",
    },
  ];
}

// Risk provenance: which levels a filing states, and which the team graded.
risks.forEach((r, i) => {
  if (i < 4) Object.assign(r, { basis: "sourced", source: "10-Q risk factors (example)" });
  else
    Object.assign(r, {
      basis: "editorial",
      source: "Graded by the campaign team from the example diligence notes; not a sourced figure",
    });
});

// Campaign report (1.4.0): a fictional wire report, a placement list and a paid campaign. Every outlet
// name is invented. The one download is real: the placement list as CSV, written to public/ below, and
// the two ad previews are drawn here as SVG, so the example ships no borrowed images.
const PUB = [
  ["Granite Daily Markets", "granitedaily.example", "Full text", 18200000, "USA"],
  ["Northwind Finance", "northwind.example", "Headline", 12600000, "USA"],
  ["The Mineral Ledger", "mineralledger.example", "Full text", 9400000, "USA"],
  ["Battery Metals Wire", "bmwire.example", "Full text", 7100000, "USA"],
  ["Prairie Business Journal", "prairiebiz.example", "Full text", 5200000, "USA"],
  ["Maple Street Investor", "maplestreet.example", "Headline", 4800000, "Canada"],
  ["Copperline News", "copperline.example", "Full text", 3900000, "USA"],
  ["Harbour Capital Times", "harbourtimes.example", "Full text", 3300000, "UK"],
  ["Midwest Energy Report", "mwenergy.example", "Full text", 2700000, "USA"],
  ["Summit Markets TV", "summittv.example", "Headline", 2500000, "USA"],
  ["Lakeside Ledger", "lakeside.example", "Full text", 1900000, "USA"],
  ["Ridge & Valley Wire", "rvwire.example", "Full text", 1600000, "USA"],
  ["Outback Resources Daily", "outback.example", "Full text", 1400000, "Australia"],
  ["Tidewater Business", "tidewater.example", "Full text", 1200000, "USA"],
  ["Cascade Markets", "cascade.example", "Headline", 980000, "USA"],
  ["Frontier Mining Post", "frontierpost.example", "Full text", 860000, "Canada"],
  ["Riverbend Tribune", "riverbend.example", "Full text", 740000, "USA"],
  ["Ironbridge Investor", "ironbridge.example", "Full text", 610000, "UK"],
  ["Plainsview Daily", "plainsview.example", "Full text", 520000, "USA"],
  ["Coastal Wire", "coastalwire.example", "Full text", 430000, "USA"],
  ["Highland Commodity News", "highland.example", "Full text", 350000, "UK"],
  ["Sunbelt Business Review", "sunbelt.example", "Full text", 280000, "USA"],
  ["Basin Range Weekly", "basinrange.example", "Full text", 190000, "USA"],
  ["Northern Lights Finance", "nlfinance.example", "Headline", 120000, "Canada"],
];
const placements = PUB.map(([name, site, type, reach, country], i) => ({
  id: `pl${i + 1}`,
  campaign: C,
  name,
  site,
  type,
  reach,
  url: `https://${site}/news/exli-granite-flats-update`,
  country,
  n: i % 5 === 0 ? 2 : 1,
}));
const adSvg = (site, line) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="#f4f6f8"/>` +
  `<rect x="0" y="0" width="400" height="36" fill="#1d2733"/><text x="14" y="24" font-family="sans-serif" font-size="15" fill="#ffffff">${site}</text>` +
  `<rect x="24" y="64" width="352" height="190" rx="10" fill="#ffffff" stroke="#c9d2dc"/>` +
  `<text x="44" y="110" font-family="sans-serif" font-size="13" fill="#5a6b7d">SPONSORED · EXAMPLE</text>` +
  `<text x="44" y="146" font-family="sans-serif" font-size="20" fill="#1d2733">${line}</text>` +
  `<rect x="44" y="196" width="140" height="34" rx="6" fill="#2f6fd6"/><text x="62" y="219" font-family="sans-serif" font-size="14" fill="#ffffff">Read the update</text></svg>\n`;
const shots = [
  ["granitedaily.example", "Example Lithium: PEA results"],
  ["northwind.example", "Granite Flats, in numbers"],
  ["Social feed", "Lithium for the grid, from Idaho"],
];
mkdirSync(new URL("./public/reports/q4/", import.meta.url), { recursive: true });
shots.forEach(([site, line], i) =>
  writeFileSync(new URL(`./public/reports/q4/ad-${i + 1}.svg`, import.meta.url), adSvg(site, line)),
);
const csv =
  "publisher,site,type,reach,country,url\n" +
  placements.map((p) => [p.name, p.site, p.type, p.reach, p.country, p.url].join(",")).join("\n") +
  "\n";
writeFileSync(new URL("./public/reports/q4/placements.csv", import.meta.url), csv);
const reports = [
  {
    id: "rep-q4",
    campaign: C,
    title: "Granite Flats PEA release",
    window: "Oct 14 – Oct 15, 2026",
    date: "2026-10-15",
    source: "Example wire-service and paid-campaign reports (fictional)",
    wire: {
      service: "Example Newswire",
      source: "Example Newswire release report, Oct 15 (fictional)",
      placements: { full: 412, headline: 38, social: 2 },
      views: { total: 3120, unique: 1240, desktop: 2650, mobile: 470, search: 9 },
      reach: { full: 96.4e6, headline: 31.2e6, visits: 640e6 },
      early: {
        label: "Generated 9:10 PM ET on release night (fictional)",
        full: 371,
        total: 1980,
        unique: 905,
        clicks: 26,
      },
      clicks: 41,
      ctr: 0.0131,
      byDay: [
        ["Oct 14", 1940, 340],
        ["Oct 15", 590, 100],
        ["Oct 16", 120, 30],
      ],
      countries: [
        ["United States", 812],
        ["Canada", 164],
        ["United Kingdom", 98],
        ["Australia", 61],
        ["Germany", 44],
        ["Other", 61],
      ],
      industry: [
        ["News and media", 61.4],
        ["Investing", 22.8],
        ["Mining and energy", 11.2],
        ["Other", 4.6],
      ],
      outletType: [
        ["Web", 52.1],
        ["Trade publication", 24.6],
        ["Television", 12.9],
        ["Wire service", 10.4],
      ],
      links: [
        ["example.com/investors", 19],
        ["EXLI quote", 14],
        ["PEA summary PDF", 8],
      ],
    },
    paid: {
      service: "Example Ads",
      source: "Example Ads campaign report, Oct 16 (fictional)",
      total: 186000,
      channels: [
        ["Premium display", 152000],
        ["Social", 34000],
      ],
      sites: [
        {
          name: "Granite Daily Markets",
          site: "granitedaily.example",
          views: 61000,
          shot: "/reports/q4/ad-1.svg",
        },
        {
          name: "Northwind Finance",
          site: "northwind.example",
          views: 48000,
          shot: "/reports/q4/ad-2.svg",
        },
        { name: "The Mineral Ledger", site: "mineralledger.example", views: 43000 },
      ],
      shots: [{ label: "Social ad", shot: "/reports/q4/ad-3.svg" }],
      keywords: ["Example Lithium", "Granite Flats", "PEA", "Lithium supply"],
      targeting: "U.S. and Canada · investors and finance readers · ages 25–65",
    },
    live: [
      {
        domain: "granitedaily.example",
        url: "https://granitedaily.example/quote/EXLI",
        reach: 18.2e6,
      },
      { domain: "northwind.example", url: "https://northwind.example/stocks/exli", reach: 12.6e6 },
      { domain: "mineralledger.example", reach: 9.4e6 },
    ],
    docs: [
      {
        title: "Placement list",
        desc: `${placements.length} publishers with reach and country`,
        file: "/reports/q4/placements.csv",
        kind: "CSV",
        bytes: Buffer.byteLength(csv),
      },
    ],
  },
];

const catalogue = [];
const samples = [];
const partners = [];
const sites = [];

const data = {
  tasks,
  reports,
  placements,
  seo,
  campaigns,
  weeks,
  events,
  posts,
  backlinks,
  library,
  metrics,
  channels,
  market,
  intel_events,
  social,
  intel,
  geo,
  actions,
  outlets,
  peers,
  company,
  timeline,
  catalogue,
  samples,
  partners,
  sites,
  risks,
};
writeFileSync(
  new URL("./dashboard.data.json", import.meta.url),
  JSON.stringify(data, null, 1) + "\n",
);
console.log(
  Object.entries(data)
    .map(([k, v]) => `${k} ${v.length}`)
    .join(", "),
);
