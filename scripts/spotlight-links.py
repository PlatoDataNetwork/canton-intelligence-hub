#!/usr/bin/env python3
"""Insert a "Company links" block (GitHub + social) into every company spotlight article.

Reads registry.json for each company's recorded links and writes the block just
before the article's "Sources" heading. Re-running replaces an existing block.
"""
import json
import re
from urllib.parse import urlparse

REGISTRY = "public/canton/data/registry.json"
SPOTLIGHTS = "public/canton/research/spotlights.json"

ORDER = ["website", "github", "x", "linkedin", "docs", "discord", "telegram"]

# fill="none" stroke icons are marked with stroke=True
ICONS = {
    "website": ('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">'
                '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/>'
                '<path d="M12 3c2.6 2.4 4 5.6 4 9s-1.4 6.6-4 9c-2.6-2.4-4-5.6-4-9s1.4-6.6 4-9z"/></svg>'),
    "github": ('<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .3a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2c-3.3.7-4-1.6-4-1.6-.6-1.4-1.3-1.8-1.3-1.8-1.1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1.1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.8-1.6-2.7-.3-5.5-1.3-5.5-5.9 0-1.3.5-2.4 1.2-3.2-.1-.3-.5-1.5.1-3.2 0 0 1-.3 3.3 1.2a11.5 11.5 0 0 1 6 0C17.3 4.7 18.3 5 18.3 5c.6 1.7.2 2.9.1 3.2.8.8 1.2 1.9 1.2 3.2 0 4.6-2.8 5.6-5.5 5.9.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A12 12 0 0 0 12 .3z"/></svg>'),
    "x": ('<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18.2 2.2h3.3l-7.2 8.3 8.5 11.2h-6.7l-5.2-6.8-5.9 6.8H1.7l7.7-8.8L1.3 2.2h6.9l4.7 6.2 5.3-6.2zm-1.2 17.5h1.8L7.1 4.1H5.2l11.8 15.6z"/></svg>'),
    "linkedin": ('<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.4 20.5h-3.5v-5.6c0-1.3 0-3-1.9-3s-2.1 1.4-2.1 2.9v5.7H9.4V9h3.4v1.6h.1c.5-.9 1.6-1.9 3.4-1.9 3.6 0 4.3 2.4 4.3 5.5v6.3zM5.3 7.4a2.1 2.1 0 1 1 0-4.1 2.1 2.1 0 0 1 0 4.1zM7.1 20.5H3.6V9h3.5v11.5zM22.2 0H1.8C.8 0 0 .8 0 1.7v20.6c0 1 .8 1.7 1.8 1.7h20.4c1 0 1.8-.8 1.8-1.7V1.7c0-1-.8-1.7-1.8-1.7z"/></svg>'),
    "docs": ('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">'
             '<path d="M6 2h9l5 5v15H6z" stroke-linejoin="round"/><path d="M15 2v5h5"/>'
             '<path d="M9 12h7M9 16h7"/></svg>'),
    "discord": ('<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.3 4.4a19.8 19.8 0 0 0-4.9-1.5.07.07 0 0 0-.08.04c-.21.37-.44.86-.6 1.25a18.3 18.3 0 0 0-5.5 0c-.16-.4-.4-.87-.62-1.25a.08.08 0 0 0-.08-.03A19.7 19.7 0 0 0 3.7 4.4a.07.07 0 0 0-.04.02C.53 9.05-.32 13.58.1 18.06a.08.08 0 0 0 .03.05 19.9 19.9 0 0 0 6 3.03.08.08 0 0 0 .08-.03c.46-.63.87-1.3 1.22-1.99a.08.08 0 0 0-.04-.11 13.1 13.1 0 0 1-1.87-.89.08.08 0 0 1-.01-.13c.12-.1.25-.2.37-.3a.07.07 0 0 1 .08 0c3.93 1.8 8.18 1.8 12.06 0a.07.07 0 0 1 .08.01c.12.1.25.2.37.29a.08.08 0 0 1-.006.13 12.3 12.3 0 0 1-1.87.89.08.08 0 0 0-.04.11c.36.7.77 1.36 1.22 1.99a.08.08 0 0 0 .08.03 19.8 19.8 0 0 0 6-3.03.08.08 0 0 0 .03-.06c.5-5.17-.83-9.67-3.54-13.65a.06.06 0 0 0-.03-.03zM8.02 15.33c-1.18 0-2.16-1.09-2.16-2.42 0-1.33.96-2.42 2.16-2.42 1.21 0 2.17 1.1 2.15 2.42 0 1.33-.95 2.42-2.15 2.42zm7.97 0c-1.18 0-2.15-1.09-2.15-2.42 0-1.33.95-2.42 2.15-2.42 1.21 0 2.18 1.1 2.16 2.42 0 1.33-.94 2.42-2.16 2.42z"/></svg>'),
    "telegram": ('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">'
                 '<path d="M22 3 2 10.5l6 2.5 2.5 7L22 3z" stroke-linejoin="round"/>'
                 '<path d="M8 13 20 5" stroke-linejoin="round"/></svg>'),
}

