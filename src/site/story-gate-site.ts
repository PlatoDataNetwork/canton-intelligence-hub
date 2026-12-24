/**
 * PER-SITE FILE: what the shared story gate (src/research/story-gate.ts) needs to know about this
 * site. Each site keeps its own copy. Plain data only: the gate runs before any page read or AI call.
 */
import FEED_SOURCES from "@/research/feed-sources.json";
import EXTRA from "./story-gate-extra.json";
import { shortName, type GateCompany, type GateConfig } from "@/research/story-gate";

/**
 * Text that names the network itself: Canton Network, Canton Coin, $CC, Daml, Global Synchronizer, or "Canton"
 * as a proper name. The Swiss sense ("canton of Zurich", "the canton", "Swiss Canton Zug") and the places called
 * Canton never match. The wider CANTON_RX (src/intel/intel.ts) stays the collection rule; this is the publishing rule.
 */
const network = new RegExp([
  String.raw`\b[Cc]anton[- ](?:[Nn]etwork|[Cc]oin|[Ff]oundation|[Pp]rotocol|[Ll]edger|[Ee]cosystem|[Mm]ainnet|[Bb]lockchain|[Vv]alidators?|[Tt]oken|CC)\b`,
  String.raw`\$CC\b`,
  String.raw`\b(?:Daml|DAML)\b`,
  String.raw`\b[Gg]lobal [Ss]ynchronizer\b`,
  String.raw`(?<!\bSwiss )\bCanton\b(?! of\b|,? (?:Ohio|Georgia|Michigan|Massachusetts|Mississippi|Texas|Illinois|New York|Connecticut|China|Fair|Tower|Road|Township|Zurich|Zürich|Zug|Geneva|Bern|Vaud|Ticino|Basel|Lucerne|Schwyz|Valais|Aargau|St\.? Gallen)\b)`,
].join("|"));

/** Exactly the hosts of the P0 entries in OFFICIAL (src/intel/engine.server.ts); never another subdomain. */
const officialHosts = /^(www\.)?(canton\.network|cantonnews\.org|canton\.foundation|sync\.global|digitalasset\.com)$/i;

/** Sources that publish news about others, so a post there is not by itself about its publisher. */
const mediaIds = new Set([
  // Publications followed as sources
  "ledger-insights", "coindesk", "the-block", "finextra",
  // Registry entries that are general news publishers
  "canton-news", "canton-signals", "cointelegraph-decentralization-guardians", "four-pillars", "onchain-fm",
  "sync-insights", "the-tie", "the-tie-terminal",
]);

export const GATE_CONFIG: GateConfig = { network, officialHosts, mediaIds };

/** One-word company names that are also ordinary English words (or names many brands share). */
const ORDINARY_WORDS = new Set([
  "alchemy", "allocate", "alpaca", "blueprint", "canal", "catalyst", "centrifuge", "circle", "copper", "derive",
  "doomsday", "fidelity", "figment", "float", "galaxy", "gemini", "jubilee", "kraken", "lattice", "ledger",
  "lombard", "maestro", "magna", "minted", "moonshot", "obligate", "prometheus", "pulsar", "republic", "ripple",
  "rocky", "sanctum", "saxon", "sherlock", "squid", "stardust", "talos", "taurus", "titan", "transcend",
  "turnkey", "umbra", "unhedged", "uphold", "validity", "vanguard", "wormhole", "zenith", "zinnia",
]);

/** A distinctive name identifies its company on its own: at least 5 letters and not an ordinary word. */
export const isDistinctiveName = (name: string) =>
  (name.match(/\p{L}/gu)?.length ?? 0) >= 5 && !ORDINARY_WORDS.has(name.trim().toLowerCase());

const FOLLOWED = (FEED_SOURCES as { projects: { id: string; name: string; website: string }[] }).projects;
/** Every Registry project: the ones the feeds follow, plus the ones listed without a website (story-gate-extra.json). */
const PROJECTS: { id: string; name: string; website?: string }[] = [...FOLLOWED, ...(EXTRA as { projects: { id: string; name: string }[] }).projects];
export const GATE_COMPANIES: GateCompany[] = PROJECTS.map(({ id, name }) => ({ id, name, distinctive: isDistinctiveName(name) }));

const BY_ID = new Map(GATE_COMPANIES.map((c) => [c.id, c]));
/** The companies a story is filed under, so the gate never scans the whole Registry per story. */
export const gateCompaniesFor = (projectIds: string[]) => projectIds.flatMap((id) => BY_ID.get(id) ?? []);

const IDS_BY_NAME = new Map<string, string[]>();
for (const c of GATE_COMPANIES) {
  const name = shortName(c.name);
  if (name.length >= 3) IDS_BY_NAME.set(name, [...(IDS_BY_NAME.get(name) ?? []), c.id]);
}
// One pass over the text for all names; longest first, so "Kaiko Data Services" is not read as another "Kaiko".
const NAMES = new RegExp(`(?<![A-Za-z0-9])(?:${[...IDS_BY_NAME.keys()].sort((a, b) => b.length - a.length).map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})(?![A-Za-z0-9])`, "g");
/** Registry companies named in a text, by whole name and exact letter case. */
export const companiesNamedIn = (text: string) => [...new Set((text.match(NAMES) ?? []).flatMap((n) => IDS_BY_NAME.get(n) ?? []))];

const siteOf = (url?: string) => { try { return new URL(url ?? "").hostname.replace(/^www\./, "").toLowerCase(); } catch { return ""; } };
const SITES = new Map(PROJECTS.map((p) => [p.id, siteOf(p.website)]));
/** True when `host` is the website (or a subdomain of the website) of one of these companies. */
export const isCompanySite = (host: string, projectIds: string[]) =>
  projectIds.some((id) => { const site = SITES.get(id); return !!site && (host === site || host.endsWith(`.${site}`)); });
