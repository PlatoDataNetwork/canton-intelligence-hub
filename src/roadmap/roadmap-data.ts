/** Canton Network roadmap milestones. Every entry cites public sources; "in progress"/"planned" items are targets, not confirmations. */
export type Theme = "protocol" | "governance" | "economics" | "adoption" | "operations";
export type Status = "done" | "progress" | "planned";
export type Milestone = { id: string; date: string; label?: string; title: string; theme: Theme; status: Status; summary: string; sources: { name: string; url: string }[] };

export const THEMES: Record<Theme, string> = { protocol: "Protocol & software", governance: "Governance & CIPs", economics: "Canton Coin & rewards", adoption: "Institutional adoption", operations: "Network operations" };
export const STATUS: Record<Status, string> = { done: "Done", progress: "In progress", planned: "Planned" };
export const AS_OF = "2026-11-19";

const S = {
  launch: { name: "Canton — Network announcement", url: "https://www.canton.network/canton-network-press-releases/canton-network-press-release" },
  gs: { name: "Canton — Global Synchronizer & Canton Coin go live", url: "https://www.canton.network/canton-network-press-releases/the-canton-networks-global-synchronizer-and-canton-coin-go-live" },
  messari: { name: "Messari — Canton Network history", url: "https://messari.io/project/canton-network/profile" },
  iq: { name: "IQ.wiki — Canton Network milestones", url: "https://iq.wiki/wiki/canton-network/milestones" },
  iqo: { name: "IQ.wiki — Canton Network overview", url: "https://iq.wiki/wiki/canton-network" },
  dtcc: { name: "DTCC — Tokenizing U.S. Treasuries on Canton", url: "https://www.dtcc.com/press-releases/2025/dtcc-and-digital-asset-partner-to-tokenize-dtc-custodied-us-treasury-securities" },
  cip117: { name: "CIP-0117: Logical Synchronizers", url: "https://ccpedia.xyz/cips/0117" },
  lsu: { name: "Canton — Logical Synchronizer Upgrades live", url: "https://www.canton.network/blog/logical-synchronizer-upgrades" },
  t35: { name: "Forum — Canton 3.4 → 3.5 transition", url: "https://forum.canton.network/t/canton-3-4-to-canton-3-5-transition/8777" },
  forum: { name: "Canton Forum — Announcements", url: "https://forum.canton.network/c/announcements/56" },
  splice: { name: "Splice release notes", url: "https://docs.canton.network/global-synchronizer/release-notes/splice" },
  c373: { name: "Canton 3.7.3 release notes", url: "https://docs.canton.network/global-synchronizer/release-notes/canton-releases/3-7-3" },
  news: { name: "CantonNews — Splice upgrades", url: "https://cantonnews.org/canton-advances-splice-upgrades-across-mainnet-and-testnet" },
  cips: { name: "Canton Improvement Proposals", url: "https://github.com/canton-foundation/cips" },
};

