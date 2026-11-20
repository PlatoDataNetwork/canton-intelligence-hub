import { createFileRoute } from "@tanstack/react-router";
import { SiteLayout, meta } from "@/components/site/SiteLayout";

export const Route = createFileRoute("/proposal")({
  head: () =>
    meta(
      "Development Fund Proposal — Infiniti Markets",
      "Infiniti Markets' Canton Development Fund proposal: open ecosystem intelligence, the Canton Index Protocol, milestones, funding and rationale.",
    ),
  component: Proposal,
});

const HEADER: [string, string][] = [
  ["Organization", "Infiniti Markets"],
  ["Author / Primary Contact", "Bryan Feinberg, Infiniti Markets"],
  ["Status", "Draft"],
  ["Created", "2026-11-15"],
  ["Proposal Type", "Individual Initiative"],
  ["RFP / Roadmap Area", "Ecosystem tooling, data & developer experience"],
  ["Champion", "Needs Champion"],
  ["Total Funding Request", "Proposed: 2 milestones (amount in CC to be set with the Committee)"],
  ["Project Duration", "Proposed: 5 months"],
  ["Label", "Ecosystem Intelligence / Open Data"],
];

type Sec = { id: string; title: string; body: (string | string[])[] };

const SECTIONS: Sec[] = [
  {
    id: "abstract",
    title: "Abstract",
    body: [
      "Canton is becoming the network where regulated institutions tokenize real-world assets, yet there is no single, open, neutral place to see who is building on it, what they ship and how adoption is moving. Infiniti Markets proposes to harden and open-source Canton Open Intelligence (canton.w3ai.io): a public registry of 392 Canton projects, GitHub activity across 16k+ repositories, a Signal Feed fed by 400+ verified sources, research and white paper libraries, a calendar of official events, a network explorer, an AI analyst grounded in that data, and the Canton Index Protocol (CIPX) — a transparent, rules-based benchmark of the ecosystem.",
      "The grant funds turning this from a working community build into durable public infrastructure: documented open data APIs and an MCP server any developer or agent can use, verified methodology for the index, and governance so the data stays neutral.",
    ],
  },
  {
    id: "objective",
    title: "1. Objective",
    body: [
      "Give institutions, builders, validators and the Foundation one trustworthy, open view of the Canton ecosystem, and make that data reusable by anyone.",
      [
        "Coverage: every project in the official Canton directory and canton.wiki, refreshed automatically.",
        "Evidence over claims: separate what companies announce (visibility) from what they ship (build activity), with sources on every figure.",
        "Reuse: public, documented, rate-limited APIs and an MCP server so wallets, explorers, research desks and AI agents can query the same data.",
        "Benchmark: publish the Canton Index Protocol methodology (50% Canton Coin, 50% equal-weighted eligible ecosystem constituents) with reproducible math and backtests.",
      ],
    ],
  },
  {
    id: "mechanics",
    title: "2. Implementation Mechanics",
    body: [
      [
        "Data layer: scheduled jobs collect registry entries, company websites, GitHub org/user events and official feeds into a database with per-source sync timestamps, so missing data reads as \"not synced\" rather than zero.",
        "Signal Feed: stories are rewritten in original language with attribution and links to the publisher; official briefings are stored verbatim.",
        "Analytics: Divergence Monitor (visibility vs. build indices as 0–100 percentiles), Adoption heatmaps, Community intelligence per company, and an ecosystem MindMap.",
        "Canton Index Protocol: pure, tested calculation modules for weights, rebalancing, NAV and costs; daily observed market snapshots; backtests that freeze membership and avoid look-ahead.",
        "Access: public JSON endpoints, an MCP server and an AI analyst that answers only from the shared snapshot plus cited web sources.",
        "Explorer: read-only network data through a cached proxy so keys stay server-side and the provider's rate limits are respected.",
      ],
    ],
  },
  {
    id: "alignment",
    title: "3. Architectural Alignment",
    body: [
      "The platform reads from Canton's public surfaces — the official directory, Canton Coin market data and network explorer data — and does not modify the protocol, validators or Daml applications. It complements the Foundation's documentation by adding a live, evidence-based view of the ecosystem and gives Daml and Canton builders a discoverable place to be found. Index figures are clearly labelled as modelled until real custody and issuance exist, so nothing implies backing that is not verified.",
    ],
  },
  {
    id: "compat",
    title: "4. Backward Compatibility",
    body: ["No backward compatibility impact. The project is read-only against the network and introduces no protocol changes."],
  },
];

