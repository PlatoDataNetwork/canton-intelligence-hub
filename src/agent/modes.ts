// How the Analyst page can answer. The browser sends only the mode's key; the instruction text always comes from here.

export type AnalystMode = "answer" | "deep" | "simple" | "debate" | "brief";

export const MODES: { key: AnalystMode; label: string; hint: string }[] = [
  { key: "answer", label: "Answer", hint: "Straight to the point, checked against the live web" },
  { key: "deep", label: "Deep dive", hint: "Reads whole pages and takes longer" },
  { key: "simple", label: "Explain it", hint: "Plain words and one good analogy" },
  { key: "debate", label: "Both sides", hint: "The strongest case for and against" },
];

export const parseMode = (raw: unknown): AnalystMode | null =>
  raw === "brief" || MODES.some((m) => m.key === raw) ? (raw as AnalystMode) : null;

const LIVE = `This question comes from the live Analyst page. In your first step, call the site tools you need and you_search together, in the same step, so the answer rests on both the site's own dataset and the web as it is right now. This replaces the rule to use you_search only when the site has nothing. Pick a freshness that fits the question ("day" or "week" for news, "month" or "year" otherwise) and write a specific search query, never the visitor's follow-up wording on its own. Prefer our own page when it covers a fact; cite the web page when it is newer or adds something. When the two disagree, say so and give both dates. Give the date of anything recent. Do not write a "Sources" list at the end: the page shows the sources beside the answer.`;

const STYLE: Record<AnalystMode, string> = {
  answer: "Answer in under 180 words unless the question needs a table. Put the answer in the first sentence.",
  deep: `Do a deep dive. Search from at least two angles, use extraction_mode "full_page" or read_page on the most important sources, then write 400 to 700 words under short headings: what is known, what it rests on, what is uncertain, what to watch next. Use a table when comparing.`,
  simple: "Explain it to a smart person who has never worked in finance or crypto. Under 170 words, no jargon without a plain meaning beside it, one concrete everyday analogy, and say where the analogy breaks.",
  debate: "Set out both sides. Two headings, \"The case for\" and \"The case against\", each with the two or three strongest points that evidence supports, cited. Then one short paragraph on which side the evidence favours and what would change your mind. This is about technology, adoption and strategy, never about whether to buy, sell or hold anything.",
  brief: "Write a briefing. Call search_feed with the days value the visitor names and an empty-handed query such as \"latest\", and you_search with freshness day or week. Give the four to six developments that matter most, newest first, each as one bullet: a bold headline, one sentence on what happened with its date, one on why it matters. Merge reports of the same event. Leave out anything older than the period asked for, and say plainly when the period was quiet.",
};

export const modeNote = (mode: AnalystMode) => `${LIVE}\n\n${STYLE[mode]}`;
