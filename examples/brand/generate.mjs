/* Builds examples/brand/dashboard.data.json: the FICTIONAL non-issuer dataset.

   It starts from the Example Lithium data so the campaign and reporting collections are maintained in
   one place, then makes it a brand:
     - empties the collections that only exist for a security (they are not rendered for a non-issuer),
     - keeps one intel doc for the as-of line and the sources footer,
     - adds a catalogue.
   Run after examples/example/generate.mjs:  node examples/brand/generate.mjs  */
import { readFileSync, writeFileSync } from "node:fs";

const base = JSON.parse(
  readFileSync(new URL("../example/dashboard.data.json", import.meta.url), "utf8"),
);

const SRC = "Catalogue export, example data, read 2026-10-15";

/* Streams are invented for a fictional brand, but they are internally consistent: the itemised titles
   plus the remainder row add up to the catalogue total the hero quotes, because the module computes
   every total and share from these rows. */
// [title, year, Hot 100 peak, versions, streams, daily, video views]
const titles = [
  ["Paper Hearts", 1994, 2, 9, 138_400_000, 61_200, 96_300_000],
  ["Night Bus", 1997, 7, 6, 74_900_000, 33_800, 51_700_000],
  ["Copper Wire", 1995, 1, 8, 61_500_000, 40_100, 44_800_000],
  ["Slow Static", 2001, 14, 4, 38_200_000, 12_600, null],
  ["Hollow Light", 1999, 23, 5, 29_700_000, 9_400, null],
  ["Cold Open", 2004, 41, 3, 18_300_000, 5_100, null],
  ["Half a Mile", 1996, null, 2, 11_900_000, 3_300, null],
  ["Ferris", 2008, null, 2, 7_400_000, 2_050, null],
];

const catalogue = [
  ...titles.map(([title, year, peak, versions, streams, daily, views], i) => ({
    id: `w${i + 1}`,
    title,
    group: "Song",
    year,
    ...(peak == null ? {} : { peak, chart: "Hot 100" }),
    versions,
    streams,
    daily,
    ...(views == null ? {} : { views }),
    order: i + 1,
    source: SRC,
  })),
  {
    id: "w-rest",
    title: "All other titles",
    group: "Song",
    versions: 161,
    streams: 31_700_000,
    daily: 9_250,
    rest: true,
    titles: 40,
    note: "40 titles the source does not itemise.",
    order: 99,
    source: SRC,
  },
];

/* Samples: a register total plus the itemised uses. The register row is the designated "register"
   document; everything else is a pairing. Fictional, like the rest of this fixture. */
const samples = [
  {
    id: "register",
    logged: "about 240-260",
    note: "The register's own count; the rows below are the ones itemised here.",
    source: "Example sample register, fictional, read 2026-10-15",
  },
  ...[
    ["Paper Hearts", "Paper Cut", "The Ledger", 2004],
    ["Paper Hearts", "Hearts Again", "Mona Vale", 2017],
    ["Copper Wire", "Wire Up", "Bell Street", 2009],
    ["Night Bus", "Last Bus Home", "Ora Kent", 2012],
    ["Night Bus", "Terminus", "Fieldwork", 2021],
    ["Slow Static", "Static Bloom", "Nine Volt", 2015],
  ].map(([work, track, artist, year], i) => ({
    id: `smp${i + 1}`,
    work,
    track,
    artist,
    year,
    order: i + 1,
    source: "Example sample register, fictional, read 2026-10-15",
  })),
];

