/** Source-checked guides. Every step names the pages that support it; official docs read on CHECKED. */
export const CHECKED = "2026-12-30";
const D = "https://docs.canton.network";
export const SOURCES = {
  transactions: { title: "How transactions work", url: `${D}/overview/learn/how-transactions-work` },
  architecture: { title: "Architecture overview", url: `${D}/overview/learn/architecture` },
  privacy: { title: "Privacy model for app developers", url: `${D}/appdev/deep-dives/privacy-model` },
  protocol: { title: "Canton protocol specification", url: `${D}/overview/reference/canton-protocol-specification` },
  usecases: { title: "Use cases: delivery versus payment", url: `${D}/overview/understand/use-cases` },
  gsync: { title: "Global Synchronizer overview", url: `${D}/global-synchronizer/understand/overview` },
  tokenomics: { title: "Tokenomics of the Global Synchronizer", url: `${D}/overview/reference/tokenomics-of-gsync` },
  coin: { title: "Canton Coin and the Global Synchronizer", url: `${D}/overview/understand/canton-coin` },
  apprewards: { title: "Traffic-based app rewards", url: `${D}/global-synchronizer/splice-fundamentals/traffic-based-app-rewards` },
  crosssync: { title: "Cross-synchronizer DvP example", url: `${D}/overview/reference/cross-sync-dvp-example` },
  token: { title: "Canton Network Token Standard", url: `${D}/appdev/deep-dives/token-standard` },
  cips: { title: "CIP reference", url: `${D}/overview/reference/what-are-cips` },
  svgov: { title: "Super Validator governance reference", url: `${D}/overview/reference/sv-governance-reference` },
  openapi: { title: "Canton Signals OpenAPI description", url: "https://canton.w3ai.io/api/public/v2/openapi.json" },
} as const;
export type SourceId = keyof typeof SOURCES;
export type Guide = { slug: string; level: string; title: string; summary: string; steps: { title: string; text: string; sources: SourceId[] }[]; watch: string; related: { label: string; to: string }[] };

