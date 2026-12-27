# Company briefings (/infiniti/signals/research/briefing/{company})
- `companies.json` fixes the 100 companies and their addresses. Addresses are published, so never rename a slug; add new companies at the end.
- `build.ts` is the only place content is chosen. The page and the PDF both draw its result, so they cannot disagree. No AI call is made.
- The registry's `adoption` stage is matched from keywords and is often wrong about Canton, so it is never printed or used for ordering.
- Say what is missing rather than fill it in, and keep the note that shared coverage is not a business relationship.
- `tagged-pdf.ts` adds the structure tree jsPDF lacks. Draw all text through `mark` and all decoration through `decor`, or a screen reader loses it.
- Index cards come from `briefingRows`: one read of recent stories for all companies, then the same `mergeStories` list and `STORY_ROWS` limit as the briefing, so a card never shows a headline its briefing would not. Never query per company.
- The web search is paid. Only `CompanyWebResults` asks, only for a company the reader opened, with a short delay so passed-over cards send nothing; never search on hover, page load or filtering. It reuses the research panel and its cache, not a copy.
- Cards stay real links to the full briefing; only a plain left click opens the panel (`?company=slug`).
