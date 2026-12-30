/** Dashboard sidebar groups: [path under /app, label]. Mirrors the static dashboard's menu. */
export const NAV_GROUPS: Array<[string, Array<[string, string]>]> = [
  ['Ecosystem', [['', 'Overview'], ['registry', 'Registry'], ['universe', 'Galaxy'], ['mindmap', 'MindMap'], ['network', 'Network']]],
  ['Developers', [['developers', 'Developers'], ['github', 'GitHub'], ['divergence', 'Divergence'], ['roadmap', 'Roadmap'], ['dev-fund', 'Dev Fund']]],
  ['Signals & Events', [['signals', 'Signals'], ['calendar', 'Calendar'], ['social', 'Social'], ['alerts', 'Alerts']]],
  ['Markets & Chain', [['index', 'CIPX Index'], ['explorer', 'Explorer'], ['network-status', 'Live Status'], ['validators', 'Validators'], ['governance', 'Governance'], ['adoption', 'Adoption']]],
  ['Research', [['wiki', 'Canton Wiki'], ['learn', 'Learn DeFi'], ['research', 'Research'], ['infiniti/signals/research/briefing', 'Briefings'], ['whitepapers', 'Whitepapers'], ['media', 'Media'], ['genesis', 'Genesis'], ['deepdive', 'DeepDive'], ['deck', 'Deck'], ['teaser', 'Teaser'], ['method', 'Methodology']]],
  ['Assistant', [['analyst', 'Analyst'], ['oracle', 'Oracle'], ['rewards', 'Rewards']]],
  ['Data & API', [['coverage', 'Sources'], ['api', 'API'], ['agent-sdk', 'Agent SDK'], ['api-analytics', 'API Telemetry']]],
  ['CRM', [['crm', 'Developer Directory'], ['crm/pipeline', 'Pipeline'], ['crm/tasks', 'Tasks'], ['crm/campaigns', 'Campaigns']]],
];