export const GUIDES: Guide[] = [
  {
    slug: "privacy", level: "Start here", title: "How Canton keeps a shared transaction private",
    summary: "Several parties can settle in one transaction while each sees only its own part. This is how the pieces divide the work.",
    steps: [
      { title: "Two jobs, kept apart", text: "Canton separates checking a transaction from ordering it. Validators run the Daml contract code and check the parts that involve the parties they host. Synchronizers put messages in order and deliver them.", sources: ["protocol", "architecture"] },
      { title: "A transaction becomes views", text: "The submitting validator splits the transaction into encrypted views, one for each group of stakeholders. A validator receives a view only if it hosts one of those parties.", sources: ["transactions", "privacy"] },
      { title: "The synchronizer orders what it cannot read", text: "Sequencers see who should receive a message and how large it is, not what it says. Mediators collect the confirmations and declare the outcome.", sources: ["protocol", "transactions"] },
      { title: "It commits as a whole or not at all", text: "Each validator checks its own views and answers. If the needed confirmations arrive, every part commits together. Otherwise none does.", sources: ["transactions"] },
    ],
    watch: "Not everything is private. Canton Coin balances and transfers are publicly visible, and the super validators that run the Global Synchronizer can see governance transactions.",
    related: [{ label: "Wiki: privacy and permissions", to: "/wiki?topic=privacy" }, { label: "Wiki: atomic transactions", to: "/wiki?topic=atomic-transactions" }, { label: "See public transfers", to: "/network?view=transfers" }],
  },
  {
    slug: "canton-coin", level: "Economics", title: "What Canton Coin pays for, and how new coin is made",
    summary: "Using the Global Synchronizer burns Canton Coin. Running and using the network mints it. The two are set by different rules.",
    steps: [
      { title: "Network use is called traffic", text: "Submitting a transaction uses traffic, measured by message size plus a small amount for each recipient. Every validator has a free allowance that refills, and buys more once that is used up.", sources: ["tokenomics", "coin"] },
      { title: "Paid traffic burns coin", text: "Traffic is priced in US dollars and paid in Canton Coin, which is permanently removed. The same use therefore burns more coin when the coin's price is low.", sources: ["tokenomics"] },
      { title: "Each round can mint new coin", text: "Rounds start every ten minutes by default. A published schedule caps how much each round can mint: 5% is set aside for the development fund, and the rest is divided among validators, application providers and super validators.", sources: ["tokenomics"] },
      { title: "Rewards follow recorded activity", text: "Validators and application providers mint in proportion to their recorded activity, up to a cap. Super validators mint in proportion to their weight. A change that measures applications by traffic (CIP-0104) was approved but, when we last checked, not yet switched on for MainNet.", sources: ["tokenomics", "apprewards"] },
    ],
    watch: "Supply can grow or shrink: it depends on whether more coin is minted than burned. None of this predicts a price or promises a reward, and the rules change by vote.",
    related: [{ label: "Wiki: Canton Coin", to: "/wiki?topic=canton-coin" }, { label: "Rounds and rewards", to: "/network?view=economy" }, { label: "Validator economics model", to: "/validators#economics" }],
  },
  {
    slug: "settlement", level: "Institutional", title: "Swapping an asset for payment in one step",
    summary: "Delivery versus payment ties an asset and its payment together, so neither side is left waiting for the other.",
    steps: [
      { title: "Name the two legs", text: "One leg delivers the asset and the other pays for it. Settled separately, one can finish while the other fails.", sources: ["usecases"] },
      { title: "Put both legs in one transaction", text: "On Canton both legs can sit in a single transaction. They complete together or not at all, and parties outside the trade do not see it when both legs settle where only the trading parties are stakeholders.", sources: ["usecases"] },
      { title: "Bring them to a common synchronizer", text: "When the asset and the cash live on different synchronizers, their contracts are first reassigned to one that everyone involved is connected to. The Global Synchronizer can play that part.", sources: ["crosssync"] },
      { title: "Use the shared token interfaces", text: "The Canton Network Token Standard (CIP-0056, with a second version in CIP-0112) defines common interfaces, so wallets and applications can work with tokens from different issuers.", sources: ["token"] },
    ],
    watch: "An atomic ledger step does not settle what sits off the ledger. Check who holds the underlying asset, what the token legally represents and which law applies.",
    related: [{ label: "Wiki: delivery versus payment", to: "/wiki?topic=delivery-versus-payment" }, { label: "Wiki: asset tokenization", to: "/wiki?topic=tokenization" }, { label: "Research library", to: "/research" }],
  },
  {
    slug: "governance", level: "Governance", title: "How a change to the network gets decided",
    summary: "A public proposal and an on-chain vote are two separate steps. Knowing which one you are looking at avoids reading a plan as a fact.",
    steps: [
      { title: "It starts as a proposal", text: "A Canton Improvement Proposal (CIP) is a public document. Anyone can write one, and it is discussed on a public mailing list before a super validator sponsors it.", sources: ["cips"] },
      { title: "Super validators vote on it", text: "A CIP is approved with a two-thirds majority of super validator rights holders in a ten-day vote.", sources: ["cips"] },
      { title: "The rule changes on the ledger", text: "A change to live settings needs its own on-chain vote request. It passes once enough super validators accept, is rejected once enough refuse, and expires if its deadline passes first. It can also be set to take effect later.", sources: ["svgov"] },
      { title: "Read the status, not the headline", text: "Approved means the vote passed. For a CIP that needs a change on the ledger, Final means two-thirds of super validators have put it in place.", sources: ["cips"] },
    ],
    watch: "A CIP number does not mean a feature is live. Compare its status with the on-chain votes.",
    related: [{ label: "Governance: open votes and CIPs", to: "/governance" }, { label: "Wiki: governance and CIPs", to: "/wiki?topic=governance" }, { label: "Wiki: super validators", to: "/wiki?topic=super-validators" }],
  },
  {
    slug: "agents", level: "Developers", title: "Connect a program or AI agent to Canton Signals",
    summary: "Read the Project Registry and Signal Feed from your own code, or let an AI assistant look things up for you.",
    steps: [
      { title: "Get a free key", text: "Request one on the API page. It is shown once, starts with csk_ and belongs on your server, not in browser code.", sources: ["openapi"] },
      { title: "Make a first request", text: "Ask /v2/projects for companies and /v2/signals for stories. Send the key in the x-api-key header.", sources: ["openapi"] },
      { title: "Keep up without re-reading everything", text: "Poll /v2/changes with the time you last read, or mirror the feed with the cursor from /v2/signals/sync.", sources: ["openapi"] },
      { title: "Or connect over MCP", text: "Assistants that support remote MCP servers can use the address on the Agent SDK page. It reads public snapshots and needs no key.", sources: ["openapi"] },
    ],
    watch: "This is the Canton Signals research API. It is not the Canton Ledger API, which your application uses to submit transactions.",
    related: [{ label: "Agent SDK", to: "/agent-sdk" }, { label: "API reference", to: "/api" }, { label: "Wiki: Ledger API", to: "/wiki?topic=ledger-api" }],
  },
];