const MILESTONES = [
  {
    name: "Milestone 1: Open Data & Coverage",
    date: "Proposed: 2 months after approval",
    focus: "Make the existing intelligence stack complete, documented and reusable.",
    items: [
      "Full registry coverage (392+ projects) with sourced company profiles and links",
      "Public API documentation and MCP server for registry, feed, calendar and research data",
      "Signal Feed covering 400+ verified sources with attribution",
      "Value metrics: API uptime ≥ 99%, every project synced at least weekly, monthly unique API consumers reported",
    ],
  },
  {
    name: "Milestone 2: Canton Index Protocol & Analytics",
    date: "Proposed: 5 months after approval",
    focus: "Publish the benchmark and decision tools on top of the open data.",
    items: [
      "Published CIPX methodology, open calculation library with tests, and daily observed history",
      "Reproducible backtesting tool and public index endpoint",
      "Divergence, Adoption and Community intelligence views with hover explanations of every metric",
      "Value metrics: methodology reviewed by at least one ecosystem participant, index published daily without gaps for 30 days",
    ],
  },
];

const MOTIVATION = [
  "Institutions evaluating Canton ask the same questions: who is live, who is actually building, and how big is the ecosystem? Today the answers are scattered across press releases, private decks and GitHub. Tokenized real-world assets are on a path toward tens of trillions of dollars, and the networks that win that market will be the ones whose ecosystems are easiest to understand and verify.",
  "An open, neutral intelligence layer lowers due-diligence cost for institutions, gives smaller builders visibility next to large incumbents, and gives the Foundation a live measure of ecosystem growth.",
];

const RATIONALE = [
  "Build on what already works: the platform is live today, so funding goes to hardening, openness and methodology rather than starting from zero.",
  "Evidence first: every number links to a source, and modelled values are kept separate from verified ones.",
  "Open by default: APIs and an MCP server let others build wallets, dashboards and agents without re-scraping the ecosystem.",
  "Alternatives considered: a closed commercial data product would limit access, and a static directory would go stale; a continuously refreshed public layer serves the whole network.",
];

function Proposal() {
  return (
    <SiteLayout>
      <section className="site-page-head">
        <div className="site-eyebrow">Development Fund Proposal</div>
        <h1 className="site-h1" style={{ textAlign: "left" }}>
          Infiniti Markets<br />
          <em>Open intelligence for Canton.</em>
        </h1>
        <p className="site-p">
          Our answers to each section of the Canton Development Fund proposal template. Items marked
          "Proposed" are suggestions to confirm before submission.
        </p>
      </section>

      <section className="site-sec" style={{ paddingTop: 20 }}>
        <div className="site-list">
          <div className="site-block">
            <h3>Proposal details</h3>
            {HEADER.map(([k, v]) => (
              <p key={k}><strong>{k}:</strong> {v}</p>
            ))}
          </div>

          {SECTIONS.map((s) => (
            <div className="site-block" key={s.id} id={s.id}>
              <h3>{s.title}</h3>
              {s.body.map((b, i) =>
                Array.isArray(b) ? (
                  <ul key={i}>{b.map((li) => <li key={li}>{li}</li>)}</ul>
                ) : (
                  <p key={i}>{b}</p>
                ),
              )}
            </div>
          ))}

          {MILESTONES.map((m) => (
            <div className="site-block" key={m.name}>
              <h3>{m.name}</h3>
              <p><strong>Committed Date:</strong> {m.date}</p>
              <p><strong>Focus:</strong> {m.focus}</p>
              <p><strong>Deliverables / Value Metrics:</strong></p>
              <ul>{m.items.map((i) => <li key={i}>{i}</li>)}</ul>
            </div>
          ))}

          <div className="site-block">
            <h3>Acceptance Criteria</h3>
            <p>The Tech & Ops Committee will evaluate completion based on:</p>
            <ul>
              <li>Deliverables completed as specified for each milestone</li>
              <li>Demonstrated functionality or operational readiness</li>
              <li>Documentation and knowledge transfer provided</li>
              <li>Alignment with stated value metrics</li>
            </ul>
          </div>

          <div className="site-block">
            <h3>Funding</h3>
            <p><strong>Total Funding Request:</strong> To be set with the Committee, denominated in Canton Coin.</p>
            <ul>
              <li>Milestone 1: XX CC upon committee acceptance</li>
              <li>Milestone 2: XX CC upon final release and acceptance</li>
            </ul>
            <p><strong>Volatility Stipulation:</strong> The proposed duration is under 6 months. Should the timeline extend beyond 6 months due to Committee-requested scope changes, remaining milestones will be renegotiated to account for USD/CC price volatility.</p>
          </div>

          <div className="site-block">
            <h3>Co-Marketing</h3>
            <p>Upon release, Infiniti Markets will collaborate with the Foundation on announcement coordination, a case study or technical blog on the open data and index methodology, and developer and ecosystem promotion of the APIs and MCP server.</p>
          </div>

          <div className="site-block">
            <h3>Motivation</h3>
            {MOTIVATION.map((p) => <p key={p}>{p}</p>)}
          </div>

          <div className="site-block">
            <h3>Rationale</h3>
            <ul>{RATIONALE.map((r) => <li key={r}>{r}</li>)}</ul>
          </div>
        </div>
      </section>
    </SiteLayout>
  );
}
