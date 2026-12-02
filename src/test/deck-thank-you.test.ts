import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const DECK_SOURCE = readFileSync(resolve(process.cwd(), 'public/canton/deck.js'), 'utf8');
const SLUGS = ['canton-network-ecosystem-deep-dive', 'canton-index-protocol', 'canton-issued-carbon-credits'];

const esc = (value: unknown) =>
  String(value).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c);

type DeckWindow = {
  addEventListener: () => void;
  CantonPDF?: { deck: (options: { title: string; slides: string[] }) => void };
  CantonDeck: {
    download: (slug: string, escape: (value: unknown) => string, disclosure: string[]) => Promise<void>;
  };
};

function loadDeckWindow(): DeckWindow {
  const win = { addEventListener: () => {}, CantonPDF: undefined } as unknown as DeckWindow;
  new Function('window', 'document', DECK_SOURCE)(win, { addEventListener: () => {} });
  return win;
}

async function exportDeck(slug: string): Promise<string[]> {
  const win = loadDeckWindow();
  const captured: { slides: string[] } = { slides: [] };
  win.CantonPDF = { deck: options => { captured.slides = options.slides; } };
  await win.CantonDeck.download(slug, esc, []);
  return captured.slides;
}

describe('deck closing slide', () => {
  it('ends every deck with a thank-you slide carrying the contact, logo and a short disclaimer', async () => {
    for (const slug of SLUGS) {
      const slides = await exportDeck(slug);
      const last = slides[slides.length - 1] ?? '';
      expect(last).toContain('dk-thanks-slide');
      expect(last).toContain('Thank you');
      expect(last).toContain('mailto:zephr@w3ai.io');
      expect(last).toContain('zephr@w3ai.io');
      expect(last).toContain('canton.w3ai.io');
      expect(last).toContain('not investment, legal or tax advice');
      expect(last).toContain('dk-orb');
      expect(last).not.toContain('For investors');
    }
  });

  it('keeps every other slide before the thank-you slide', async () => {
    for (const slug of SLUGS) {
      const slides = await exportDeck(slug);
      const thanks = slides.filter(s => s.includes('dk-thanks-slide'));
      expect(thanks).toHaveLength(1);
      expect(slides[slides.length - 2] ?? '').not.toContain('dk-thanks-slide');
      expect(slides[0] ?? '').toContain('dk-cover');
    }
  });

  it('keeps the cover slide count in step with the real deck length', async () => {
    for (const slug of SLUGS) {
      const slides = await exportDeck(slug);
      const count = String(slides.length);
      const declared = DECK_SOURCE.includes(`"${count} slides"`) || DECK_SOURCE.includes(`'${count} slides'`);
      expect(declared, `${slug} cover should declare ${count} slides`).toBe(true);
    }
  });
});