LABELS = {
    "website": "Website",
    "github": "GitHub",
    "x": "X",
    "linkedin": "LinkedIn",
    "docs": "Docs",
    "discord": "Discord",
    "telegram": "Telegram",
}

BLOCK_START = '<h2>Company links</h2>'
BLOCK_END = '</p>'  # end of the links paragraph, matched by marker below
MARKER = 'class="rs-links"'

ANCHOR = "<h2>Sources</h2>"


def slug(url: str) -> str:
    """Last meaningful path segment of a URL, for labelling duplicate links."""
    path = urlparse(url).path.strip("/")
    parts = [p for p in path.split("/") if p]
    return parts[-1] if parts else urlparse(url).netloc.replace("www.", "")


def clean_links(project: dict) -> list:
    """Registry links in display order, de-duplicated, duplicates disambiguated."""
    by_type: dict = {}
    for link in project.get("links", []):
        ltype = (link.get("type") or "").strip().lower()
        url = (link.get("url") or "").strip()
        if ltype not in ORDER or not url.startswith("http"):
            continue
        bucket = by_type.setdefault(ltype, [])
        if url not in [u for _, u in bucket]:
            bucket.append((ltype, url))

    out = []
    for ltype in ORDER:
        bucket = by_type.get(ltype, [])
        for index, (_, url) in enumerate(sorted(bucket, key=lambda x: x[1].lower())):
            label = LABELS[ltype]
            if len(bucket) > 1:
                tail = slug(url)
                label = f"{label} · {tail}" if tail else label
            out.append((ltype, url, label))
    return out


def block_html(links: list) -> str:
    chips = "".join(
        f'<a class="rs-link" href="{url}" target="_blank" rel="noopener noreferrer">'
        f'{ICONS[ltype]}{label}</a>'
        for ltype, url, label in links
    )
    return f"{BLOCK_START}\n<p {MARKER}>{chips}</p>\n"


def main() -> None:
    registry = json.load(open(REGISTRY))
    projects = {p["id"]: p for p in registry["projects"]}
    spotlights = json.load(open(SPOTLIGHTS))

    written = skipped = 0
    for spot in spotlights:
        project = projects.get(spot["pid"])
        if not project:
            skipped += 1
            continue
        links = clean_links(project)
        if not links:
            skipped += 1
            continue
        path = "public/canton/" + spot["file"]
        html = open(path).read()
        # drop a previously generated block so re-runs stay idempotent
        html = re.sub(
            r"<h2>Company links</h2>\n<p class=\"rs-links\">.*?</p>\n", "", html, flags=re.S
        )
        if ANCHOR not in html:
            skipped += 1
            continue
        html = html.replace(ANCHOR, block_html(links) + ANCHOR, 1)
        open(path, "w").write(html)
        written += 1

    print(f"updated {written} articles, skipped {skipped}")


if __name__ == "__main__":
    main()