/** Inline SVG bodies (24x24, stroke) for each menu item. */
export const NAV_ICONS: Record<string, string> = {
  'infiniti/signals/research/briefing': '<path d="M6 2h9l5 5v15H6z"/><path d="M14 2v6h6M9 13h8M9 17h5"/>',
  'dev-fund': '<path d="m12 3 10 5H2zM3 21h18M5 10v8m5-8v8m4-8v8m5-8v8"/>',
  'company-intelligence': '<circle cx="12" cy="12" r="3"/><circle cx="4" cy="6" r="2"/><circle cx="20" cy="6" r="2"/><circle cx="5" cy="19" r="2"/><circle cx="19" cy="19" r="2"/><path d="m6 7 3 3m6 0 3-3M10 14l-3 3m8-3 3 3"/>',
  'cip-sentiment': '<path d="M12 2a10 10 0 1 0 10 10"/><path d="M12 12 19 5"/>',
  'cip-index': '<path d="M3 17l6-6 4 4 8-8"/><path d="M14 7h7v7"/>',
  'cipx-index': '<path d="M3 17l6-6 4 4 8-8"/><path d="M14 7h7v7"/>',
  'cip-media': '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="m10 9 5 3-5 3z"/>',
  'cip-stack': '<path d="M12 2 2 7l10 5 10-5z"/><path d="m2 12 10 5 10-5"/>',
  'cip-oracle': '<circle cx="12" cy="12" r="3"/><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/>',
  '': '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  registry: '<path d="M12 2 2 7l10 5 10-5-10-5z"/><path d="m2 17 10 5 10-5"/><path d="m2 12 10 5 10-5"/>',
  developers: '<path d="m18 16 4-4-4-4"/><path d="m6 8-4 4 4 4"/><path d="m14.5 4-5 16"/>',
  github: '<path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.4 5.4 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4"/><path d="M9 18c-4.51 2-5-2-7-2"/>',
  validators: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
  explorer: '<circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>',
  index: '<path d="M3 3v18h18"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
  intelligence: '<path d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/><path d="M9 21h6"/>',
  signals: '<path d="M4.9 19.1C1 15.2 1 8.8 4.9 4.9"/><path d="M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5"/><circle cx="12" cy="12" r="2"/><path d="M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5"/><path d="M19.1 4.9C23 8.8 23 15.2 19.1 19.1"/>',
  'signals-v2': '<path d="M2 12h4l3-8 4 16 3-8h6"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/>',
  research: '<path d="M10 2v6.3a2 2 0 0 1-.17.82L4.7 19.5A1 1 0 0 0 5.62 21h12.76a1 1 0 0 0 .92-1.5l-5.13-10.38a2 2 0 0 1-.17-.82V2"/><path d="M8.5 2h7"/><path d="M7 16h10"/>',
  showcase: '<path d="m12 2 3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>',
  wiki: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
  whitepapers: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
  universe: '<circle cx="12" cy="12" r="3.2"/><ellipse cx="12" cy="12" rx="10" ry="4.2" transform="rotate(-24 12 12)"/>',
  network: '<circle cx="12" cy="12" r="3"/><circle cx="5" cy="5" r="2.2"/><circle cx="19" cy="5" r="2.2"/><circle cx="5" cy="19" r="2.2"/><circle cx="19" cy="19" r="2.2"/><path d="m7 7 3.4 3.4M17 7l-3.4 3.4M7 17l3.4-3.4M17 17l-3.4-3.4"/>',
  mindmap: '<path d="M12 5a3 3 0 1 0-5.997.125 4 4 0 0 0-2.526 5.77 4 4 0 0 0 .556 6.588A4 4 0 1 0 12 18Z"/><path d="M12 5a3 3 0 1 1 5.997.125 4 4 0 0 1 2.526 5.77 4 4 0 0 1-.556 6.588A4 4 0 1 1 12 18Z"/><path d="M15 13a4.5 4.5 0 0 1-3-4 4.5 4.5 0 0 1-3 4"/><path d="M17.599 6.5a3 3 0 0 0 .399-1.375"/><path d="M6.003 5.125A3 3 0 0 0 6.401 6.5"/><path d="M3.477 10.896a4 4 0 0 1 .585-.396"/><path d="M19.938 10.5a4 4 0 0 1 .585.396"/><path d="M6 18a4 4 0 0 1-1.967-.516"/><path d="M19.967 17.484A4 4 0 0 1 18 18"/>',
  adoption: '<path d="M3 22h18"/><path d="M6 18v-7"/><path d="M10 18v-7"/><path d="M14 18v-7"/><path d="M18 18v-7"/><path d="m12 2 9 5H3z"/>',
  divergence: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
  social: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  coverage: '<path d="m16 6 4 14"/><path d="M12 6v14"/><path d="M8 8v12"/><path d="M4 4v16"/>',
  exports: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/>',
  'api-docs': '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/>',
  'data-export': '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/>',
  api: '<path d="m18 16 4-4-4-4"/><path d="m6 8-4 4 4 4"/><path d="M10 20h4"/>',
  deck: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M12 17v4"/><path d="M8 21h8"/><path d="m10 7 5 3-5 3z"/>',
  teaser: '<circle cx="12" cy="12" r="10"/><path d="m10 8 6 4-6 4z"/>',
  genesis: '<circle cx="12" cy="12" r="10"/><path d="m10 8 6 4-6 4z"/>',
  media: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m10 9 5 3-5 3z"/>',
  deepdive: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m10 9 5 3-5 3z"/><path d="M2 9h20"/>',
  roadmap: '<path d="M3 6h4l3 4h4l3-4h4"/><circle cx="5" cy="18" r="2"/><circle cx="12" cy="18" r="2"/><circle cx="19" cy="18" r="2"/><path d="M5 16v-6M12 16v-6M19 16v-6"/>',
  analyst: '<path d="M21 14a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M12 7.2 13 9.7l2.5 1-2.5 1-1 2.5-1-2.5L8.5 10.7 11 9.7z"/>',
  rewards: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5"/>',
  crm: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6"/><path d="M22 11h-6"/>',
  'crm/pipeline': '<rect x="3" y="4" width="5" height="16" rx="1.5"/><rect x="10" y="4" width="5" height="11" rx="1.5"/><rect x="17" y="4" width="4" height="7" rx="1.5"/>',
  'crm/tasks': '<rect x="3" y="5" width="6" height="6" rx="1"/><path d="m3 17 2 2 4-4"/><path d="M13 6h8"/><path d="M13 12h8"/><path d="M13 18h8"/>',
  'crm/campaigns': '<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
  alerts: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  'network-status': '<path d="M3 12h3l3-7 5 14 3-7h4"/>',
  governance: '<path d="M12 3v18"/><path d="M7 21h10"/><path d="M5 7h14"/><path d="m5 7-3 7a3.5 3.5 0 0 0 6 0z"/><path d="m19 7-3 7a3.5 3.5 0 0 0 6 0z"/>',
  learn: '<path d="m2 9 10-5 10 5-10 5z"/><path d="M6 11.5V16c0 1.5 3 3 6 3s6-1.5 6-3v-4.5"/><path d="M22 9v6"/>',
  oracle: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/><path d="M11 8v6M8 11h6"/>',
  'agent-sdk': '<rect x="4" y="8" width="16" height="12" rx="2"/><path d="M12 8V4"/><circle cx="12" cy="3" r="1"/><path d="M9 13v2M15 13v2"/>',
  'api-analytics': '<path d="M4 19a9 9 0 1 1 16 0"/><path d="m12 15 4-5"/><circle cx="12" cy="15" r="1.5"/>',
  method: '<path d="m16 18 6-6-6-6"/><path d="m8 6-6 6 6 6"/>'
};

