import { createFileRoute } from "@tanstack/react-router";
import { SiteLayout, meta } from "@/components/site/SiteLayout";
import researchBatch from "../../public/canton/research/library-2026.json";
import validatorSeries from "../../public/canton/research/validators-2026.json";
import deepDives from "../../public/canton/research/deepdives-2026.json";
import rwaSeries from "../../public/canton/research/rwa-2026.json";

export const Route = createFileRoute("/research")({
  head: () => meta("Research — Canton Open Intelligence", "Source-backed Canton research on institutional adoption, tokenized collateral, settlement cash, Daml engineering, interoperability and operational resilience."),
  component: Research,
});

const ARTICLES: Array<[string, string, string, string]> = [
  ...deepDives.map((a): [string, string, string, string] => [a.title, `${a.kind} · ${a.sector}`, a.desc, `/app/research/${a.id}`]),
  ...validatorSeries.map((a): [string, string, string, string] => [a.title, `${a.kind} · ${a.sector}`, a.desc, `/app/research/${a.id}`]),
  // RWA Spotlight series leads: overview first, then the sector briefs in reading order.
  ...rwaSeries.map((a): [string, string, string, string] => [a.title, `${a.kind} · ${a.sector}`, a.desc, `/app/research/${a.id}`]),
  // Newest first: the library catalog is appended in publication order, so reverse it ahead of the curated cards.
  ...researchBatch.slice().reverse().map((article): [string, string, string, string] => [article.title, `${article.kind} · ${article.date}`, article.desc, `/app/research/${article.id}`]),
  ["Canton Deep Dive", "White paper", "Our white paper on how Canton works, who uses it and where it is going.", "/app/whitepapers/canton-network-ecosystem-deep-dive"],
  ["Canton vs. Chainlink: Messaging-Based vs. Synchronized DvP", "Research article · November 11, 2026", "How Canton and Chainlink approach cross-chain delivery versus payment, atomic settlement, privacy and institutional deployment.", "/app/research/canton-vs-chainlink-dvp"],
  ["Canton's Network of Networks: Not Another Generic DLT", "Research article · November 11, 2026", "How Canton connects independent, privacy-preserving ledgers through shared coordination, and the trade-offs for institutional workflows.", "/app/research/network-of-networks"],
  ["Canton vs. R3 Corda: Which Network Fits Global Banking?", "Research article · November 11, 2026", "How Canton and R3 Corda compare for global banks: synchronized settlement, shared liquidity, privacy and consortium deployment.", "/app/research/canton-vs-r3-corda"],
  ["The Top 5 Institutional Tokenization Platforms for Regulated Securities in 2026", "Research article · November 11, 2026", "A comparison of the leading platforms institutions use to issue and settle tokenized regulated securities.", "/app/research/tokenization-platforms-2026"],
  ["Canton vs. Hyperledger Fabric: Channels, Private Data and Consortium Boundaries", "Research article · November 12, 2026", "How Canton and Hyperledger Fabric differ on privacy granularity, membership, governance and cross-network composability, and which constraint decides the shortlist.", "/app/research/canton-vs-hyperledger-fabric"],
  ["Sub-Transaction Privacy on Canton: What Each Party Actually Sees", "Research article · November 12, 2026", "How one transaction splits across counterparties, what sync-domain operators can and cannot learn, and where the privacy guarantees stop.", "/app/research/sub-transaction-privacy-explained"],
  ["Canton Coin Economics: Burn-and-Mint, Earned Supply and What Fees Pay For", "Research article · November 12, 2026", "Where Canton Coin comes from, how usage fees are burned, and what the no-pre-mine design means for institutions evaluating the network.", "/app/research/canton-coin-economics-explained"],
  ["Canton's Ecosystem by the Numbers: 392 Companies, 1,408 Repositories", "Research article · November 12, 2026", "A snapshot of the registry: what companies do, how far along they claim to be, and where the open-source activity actually sits.", "/app/research/canton-ecosystem-by-the-numbers"],
];

function Research() {
  return (
    <SiteLayout>
      <section className="site-page-head">
        <div className="site-eyebrow">Research</div>
        <h1 className="site-h1" style={{ textAlign: "left" }}>Canton, studied<br /><em>in depth.</em></h1>
        <p className="site-p">White papers and long-form analysis, free for everyone.</p>
      </section>
      <section className="site-sec" style={{ paddingTop: 20 }}>
        <div className="site-grid">
          {ARTICLES.map(([t, k, d, href]) => (
            <a className="site-card" key={href} href={href}>
              <span className="site-kind">{k}</span>
              <h3>{t}</h3>
              <p>{d}</p>
              <span className="site-read">Read →</span>
            </a>
          ))}
        </div>
      </section>
    </SiteLayout>
  );
}
