"""Shared, standalone disclosure for Canton Research deep dives and decks."""
def disclosure_points(subject):
  return [
    f"Independent research. This report on {subject} was produced independently by Canton Research (Canton Open Intelligence, operated by Infiniti Markets LLC). It was not commissioned, paid for, reviewed or approved by {subject} or any company named in it, and no named company has endorsed it.",
    "Created with the assistance of AI. Artificial intelligence tools were used to gather, summarise and draft parts of this report and its charts. A human editor reviewed it, but AI-assisted content can contain errors or omissions. Check every fact against the original sources before relying on it.",
    "Not an investment offering. Nothing here is an offer to sell, or a solicitation of an offer to buy, any security, token, digital asset, fund interest or other financial product, in any jurisdiction. No part of it forms the basis of any contract or commitment.",
    "Not advice. This report is for general information and education only. It is not financial, investment, legal, tax or accounting advice and does not consider anyone's objectives, finances or needs. Consult a licensed professional before making any decision.",
    "Risk. Digital assets are highly volatile and can lose all of their value. Past performance, including any price or return figure shown, does not predict future results. Charts use public market data that may be delayed, revised or incomplete.",
    "Data and forward-looking statements. Figures come from public announcements, third-party directories and market-data providers as of the date shown and have not been independently audited. Statements about plans or outlooks are opinions that may prove wrong; we do not undertake to update them.",
    "Conflicts. Canton Research, Infiniti Markets LLC and their contributors may hold, buy or sell digital assets mentioned here, including Canton Coin, at any time. Company names and trademarks belong to their owners and are used for identification only.",
  ]
def disclosure_html(subject, date):
  items="".join(f"<li><strong>{p.split('. ',1)[0]}.</strong> {p.split('. ',1)[1]}</li>" for p in disclosure_points(subject))
  return (f'<aside class="rs-disclaimer"><strong>Important disclosures — independent, AI-assisted research; not an investment offering</strong>'
          f'<ul style="margin:.6em 0 0;padding-left:1.2em">{items}</ul>'
          f'<p>© {date[-4:]} Infiniti Markets LLC. Full terms: <a href="https://canton.w3ai.io/disclaimer">canton.w3ai.io/disclaimer</a>. Prepared {date}.</p></aside>')