/* Partners: one of each status, so the module's four tiles and both caveats are exercised. */
const partners = [
  {
    id: "p1",
    name: "Ledger Rights",
    type: "Rights partner",
    status: "active",
    since: "2019-04-02",
    scope: "Administers the publishing and signs syncs on the catalogue's behalf.",
    order: 1,
    source: "Example partner register, fictional",
  },
  {
    id: "p2",
    name: "Mona Vale Spirits",
    type: "Spirits",
    status: "active",
    since: "2022",
    scope: "A licensed spirit carrying the brand's name.",
    order: 2,
    source: "Example partner register, fictional",
  },
  {
    id: "p3",
    name: "The Fieldwork Residency",
    type: "Residency",
    status: "past",
    since: "2021-2022",
    scope: "A season of shows that has ended; kept for the record.",
    order: 3,
    source: "Example partner register, fictional",
  },
  {
    id: "p4",
    name: "Example City Marathon",
    type: "Cultural anchor",
    status: "cultural",
    since: "1998",
    scope: "Plays a catalogue track at the finish line. Not a commercial relationship.",
    order: 4,
    source: "Example partner register, fictional",
  },
  {
    id: "p5",
    name: "A producer stems programme",
    type: "Licensing",
    status: "proposed",
    scope: "Suggested by the dashboard team; nothing is agreed.",
    order: 5,
    source: "Proposed by the dashboard team; not an agreed relationship",
  },
];

/* One owned site, described rather than reproduced. The fixture exercises every block the Website view
   renders — sections, works, blocked and next — so none of them is only ever seen on a real company. */
const sites = [
  {
    id: "fan",
    name: "Wax & Wire fan site",
    status: "built",
    // Fixture only: exercises the embed path, so the iframe is covered by tests on every dashboard
    // rather than only where a real site happens to be served.
    embed: "/fansite/index.html",
    embedHeight: 1100,
    summary:
      "A consumer page built from the same research as this dashboard: the story, the catalogue, the live dates and the partners, in a skin for listeners rather than for the people running the brand.",
    sections: [
      { name: "Story", what: "The pillars and the timeline, told as a scroll.", source: "pillars, timeline" },
      { name: "Music", what: "The catalogue, ranked, with a live play counter.", source: "catalogue" },
      { name: "Live", what: "The dated shows.", source: "events" },
      { name: "Partners", what: "Who the brand works with.", source: "partners" },
      { name: "Wall", what: "Listeners add the moment a song was there for.", source: "none — it writes" },
    ],
    works: [
      "The play counter, animated from the catalogue's own daily figure.",
      "A clock of cities where it is currently evening.",
      "An occasion finder that picks a track for a wedding or a graduation.",
    ],
    blocked: [
      {
        what: "The wall cannot take submissions",
        why: "It posts to a server that writes to disk. This dashboard is a static build, so there is nothing to write to, and a form that silently does nothing is worse than no form.",
      },
      {
        what: "The store is not carried over",
        why: "Its products are concepts at invented prices. A price is a fact-shaped claim and no tag rescues it, so the decision that kept them off this dashboard applies to the site built from the same research.",
      },
    ],
    next: [
      "Decide whether it replaces the current site or sits beside it.",
      "Host it somewhere that can run the wall, or rewrite the wall as a form that posts elsewhere.",
      "Strip the store, or price it from a real catalogue.",
    ],
    order: 1,
    source: "Example fan site, fictional, read 2026-10-19",
  },
];

const intel = base.intel.map((d) => ({
  id: d.id,
  // A brand has no shares, warrants, float or short interest. What survives is what the footer and the
  // as-of line read: when the data was taken and where it came from.
  ...(d.asof ? { asof: d.asof } : {}),
  sources: [
    "Catalogue figures: example catalogue export, 2026-10-15.",
    "Channel counts: each platform's own profile page, dated per reading.",
    "Rights and licensing: example registers. Every figure on this page is fictional.",
  ],
}));

const data = {
  ...base,
  // Only a listed issuer has these. The Intelligence view does not render their modules for a brand,
  // so rows here would be data nothing reads.
  market: [],
  intel_events: [],
  social: [],
  peers: [],
  intel,
  catalogue,
  samples,
  partners,
  sites,
};

writeFileSync(
  new URL("./dashboard.data.json", import.meta.url),
  JSON.stringify(data, null, 1) + "\n",
);
console.log(
  `brand dataset written: ${catalogue.length} works, ${samples.length} sample rows, ${partners.length} partners, ${sites.length} sites`,
);
