/* Infiniti Markets LLC research disclosure — single source for the Disclaimer page and every export.
   Full version goes at the end of each export; the short version is the per-page footer. */
export const DISCLOSURE_TITLE = "INFINITI MARKETS LLC";
export const DISCLOSURE_SUBTITLE = "RESEARCH DISCLAIMER & IMPORTANT DISCLOSURES";
export const DISCLOSURE_TAGLINE = "PRIVATE & CONFIDENTIAL | FOR INFORMATIONAL PURPOSES ONLY";

export const DISCLOSURE_SECTIONS: [string, string][] = [
  ["Independent Research & Analysis", "This research report has been prepared by Infiniti Markets LLC (“Infiniti”) for informational, analytical, and educational purposes only. The information, opinions, forecasts, estimates, and conclusions presented herein are based on publicly available information, third-party data sources, proprietary analytical methodologies, and artificial intelligence-assisted research."],
  ["Not Investment Advice", "Nothing contained in this report constitutes investment, financial, legal, tax, or trading advice, or an offer, solicitation, or recommendation to purchase, sell, or hold any security, digital asset, derivative, prediction market contract, or other financial instrument. Infiniti is not acting as an investment adviser, broker-dealer, or fiduciary in connection with this report."],
  ["Accuracy & Data Reliability", "Although reasonable efforts are made to obtain information from sources believed to be reliable, Infiniti makes no representation or warranty, express or implied, regarding the accuracy, completeness, timeliness, or reliability of any information presented. Data, market conditions, financial metrics, and analytical conclusions may change without notice."],
  ["Artificial Intelligence & Automated Analysis", "Certain research, financial models, projections, sentiment assessments, and analytical conclusions may be generated or assisted by artificial intelligence, machine learning, and automated data-processing systems. AI-generated outputs may contain errors, omissions, inconsistencies, or unsupported assumptions and should be independently verified before being relied upon."],
  ["Forward-Looking Statements & Risk", "Any forecasts, valuations, price targets, probability estimates, or forward-looking statements reflect assumptions and expectations as of the publication date and are inherently uncertain. Actual outcomes may differ materially. Historical performance, backtested results, and simulated trading outcomes are not reliable indicators of future performance."],
  ["Conflicts of Interest", "Infiniti, its affiliates, employees, clients, or business partners may maintain commercial relationships with, provide services to, or hold financial interests in entities or instruments discussed in this report. Such relationships may present actual or potential conflicts of interest."],
  ["Distribution & Intellectual Property", "This report, including its analytical framework, proprietary methodologies, visualizations, and original research content, is the intellectual property of Infiniti Markets LLC, except where third-party rights apply. Unauthorized reproduction, modification, redistribution, or commercial use is prohibited without prior written consent."],
  ["Limitation of Liability", "To the fullest extent permitted by applicable law, Infiniti Markets LLC disclaims liability for losses or damages arising from reliance upon this report, including investment decisions, trading activity, or actions taken based on its contents. Nothing herein excludes liability that cannot lawfully be excluded."],
];

export const DISCLOSURE_CLOSING = [
  "© 2026 Infiniti Markets LLC. All Rights Reserved.",
  "INFINITI MARKETS | AI-POWERED FINANCIAL & MARKET INTELLIGENCE",
  "Research generated using proprietary data aggregation, analytical models, and AI-assisted intelligence systems.",
  "PRIVATE & CONFIDENTIAL — NOT INVESTMENT ADVICE",
];

export const DISCLOSURE_SHORT =
  "© 2026 Infiniti Markets LLC. All Rights Reserved. This report is provided for informational purposes only and does not constitute investment advice or a recommendation to trade. Research may incorporate AI-generated analysis and third-party data that have not been independently verified. Past performance does not guarantee future results.";

/** Plain-text lines of the full disclosure (for CSV and text exports). */
export function disclosureLines(): string[] {
  return [DISCLOSURE_TITLE, DISCLOSURE_SUBTITLE, DISCLOSURE_TAGLINE, "", ...DISCLOSURE_SECTIONS.flatMap(([h, b]) => [h, b, ""]), ...DISCLOSURE_CLOSING];
}

/** Markdown block appended to the end of every Markdown export. */
export function disclosureMarkdown(): string {
  return ["", "---", "", `## ${DISCLOSURE_TITLE}`, "", `### ${DISCLOSURE_SUBTITLE}`, "", `**${DISCLOSURE_TAGLINE}**`, "",
    ...DISCLOSURE_SECTIONS.flatMap(([h, b]) => [`#### ${h}`, "", b, ""]), "⸻", "", ...DISCLOSURE_CLOSING.flatMap((l) => [l, ""]), "---", "", `_${DISCLOSURE_SHORT}_`, ""].join("\n");
}

/** Rows appended after the data in every CSV export (one cell per row). */
export function disclosureCsvRows(): string[][] {
  return [[], [DISCLOSURE_SHORT], [], ...disclosureLines().map((l) => [l])];
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
/** Print-only HTML: full disclosure on the final page plus a repeating short footer. */
export function disclosurePrintHtml(): string {
  return `<section class="ci-print-disclosure" aria-hidden="true"><h2>${DISCLOSURE_TITLE}</h2><h3>${DISCLOSURE_SUBTITLE}</h3><p><b>${DISCLOSURE_TAGLINE}</b></p>${DISCLOSURE_SECTIONS.map(([h, b]) => `<h4>${esc(h)}</h4><p>${esc(b)}</p>`).join("")}<hr>${DISCLOSURE_CLOSING.map((l) => `<p>${esc(l)}</p>`).join("")}</section><div class="ci-print-footer" aria-hidden="true">${esc(DISCLOSURE_SHORT)}</div>`;
}

/** Prints the page with the full disclosure appended as the last page and the short notice on every page. */
export function printWithDisclosure() {
  const box = document.createElement("div");
  box.className = "ci-print-only";
  box.innerHTML = disclosurePrintHtml();
  document.body.appendChild(box);
  const done = () => { box.remove(); window.removeEventListener("afterprint", done); };
  window.addEventListener("afterprint", done);
  window.print();
  setTimeout(done, 60_000);
}
