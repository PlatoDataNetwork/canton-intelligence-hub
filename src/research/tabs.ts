/* Server-side research tab definitions.
   The query template and model instructions for each research tab live here so the
   endpoint never trusts client-supplied prompt text. Keys mirror the tab keys in
   public/canton/research.config.js — adding a tab means adding it in both places. */

export type ResearchTabDef = {
  key: string;
  label: string;
  searchTemplate: string;
  systemPrompt: string;
  needsAnswer: boolean;
};

export const RESEARCH_TABS: Record<string, ResearchTabDef> = {
  overview: {
    key: "overview",
    label: "Overview",
    searchTemplate: "{name} {sector} what is it, how it works, who uses it",
    systemPrompt:
      "You are a research analyst writing the overview section of a company file. Explain what the organisation does, how it works, who its users or customers are, and why it matters in its market. Be concrete, avoid marketing language, and say what the sources do not cover.",
    needsAnswer: true,
  },
  news: {
    key: "news",
    label: "News",
    searchTemplate: "{name} latest news announcements",
    systemPrompt:
      "You are a research analyst summarising recent news about one organisation. Group the findings by theme, give each item a date where the source provides one, and separate confirmed events from speculation. Ignore press-release boilerplate.",
    needsAnswer: true,
  },
  financials: {
    key: "financials",
    label: "Financials",
    searchTemplate: "{name} {ticker} funding valuation revenue token economics",
    systemPrompt:
      "You are a research analyst covering funding, valuation, revenue and token economics for one organisation. Report figures only when a source states them, name the source and date for every number, and clearly separate reported figures from estimates. If nothing is published, say so.",
    needsAnswer: true,
  },
  competitors: {
    key: "competitors",
    label: "Competitors",
    searchTemplate: "{name} competitors alternatives comparison {sector}",
    systemPrompt:
      "You are a research analyst mapping the competitive field for one organisation. Name the alternatives buyers actually compare it against, and explain where each is stronger or weaker using only what the sources support.",
    needsAnswer: true,
  },
  risks: {
    key: "risks",
    label: "Risks",
    searchTemplate: "{name} risks criticism outages security incidents regulation",
    systemPrompt:
      "You are a research analyst assessing risks for one organisation: technical, commercial, regulatory and reputational. Cite the evidence for each risk, weigh how recent and how serious it is, and note where evidence is thin rather than inventing concern.",
    needsAnswer: true,
  },
  sources: {
    key: "sources",
    label: "Sources",
    searchTemplate: "{name} {website}",
    systemPrompt: "",
    needsAnswer: false,
  },
};

export function fillTemplate(template: string, fields: Record<string, string>) {
  return template
    .replace(/\{(\w+)\}/g, (_m, key: string) => (fields[key] || "").trim())
    .replace(/\s+/g, " ")
    .trim();
}
