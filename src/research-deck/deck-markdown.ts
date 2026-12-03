import { EXPORT_DISCLOSURE } from '@/lib/public-api/export-disclosure';
import { RESEARCH_SLIDES } from './slides';
import { REVIEW_POWER_25 } from './players';

/** Plain Markdown copy of the Canton Deep Research deck, one section per slide, ending with the full disclosure. */
export function deckMarkdown(): string {
  const parts = ['# Canton Deep Research Deck', '', 'Canton Signals · Open Source Intelligence · Published by Infiniti Markets LLC · https://canton.w3ai.io/research-deck', ''];
  RESEARCH_SLIDES.forEach((s, i) => {
    parts.push(`## ${i + 1}. ${s.title}`, '', `*${s.kicker}*`, '');
    if (s.summary) parts.push(s.summary, '');
    s.points?.forEach(([t, d]) => parts.push(`- **${t}** — ${d}`));
    if (s.type === 'power25') REVIEW_POWER_25.forEach(p => parts.push(`- ${p.rank}. **${p.name}** — ${p.sector} (https://canton.w3ai.io${p.registry})`));
    if (s.points || s.type === 'power25') parts.push('');
    parts.push(`Source: ${s.source}`, '');
  });
  parts.push('## Research Disclaimer & Important Disclosures', '', EXPORT_DISCLOSURE, '');
  return parts.join('\n');
}

export function downloadDeckMarkdown() {
  const url = URL.createObjectURL(new Blob([deckMarkdown()], { type: 'text/markdown;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url; a.download = 'Canton-Deep-Research-Deck.md';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
