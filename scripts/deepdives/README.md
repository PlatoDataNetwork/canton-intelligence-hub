# Company deep dive research files

One `<id>.json` per company, rendered by `python3 scripts/publish-company-deepdive.py <id>`.
Canton people + LinkedIn links come only from `_people.json` (sheet's LinkedIn tab) — never add other personal profile links.

Schema (all text is plain text; `[n]` cites sources[n-1]; `**x**` = bold):
{
 "name": "Kaiko", "tagline": "short company tagline from its own website (no words 'Research Report')",
 "sector": "Data", "desc": "1 sentence catalog description",
 "og_sub": "Canton Super Validator, data products, people, partners",
 "summary": ["3 paragraphs: what it is, scale/funding, Canton role"],
 "profile": [["Name","..."],["Founded","..."],["Headquarters","..."],["Tagline","..."],["Scale","..."],["Funding / ownership","..."],["Canton role","..."],["Links","website and official social only"]],
 "canton": ["3-5 paragraphs: how it joined Canton, roles (Super Validator, Foundation member, board, committees, apps, validators), what it built/announced on Canton, dates, why it matters"],
 "chart": {"title":"...","unit":"","bars":[["label",number],...]}   // optional, only real sourced numbers (funding rounds, AUM, revenue, customers...)
 "business": ["2-4 paragraphs: model, customers, funding/financials, recent news 2025-2026"],
 "technology": ["1-3 paragraphs"], "products": [["Product","what it does [n]"]],
 "partners": {"intro":["1 paragraph"],"rows":[["Partner","relationship [n]"]]},
 "people_intro": ["1 paragraph on founders/leaders backgrounds"], "leaders": [["Name","Role"]],
 "analysis": {"strengths":"...","risks":"...","watch":"..."},
 "sources": [["Publisher — Title (date)","https://..."]]   // 8-18 real URLs you actually opened
}
Rules: facts only from sources you read; never invent numbers, names or dates; mark company-claimed figures as such; ~1,500-2,000 words total.