/** Dashboard pages rendered natively in React; everything else still loads the legacy view. */
export const NATIVE_PAGES = new Set(["agent-sdk", "learn", "alerts", "oracle", "governance", "network-status", "api-analytics", "network", "dev-fund", "wiki", "whitepapers", "research", "showcase", "calendar", "signals", "signal", "feed", "search", "registry", "backtest", "index", "cip-sentiment", "cip-index", "cipx-index", "cip-media", "cip-stack", "cip-oracle", "validators", "developers", "deck", "intelligence", "roadmap", "analyst", "rewards", "signals-v2", "api", "exports", "data-export", "api-docs", "api/documentation", "social", "rss", "company-intelligence", "crm", "crm/pipeline", "crm/tasks", "crm/campaigns"]);

/**
 * Which sidebar entry a dashboard path belongs to.
 * Company profiles are served from the research library, but they are Showcase
 * articles, so opening one keeps the menu on Showcase rather than Research.
 */
export function navKey(current: string): string {
  if (current.startsWith("backtest") || current.startsWith("asset/")) return "index";
  if (current.startsWith("infiniti/signals/research/briefing")) return "infiniti/signals/research/briefing";
  if (/^crm(?:[/?]|$)/.test(current)) {
    const sub = current.split(/[?#]/)[0]!.split("/")[1];
    return sub === "pipeline" || sub === "tasks" ? `crm/${sub}` : sub?.startsWith("campaigns") ? "crm/campaigns" : "crm";
  }
  const seg = current.split(/[/?]/)[0] ?? "";
  if (seg === "graph") return "mindmap";
  if (seg === "research" && /^research\/(spotlight-|showcase-)/.test(current)) return "showcase";
  return seg;
}

/**
 * Addresses a React page draws itself; everything else is handed to the static dashboard, which shows the
 * Overview for an address it does not know. Every native page with a sub-address needs its prefix here.
 */
export function isNativePath(pathname: string) {
  const p = pathname.replace(/^\//, "").replace(/\/$/, "");
  return p === "company-preview" || NATIVE_PAGES.has(p) || p.startsWith("signals/") || p.startsWith("signal/") || p.startsWith("feed/") || p.startsWith("signals-v2/") || p.startsWith("developers/") || p === "crm" || p.startsWith("crm/") || p.startsWith("asset/") || p.startsWith("cip-media/") || p.startsWith("intelligence/") || p.startsWith("infiniti/signals/research/briefing") || p.startsWith("sip-");
}
