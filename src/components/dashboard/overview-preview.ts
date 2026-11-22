/** Preview-only presentation: move the live renderer's nodes, never copy or recalculate data. */
export function decorateOverview(view: HTMLElement, artworkUrl: string) {
  if (view.dataset['overviewDecorated'] === 'yes' && view.querySelector('.ov-hero')) return;
  const title = view.querySelector(':scope > h1');
  const intro = view.querySelector(':scope > .lede');
  const kpis = view.querySelector('.kpis-overview');
  const primary = kpis?.firstElementChild;
  const grids = Array.from(view.querySelectorAll(':scope > .grid'));
  const utility = grids[0]?.children[0];
  const role = grids[0]?.children[1];
  const github = grids[1]?.children[0];
  const momentum = grids[1]?.children[1];
  const live = view.querySelector(':scope > .card:last-child');
  if (!title || !intro || !kpis || !primary || !utility || !role || !github || !momentum || !live) return;
  view.dataset['overviewDecorated'] = 'yes';
  const hero = document.createElement('section');
  hero.className = 'ov-hero';
  const image = document.createElement('img');
  image.src = artworkUrl; image.alt = ''; image.setAttribute('aria-hidden', 'true');
  image.width = 1200; image.height = 800; image.className = 'ov-art';
  const copy = document.createElement('div'); copy.className = 'ov-hero-copy';
  copy.append(title, intro, primary); hero.append(image, copy); view.prepend(hero);
  kpis.parentElement?.classList.add('ov-stat-rail');
  utility.classList.add('ov-utility'); role.classList.add('ov-role');
  const adoption = document.createElement('section'); adoption.className = 'ov-adoption card';
  const headings = role.querySelectorAll('h2');
  const adoptionTitle = headings[1];
  if (adoptionTitle) {
    let node: ChildNode | null = adoptionTitle;
    while (node) { const next: ChildNode | null = node.nextSibling; adoption.append(node); node = next; }
    grids[0]?.after(adoption);
    const bars = adoption.querySelector('.bars');
    if (bars) {
      const children = Array.from(bars.children);
      for (let i = 0; i < children.length; i += 3) {
        const step = document.createElement('div'); step.className = 'ov-stage';
        for (const el of children.slice(i, i + 3)) step.append(el);
        bars.append(step);
      }
    }
  }
  github.classList.add('ov-github'); momentum.classList.add('ov-momentum'); live.classList.add('ov-live');
  grids[1]?.before(github);
  grids[1]?.append(live);
  view.querySelectorAll('.ov-utility,.ov-role,.ov-adoption,.ov-github,.ov-momentum,.ov-live').forEach((el, i) => {
    el.setAttribute('data-section', String(i + 1).padStart(2, '0'));
  });
  const table = live.querySelector('table');
  if (table) { const scroll = document.createElement('div'); scroll.className = 'scroll'; table.before(scroll); scroll.append(table); }
}

export function observeOverview(view: HTMLElement, artworkUrl: string) {
  const observer = new MutationObserver(() => decorateOverview(view, artworkUrl));
  observer.observe(view, { childList: true });
  decorateOverview(view, artworkUrl);
  return () => observer.disconnect();
}