# FG Communities Holdings (Nasdaq: FGC, FGCPP): brand spec for content generation

Version 1, November 5, 2026. Prepared by RetailVolts. Use with `FGC_approved_facts.md`, the `templates/` folder and the `logos/` folder.

## 1. Colors

| Name | Hex | Use |
|---|---|---|
| Navy | #172D68 | Logo, headlines, key figures |
| Blue | #2970E1 | Small capital labels, links, thin lines. Never body text. |
| Light blue | #547EFF | Accents only (progress bars, stripes). Never text. |
| Ink | #1B2333 | Body text |
| Grey | #5B6475 | Footers, fine print |
| Paper | #F7F9FD | Card backgrounds |
| White | #FFFFFF | Page backgrounds, panels |

Rules:
- Backgrounds are always light (White or Paper). No dark card backgrounds.
- Navy carries the brand. Blue and light blue are used sparingly.
- No other colors, gradients or color effects.

## 2. Logo

Files in `logos/` (transparent PNG):
- `FGC_logo_stacked_navy.png`: primary, for light backgrounds
- `FGC_logo_stacked_white.png`: for navy backgrounds
- `FGC_logo_square_navy.png`: the FG square alone, for avatars and favicons

Rules:
- Stacked logo (FG square, COMMUNITIES above HOLDINGS) appears top left on every card.
- Clear space around the logo: at least half the height of the FG square.
- Minimum size: FG square 24px tall. Smaller than that, use the FG square alone.
- Never recolor, stretch, outline, add effects or retype the logo.

## 3. Type

- Font: Poppins (Google Fonts). Bold for headlines and figures, Regular for body, SemiBold capitals with wide letter spacing for small labels.
- Headlines in sentence case. Capitals only for small labels.
- Write "Form 8‑K" with a non-breaking hyphen so it never splits across lines.

## 4. Formats and templates

Each template in `templates/` is a self-contained HTML file. Replace the `{{PLACEHOLDERS}}`, then render at the size in the file name (for example with a headless browser screenshot).

| Platform | Size (px) | Templates |
|---|---|---|
| X | 1600 × 900 | headline, stat, photo, filing |
| LinkedIn | 1200 × 1200 | headline, stat, photo, filing |
| Telegram | 1280 × 720 | headline, stat, photo, filing |

Placeholders:
- `{{LABEL}}`: short capital label above the headline (for example "Our mission"). 2 to 5 words.
- `{{HEADLINE}}`: one sentence, sentence case, ideally under 70 characters.
- `{{BODY}}`: one or two plain sentences, under 160 characters.
- `{{SOURCE}}`: "Source: [source], [date]." Goes in the footer after the company line.
- Stat template: `{{QUALIFIER_n}}` (for example "approx." or a place name), `{{FIGURE_n}}` (the number), `{{FIGURE_n_TEXT}}` (what it measures), `{{FIGURE_n_DETAIL}}` (one short detail line).
- Photo template: `{{PHOTO_URL}}`. The caption "Photo: FG Communities, Inc., a separate privately held company" is built in. Use only photos of FG Communities, Inc. properties, or change the caption to match the actual source.
- Filing template: `{{FORM}}` (for example 8‑K), `{{FILING_DATE}}`, `{{SUMMARY}}` (one plain sentence on what the filing is about).

Fixed on every card: logo top left, "Nasdaq: FGC" tag top right, footer at the bottom.

## 5. Footers and captions

- Card footer: "FG Communities Holdings Inc. (Nasdaq: FGC, FGCPP). Source: [source], [date]."
- Website and deck: the full forward-looking statements and two-company disclaimer.
- Photos of FG Communities, Inc. properties: "Photo: FG Communities, Inc., a separate privately held company."
- Photos: bright daylight, wooded communities, refreshed homes, Carolina landscapes. No identifiable residents, no street numbers.

## 6. Voice and content rules

- Calm, institutional and plain. Short, human sentences. One idea per post.
- State facts with their source. Never say what a fact means for an investor.
- Only use figures from `FGC_approved_facts.md`.
- Two companies, never blurred: FG Communities Holdings Inc. (public, FGC) holds about 10% of FG Communities, Inc. (private). The 100+ communities and 4,000+ homesites belong to FG Communities, Inc. Never write "our communities" or "our portfolio" for them. The listed company directly owns Garner and Mars Hill only.
- Never: stock price, price targets, returns, yield calculations, valuation, NAV, market cap, "undervalued", predictions, emojis, exclamation marks, hashtags other than $FGC.
- Preferred dividends: always "when declared by the Board". Never present a dividend as a promise.
- Joe Moglia and Michael Anise have no title at the listed company. Do not give them one.
- Nothing posts without approval. Kyle Cerminara approves and involves counsel as needed.