export const MILESTONES: Milestone[] = [
  { id: "announce", date: "2023-05-09", title: "Canton Network announced", theme: "adoption", status: "done", summary: "Digital Asset and about 30 market participants (Goldman Sachs, BNP Paribas, Deutsche Börse, Cboe, Microsoft and others) announce a privacy-enabled 'network of networks' for institutional assets built on Daml.", sources: [S.launch] },
  { id: "pilot", date: "2023-07-15", label: "Mid-2023", title: "Canton Network pilot", theme: "operations", status: "done", summary: "Close to a year of testing, including the Canton Pilot program with financial institutions, precedes the public infrastructure launch.", sources: [S.gs] },
  { id: "gs", date: "2024-07-01", title: "Global Synchronizer and Canton Coin go live", theme: "protocol", status: "done", summary: "The decentralized Global Synchronizer launches after Super Validators vote in favour, alongside the utility token Canton Coin (CC).", sources: [S.gs] },
  { id: "cc", date: "2024-07-01", title: "Canton Coin rewards begin", theme: "economics", status: "done", summary: "Canton Coin starts minting to Super Validators, validators and apps through reward coupons per mining round.", sources: [S.gs] },
  { id: "ust", date: "2024-09-15", label: "Sep 2024", title: "DTCC UST Collateral Network pilot", theme: "adoption", status: "done", summary: "DTCC and Digital Asset complete a pilot tokenizing U.S. Treasuries for collateral use.", sources: [S.messari] },
  { id: "euroclear", date: "2024-10-15", label: "Oct 2024", title: "Euroclear tokenization pilot", theme: "adoption", status: "done", summary: "Euroclear and Digital Asset pilot tokenized UK gilts, Eurobonds and gold.", sources: [S.messari] },
  { id: "lf", date: "2024-11-15", label: "Late 2024", title: "Foundation under The Linux Foundation", theme: "governance", status: "done", summary: "Network governance runs through a neutral foundation hosted by The Linux Foundation; changes go through Canton Improvement Proposals.", sources: [S.iqo, S.cips] },
  { id: "usdc", date: "2025-01-15", label: "Jan 2025", title: "Circle announces native USDC plans", theme: "adoption", status: "done", summary: "Circle announces planned native USDC support on Canton.", sources: [S.messari] },
  { id: "dtcc", date: "2025-12-17", title: "DTCC partnership to tokenize Treasuries", theme: "adoption", status: "done", summary: "After an SEC No-Action Letter, DTCC plans to mint a subset of DTC-custodied U.S. Treasuries on Canton via ComposerX.", sources: [S.dtcc] },
  { id: "collat", date: "2026-01-15", label: "Jan 2026", title: "Cross-border collateral mobility demo", theme: "adoption", status: "done", summary: "An industry working group demonstrates 24/7 cross-border repo and collateral mobility.", sources: [S.iq] },
  { id: "fireblocks", date: "2026-02-03", label: "Feb 2026", title: "Fireblocks custody for Canton Coin", theme: "adoption", status: "done", summary: "Fireblocks launches custody support for CC including qualified custody through its NYDFS-chartered trust company.", sources: [S.iq] },
  { id: "payroll", date: "2026-02-12", label: "Feb 2026", title: "First private stablecoin payroll", theme: "adoption", status: "done", summary: "With Toku and Cantor8, Canton powers a private stablecoin payroll for a global enterprise.", sources: [S.iq] },
  { id: "bloomberg", date: "2026-02-22", label: "Feb 2026", title: "Bloomberg × Kaiko on-chain data", theme: "adoption", status: "done", summary: "Bloomberg reference data, such as U.S. Treasury data, is to be delivered on-chain via Canton with Kaiko.", sources: [S.iq] },
  { id: "dtccmvp", date: "2026-04-01", label: "H1 2026 target", title: "DTCC Treasury MVP in controlled production", theme: "adoption", status: "progress", summary: "DTCC targeted an MVP in a controlled production environment during H1 2026. We have not found public confirmation that it has gone live.", sources: [S.dtcc] },
  { id: "cip117", date: "2026-06-05", title: "CIP-0117 Logical Synchronizers approved", theme: "governance", status: "done", summary: "Approves an abstraction between physical synchronizer nodes and validators so protocol upgrades no longer need a coordinated halt.", sources: [S.cip117] },
  { id: "lsu1", date: "2026-06-27", title: "First Logical Synchronizer Upgrade (PV34 → 35)", theme: "protocol", status: "done", summary: "MainNet moves to Canton protocol version 35 with Canton 3.5; downtime drops from 90 min–3 h to seconds–minutes after a 24-hour topology freeze.", sources: [S.t35, S.lsu] },
  { id: "tbar", date: "2026-07-28", label: "Jul 2026 target → amended", title: "Traffic-based app rewards (CIP-0104)", theme: "economics", status: "progress", summary: "Originally scheduled for MainNet on 28 July 2026 after a dry run; a significant amendment followed lessons from DevNet/TestNet dry runs and Featured App feedback. Splice 0.10.2 already exposes CIP-0104 v1.1 fields.", sources: [S.t35, S.forum, S.splice] },
  { id: "splice083", date: "2026-10-05", title: "Splice 0.8.3 cleared for MainNet", theme: "operations", status: "done", summary: "Two-thirds of Super Validator nodes upgraded; MainNet runs on Canton 3.5.18.", sources: [S.news] },
  { id: "fag", date: "2026-11-05", title: "Featured App Guidance v2.0b, cap $1.50 → $0.79", theme: "economics", status: "done", summary: "New guidance takes effect together with the Super Validator vote lowering the featured app reward cap.", sources: [S.forum] },
  { id: "c373", date: "2026-11-12", title: "Canton 3.7.3 released", theme: "protocol", status: "done", summary: "Maintenance release fixing a sequencer resource leak and making party replication safer.", sources: [S.c373] },
  { id: "recovery", date: "2026-11-16", title: "MainNet LSU validator recovery", theme: "operations", status: "progress", summary: "A small share of validators unprepared for the latest MainNet LSU fell out of consensus; recovery is under way.", sources: [S.forum] },
  { id: "bft", date: "2026-12-01", label: "Phased, tentative", title: "CantonBFT replaces CometBFT", theme: "protocol", status: "progress", summary: "A Canton-native BFT ordering service replaces CometBFT through LSUs; Splice 0.10.2 removes the remaining CometBFT support from the SV app.", sources: [S.t35, S.splice] },
  { id: "traffic", date: "2027-01-15", label: "Experimental", title: "Traffic top-ups through the ledger", theme: "protocol", status: "planned", summary: "Experimental in Canton 3.7: wallets can sell traffic via a Daml interface; the interface may still change.", sources: [S.c373] },
  { id: "hypr", date: "2027-03-01", label: "Alpha", title: "Hybrid Party Replication (HyPR)", theme: "protocol", status: "planned", summary: "Alpha feature improved in 3.7.3; no general-availability date is published.", sources: [S.c373] },
  { id: "dtccscale", date: "2027-04-15", label: "After MVP", title: "DTCC expands size and scope", theme: "adoption", status: "planned", summary: "DTCC plans to grow the project in the months following the MVP, based on client interest.", sources: [S.dtcc] },
];
