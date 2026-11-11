/* Canton Open Intelligence — research workspace configuration.
   Single source of truth for the analyst tab: what the entity is called, which
   fields of the host app's project object to use, the research tabs and the
   prompt library. Tab keys must match src/research/tabs.ts. */
window.CIResearchConfig = {
  entityLabel: "company",

  // Maps the host app's own project object, so nothing in the data model changes.
  fields: {
    id: "id",
    name: "name",
    ticker: "ticker",
    website: "website",
    sector: "sector",
    logo: "logo",
    summary: "summary",
  },

  generateAiPrompts: true,

  tabs: [
    { key: "overview", label: "Overview", icon: "book-open", answer: true, searchTemplate: "{name} what is it, how it works, who uses it" },
    { key: "news", label: "News", icon: "newspaper", answer: true, searchTemplate: "{name} latest news announcements" },
    { key: "financials", label: "Financials", icon: "chart-line", answer: true, searchTemplate: "{name} funding valuation revenue token economics" },
    { key: "competitors", label: "Competitors", icon: "users", answer: true, searchTemplate: "{name} competitors alternatives comparison" },
    { key: "risks", label: "Risks", icon: "shield", answer: true, searchTemplate: "{name} risks criticism outages security incidents regulation" },
    { key: "sources", label: "Sources", icon: "link", answer: false, searchTemplate: "{name} {website}" },
  ],

  prompts: [
    { id: "p-sum", category: "Market", tag: "Position", text: "What does {name} actually sell, and who pays for it today?", tab: "overview" },
    { id: "p-size", category: "Market", tag: "Demand", text: "What evidence exists that {name} has paying customers or live deployments?", tab: "overview" },
    { id: "p-token", category: "Market", tag: "Token", text: "Does {name} have a token, and what does it do in the product?", tab: "financials" },
    { id: "p-fund", category: "Market", tag: "Funding", text: "How much has {name} raised, from whom, and at what valuation?", tab: "financials" },
    { id: "p-comp", category: "Market", tag: "Rivals", text: "Which alternatives would a buyer compare {name} against, and why?", tab: "competitors" },
    { id: "p-win", category: "Market", tag: "Edge", text: "What does {name} claim to do better than those alternatives, and is it sourced?", tab: "competitors" },
    { id: "p-risk", category: "Risk", tag: "Downside", text: "What are the strongest arguments against {name} succeeding?", tab: "risks" },
    { id: "p-sec", category: "Risk", tag: "Security", text: "Has {name} had any security incident, outage or exploit?", tab: "risks" },
    { id: "p-reg", category: "Risk", tag: "Regulation", text: "How does regulation affect {name} and its customers?", tab: "risks" },
    { id: "p-grow", category: "Growth", tag: "Traction", text: "What has {name} shipped or announced in the last six months?", tab: "news" },
    { id: "p-part", category: "Growth", tag: "Partners", text: "Which institutions or vendors have publicly partnered with {name}?", tab: "news" },
    { id: "p-tech", category: "Technology", tag: "Stack", text: "How is {name} built, and what is unusual about its architecture?", tab: "overview" },
    { id: "p-sources", category: "Evidence", tag: "Primary sources", text: "Which official websites, filings, repositories and primary documents best support an independent review of {name}?", tab: "sources" },
  ],

  youSearch: { count: 10, freshness: "month", maxPerSite: 2 },
};
