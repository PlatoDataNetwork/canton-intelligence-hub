# Botric GEO audit remediation — December 6, 2026

## What the uploaded files contain

Both uploaded files describe one audit of `https://canton.w3ai.io`, captured November 30, 2026 at 12:37 UTC.

- `botric-geo-audit-canton.w3ai.io_1.pdf` is the six-page human-readable report.
- `botric-geo-audit-canton.w3ai.io_1.json` is the complete machine-readable result: crawler access, `llms.txt`, schema, metadata, content structure, AI discovery files, trust signals, platform scores, and detailed citability measurements.
- The uploaded audit's homepage score is **45**, with citability **33**. The **48** shown in Network Analytics is a saved Botric visibility/GEO score from a different run; it is not the live technical-readiness percentage.
- The PDF's embedding-proximity check was skipped because the auditor's optional `sentence-transformers` dependency was absent. That is a scanner limitation, not a website error.

## Already fixed before this remediation

The November audit was older than the current site. The live homepage already supplied canonical metadata, WebSite/Organization/FAQPage JSON-LD, an RSS link, organized `llms.txt` sections and links, `/ai/summary.json`, `/ai/faq.json`, `/ai/service.json`, crawler access, descriptive hero alt text, HSTS, CSP, and X-Frame-Options. These were preserved.

## Implemented in this remediation

- Exact `Canton Signals` H1, with `Network Index Protocol` retained as a separate visible subtitle.
- Answer-first introduction and an explicit answer capsule.
- Consistent homepage title, description, Open Graph text, and schema descriptions; corrected `Ecosystym` to `Ecosystem`.
- WebPage, WebApplication, and FAQPage homepage graph, with `dateModified`, `inLanguage`, publisher/author references, Speakable selectors, and a truthful free Offer.
- Visible update date, English/x-default alternates, sitemap discovery link, and an AI agent-tool manifest at `/.well-known/webmcp.json`.
- Dated AI discovery text/files and a corrected canonical Signals link in the well-known `llms.txt` copy.
- Sourced technical definitions, an evidence comparison table, first-party methodology and its limitations, publisher biography/contact, social profiles, and primary-source links.
- Semantic lists, an attributed blockquote, descriptive alt text for the Agent image, and a keyboard skip link to the main content.
- Twenty-two live checks in Network Analytics → GEO for crawler access, sitemaps, `llms.txt`, homepage metadata/schema, content formats, alt text, accessibility, RSS, AI JSON files, and the agent manifest.
- Recognizable ChatGPT, Perplexity, Gemini, Claude, and Google AI icons in GEO cards and crawler rows, AI Visibility, prompt results, competitor comparisons, and Brand Perception.
- Network Analytics canonical and share URL now use `https://canton.w3ai.io/network/analytics`.

## Deliberately not fabricated

No Wikipedia/Wikidata entry, review, testimonial, aggregate rating, personal credential, physical address, telephone number, unsupported locale, or product/shopping feed was invented. Article schema is not applied to the homepage because it is not an article. Those generic auditor suggestions are not valid features for this homepage.

## Verification

- 23 focused Vitest checks pass, covering platform identities/icons, schema/date/offer rules, live-signal parsing, discovery files, and crawler behavior.
- The server-rendered preview homepage has the exact brand H1, canonical URL, RSS and agent-manifest links, complete schema dates, no missing image alt text, skip link, lists/table, and attributed quote.
- Network Analytics reports **22/22 live checks passing**. Saved Botric score remains separate and explicitly labelled.
- Chromium desktop/mobile and WebKit mobile checks passed without page errors or horizontal overflow. Platform icons were counted and visually inspected in GEO, AI Visibility, Prompts, Competitors, and Brand Perception.

## External verification still required

Publish/deploy this version to the public host, then run a new Botric audit. The saved **48** cannot truthfully be rewritten in the dashboard and will change only when Botric supplies a new result.
