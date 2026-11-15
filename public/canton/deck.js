/* Interactive 15-slide decks built from the whitepapers. Route: #/whitepapers/<slug>/deck[/n] */
(function () {
  const DECKS = {
    'canton-network-ecosystem-deep-dive': {
      short: 'Canton Ecosystem Deck', kicker: 'Infiniti Signals · Ecosystem Deck', paper: 'The Canton Network Ecosystem',
      slides: [
        { cover: true, t: 'The Canton Network<br>Ecosystem', s: 'Institutional blockchain at scale — for investors and the community', m: ['15 slides', 'Based on the Deep Dive white paper', 'Nov 2026'] },
        { k: 'Executive summary', t: 'A different model of blockchain that institutions actually use', b: ['Live since July 2024 as a privacy-native “network of networks”', 'More than $6T in real-world-asset value processed in 2025', 'Governance roster includes Goldman Sachs, DTCC, Visa, BNY and LSEG'], inv: 'Usage and fee revenue are compounding.', com: 'The full picture includes real criticism, not just highlights.' },
        { k: 'Scale', t: 'Usage numbers that rival the largest chains', st: [['$6T', 'RWA value processed in 2025'], ['$350B', 'daily settlement volume'], ['678K', 'average daily transactions']], inv: 'Activity is sustained, not a one-off spike.', com: '~28,500 daily active users on average since Nov 2025.' },
        { k: '1 · Fee revenue', t: 'The fee story outshines the token-price story', tb: [['30-day fees', '$65.52M', '$29.9M', '$6.6M'], ['24h revenue', '$2.13M', '$763,592', '$585,910']], th: ['Metric', 'Canton', 'Tron', 'Ethereum'], inv: 'Nearly 3× Tron and ~4× Ethereum on 30-day fees (DefiLlama).', com: 'Real fees come from real usage on the network.' },
        { k: '1 · Canton Coin', t: 'The tension: usage up, token price down', st: [['~$0.089', 'CC price, Nov 2026'], ['~40%', 'decline since April 2026'], ['$3.58B', 'market cap']], inv: 'Price and usage have decoupled — watch for convergence.', com: 'DeFi TVL ($13.4M) is the wrong lens for this network.' },
        { k: '1 · Tokenomics', t: 'Issuance tied to activity, governance tightening rewards', b: ['CC minted in rounds every 10 minutes, proportional to activity', 'CIP-0078 removed transfer and lock fees', 'CIP-0096 phased out the validator liveness bonus by Apr 30, 2026'], inv: 'Value capture is moving toward fee-burning activity.', com: 'Gap: exact minting-curve parameters are not published.' },
        { k: '2 · Institutional backing', t: 'A blue-chip cap table with real money behind it', st: [['$355M', 'raise led by a16z crypto (Jun 2026)'], ['~$2B', 'Digital Asset valuation'], ['$545M', 'Canton Strategic Holdings placement']], inv: 'Backers are also the network’s operators.', com: 'DTCC, Citadel Securities, Goldman Sachs and others participate.' },
        { k: '3 · Architecture', t: 'Sub-transaction privacy is the real moat', b: ['Each transaction is split into views by stakeholder', 'Each view is encrypted only to its intended recipients', 'Unlike “replicate everything to everyone” public chains'], inv: 'Privacy is what lets regulated institutions participate.', com: 'You only see the parts of a transaction you are party to.' },
        { k: '4 · Developers', t: 'Builder momentum: real but still maturing', b: ['HackCanton Season 1: 300+ teams from 15+ countries', 'Tracks across DeFi, RWA, governance and AI', 'Ecosystem is smaller and more gated than permissionless chains'], inv: 'Early traction with room to grow.', com: 'Hackathons are an open door for new builders.' },
        { k: '5 · RWA market', t: 'Winning the most valuable segment of tokenization', b: ['On-chain RWA holdings ~$26–36B (late 2025, ex-stablecoins)', 'Canton positioned at the institutional, regulated end', 'Market infrastructure — DTCC, Broadridge, Euroclear — chooses Canton'], inv: 'The highest-value mandate in finance is settlement.', com: 'Tokenized treasuries and repo run on Canton today.' },
        { k: '6 · Registry', t: 'Inside the ecosystem: what the registry shows', b: ['No single official machine-readable registry exists', 'Directories: cantonecosystem.com and sync.global Featured Apps', 'This dashboard tracks hundreds of projects with sourced evidence'], inv: 'Diligence requires combining several sources.', com: 'Explore every project in the Registry.' },
        { k: '7 · Payments', t: 'Stablecoins and deposit tokens: the fastest-growing vertical', b: ['SG-FORGE deploying EURCV and USDCV on Canton (May 2026)', 'Used for collateral, repo and cash management', 'A blue-chip roster of bank and stablecoin entrants'], inv: 'Payments add a second growth engine beside RWA.', com: 'Stable value on-chain makes settlement practical.' },
        { k: '8 · Regulation', t: 'Regulatory posture and geographic expansion', b: ['SEC no-action letter (Nov 2026): Canton Coin a “digital commodity”', 'Conditioned on programmatic, non-discretionary minting', 'DTCC’s SEC-cleared Treasury tokenization mandate'], inv: 'Regulatory clarity lowers institutional adoption risk.', com: 'Clear rules help more participants join.' },
        { k: 'Risks', t: 'What the community should watch', b: ['Token price weakness despite strong usage', 'Disputes over what headline TVL and volume figures mean', 'Permissioned validator model draws governance criticism'], inv: 'Credibility, not hype, decides the outcome.', com: 'Ask hard questions — that is how networks improve.' },
        { k: 'Conclusion', t: 'Canton has executed the hardest part of the problem', b: ['Institutions settle trillions on shared, private infrastructure', 'Fee revenue is beating Ethereum’s', 'Next: close transparency gaps and broaden participation'], inv: 'A confident thesis, with risks named.', com: 'Read the full white paper for every source.', end: true },
      ],
    },
    'canton-index-protocol': {
      short: 'CIP Deck', kicker: 'Canton Index Protocol · Deck', paper: 'Canton Index Protocol (CIP)',
      slides: [
        { cover: true, t: 'Canton Index Protocol<br>(CIP)', s: 'Open intelligence for the Canton Network — for investors and the community', m: ['15 slides', 'Based on the CIP white paper', 'Token not issued'] },
        { k: 'What is CIP?', t: 'One number that tracks the Canton ecosystem', b: ['A reference basket of Canton-connected public tokens', 'Canton Coin anchored at 50%; the rest split equally', 'Reset every day at 00:00 UTC'], inv: 'A benchmark for Canton-wide exposure.', com: 'An easy way to see how the ecosystem is doing.' },
        { k: '1 · Approach', t: 'A fixed native anchor, not a cap weight', b: ['Canton Coin always holds 50% of the basket', 'Market-cap weighting would let one token dominate', 'A fixed anchor keeps the index about Canton itself'], inv: 'Exposure stays centered on the network’s native asset.', com: 'Canton Coin is the heart of the index.' },
        { k: '1 · Approach', t: 'Equal dollars across the ecosystem, reset daily', b: ['Every other constituent holds the same dollar weight', 'Small and large projects count the same', 'Observation, not simulation: built from real published prices'], inv: 'Broad ecosystem signal, not a few large caps.', com: 'Every eligible project gets an equal voice.' },
        { k: '2 · Universe', t: 'From the Canton registry to the basket', st: [['22', 'candidates assessed at inception'], ['13', 'constituents in the basket'], ['4.1667%', 'each ecosystem asset']], inv: 'Universe comes from documented Canton connections.', com: 'Projects can enter as they qualify.' },
        { k: '2 · Eligibility', t: 'Four tests every candidate must pass', tb: [['1', 'Priceable', 'public USD quote'], ['2', 'Liquidity', '≥ $100,000 / 24h'], ['3', 'Size', '≥ $1,000,000 mkt cap'], ['4', 'Not a stablecoin', 'excluded by class']], th: ['#', 'Test', 'Threshold'], inv: 'Screens keep the basket executable in principle.', com: 'Canton-native assets are exempt from tests 2 and 3.' },
        { k: '2 · Daily cycle', t: 'Value first, then reweight', b: ['Basket is valued before it is reweighted', 'The reset is self-financing: value is re-divided, never added', 'If a held asset has no price, the reset pauses that day'], inv: 'Performance is attributed to the holdings that earned it.', com: 'No fake −100% days from missing prices.' },
        { k: '3 · Mathematics', t: 'How the index moves', b: ['Each day: index × weighted average of constituent returns', 'If Canton Coin rises 10% and others are flat, CIP rises 5%', 'Weights drift between resets, then snap back at 00:00 UTC'], inv: 'Transparent, reproducible math anyone can check.', com: 'Canton Coin moves explain half of every day’s change.' },
        { k: '3 · Contribution', t: 'Every move can be explained', b: ['Daily change decomposes into each constituent’s contribution', 'Contribution = weight × return', 'The dashboard shows contribution bars for every asset'], inv: 'See exactly what drove performance.', com: 'No black box: every point is accounted for.' },
        { k: '4 · Economic model', t: 'Modelled NAV on a 100,000,000 token float', st: [['100M', 'modelled token float'], ['$1M', 'implied basket capital'], ['$0.01', 'NAV per token at inception']], inv: 'NAV is modelled — not proof of backing.', com: 'No CIP token has been issued.' },
        { k: '4 · Capacity', t: 'Liquidity is the binding constraint', st: [['$1.62M', 'basket size at ¼ of FRAX daily volume'], ['$6.48M', 'one full day of FRAX volume'], ['1.5×', 'capacity gain from the 50% anchor']], inv: 'Replicable up to single-digit millions.', com: 'As a measurement, CIP works at any size.' },
        { k: '4 · Size vs weight', t: 'Weight is independent of size', b: ['A tiny project weighs as much as a large one', 'This is a design choice for ecosystem breadth', 'Thin assets set the ceiling for a real portfolio'], inv: 'Know the trade-off before replicating.', com: 'Breadth means smaller builders are visible.' },
        { k: '5 · Architecture', t: 'Open data, feeds and programmatic access', b: ['Durable daily snapshots of observed market prices', 'Public endpoints for researchers and AI assistants', 'Deterministic: same inputs always give the same index'], inv: 'Auditable history for every reset.', com: 'Anyone can pull the data and verify it.' },
        { k: 'Status', t: 'What CIP is — and is not — today', b: ['A reference basket and measurement instrument', 'Token not issued; reserves and supply unverified', 'Historical comparison lines are not reconstructed CIP performance'], inv: 'Not investment advice; no custody connected.', com: 'Status is structural, not a disclaimer.' },
        { k: 'Conclusion', t: 'A transparent benchmark for the Canton economy', b: ['50% Canton Coin, 50% equal-weighted ecosystem', 'Daily self-financing reset with published math', 'Built in the open under CC-BY-4.0'], inv: 'Track the ecosystem with one honest number.', com: 'Read the full white paper and explore the index.', end: true },
      ],
    },
  };

  let cleanup = null;
  function destroy() { if (cleanup) cleanup(); cleanup = null; }

  function slideHTML(D, s, i, n, esc, slug) {
    const body = s.cover
      ? `<h1>${s.t}</h1><p class="dk-sub">${esc(s.s)}</p><div class="wp-cover-rule"></div><div class="wp-meta">${s.m.map(x => `<span>${esc(x)}</span>`).join('')}</div>`
      : `<div class="wp-kicker">${esc(s.k)}</div><h2>${esc(s.t)}</h2>
        ${s.b ? `<ul class="dk-list">${s.b.map(x => `<li class="dk-z">${esc(x)}</li>`).join('')}</ul>` : ''}
        ${s.st ? `<div class="dk-stats">${s.st.map(x => `<div class="dk-stat dk-z"><b>${esc(x[0])}</b><span>${esc(x[1])}</span></div>`).join('')}</div>` : ''}
        ${s.tb ? `<table class="dk-table dk-z"><thead><tr>${s.th.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${s.tb.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>` : ''}
        <div class="dk-aud"><div class="dk-z"><em>For investors</em>${esc(s.inv)}</div><div class="dk-z"><em>For the community</em>${esc(s.com)}</div></div>
        ${s.end ? `<a class="action-btn primary dk-read" href="#/whitepapers/${slug}">Read the full white paper →</a>` : ''}`;
    return `<section class="dk-slide wp-cover${s.cover ? ' dk-cover' : ''}">
      <div class="wp-brand notranslate" translate="no"><span class="wp-brand-mark">∞</span><span>Infiniti <b>Signals</b></span></div>
      ${body}
      <div class="dk-foot"><span>${esc(D.paper)}</span><span>${i + 1} / ${n}</span></div></section>`;
  }

  function render({ view, esc, slug, n }) {
    destroy();
    const D = DECKS[slug] || DECKS['canton-network-ecosystem-deep-dive'];
    const key = DECKS[slug] ? slug : 'canton-network-ecosystem-deep-dive';
    const total = D.slides.length;
    let i = Math.min(Math.max((parseInt(n, 10) || 1) - 1, 0), total - 1);
    view.innerHTML = `<div class="dk-page dk2">
      <header class="dk-head"><div class="dk-head-l"><a class="src" href="#/whitepapers/${key}">← ${esc(D.paper)}</a><div class="eyebrow">${esc(D.kicker)}</div><h1 class="dk-title">${esc(D.short)}</h1></div>
        <div class="dk-head-r"><span class="dk-count" id="dkCount" aria-live="polite"></span><a class="action-btn" href="#/whitepapers/${key}">Read paper</a><button class="action-btn primary" id="dkZoom">Zoom ⤢</button></div></header>
      <div class="dk-prog" aria-hidden="true"><i id="dkProg"></i></div>
      <div class="dk-layout"><div class="dk-main">
      <div class="dk-stage" id="dkStage" title="Click to zoom"><div class="dk-frame" id="dkFrame"></div>
        <button class="dk-arrow l" id="dkPrev" aria-label="Previous slide">‹</button><button class="dk-arrow r" id="dkNext" aria-label="Next slide">›</button></div>
      <div class="dk-bar"><button class="action-btn" id="dkPrev2">← Prev</button><p class="dk-hint">← → keys, swipe, or pick a slide. Click the slide to zoom; Esc closes.</p><button class="action-btn" id="dkNext2">Next →</button></div>
      </div><nav class="dk-dots dk-rail" aria-label="Slides">${D.slides.map((s, j) => `<button data-j="${j}" aria-label="Slide ${j + 1}"><b>${String(j + 1).padStart(2, '0')}</b><span>${esc((s.k || 'Cover').replace(/<br>/g, ' '))}</span><em>${esc(s.t.replace(/<br>/g, ' '))}</em></button>`).join('')}</nav></div>
    </div><div class="dk-zoom" id="dkZoomLayer" hidden><div class="dk-zframe" id="dkZFrame"></div><button class="dk-close" id="dkClose" aria-label="Close zoom">✕</button>
      <button class="dk-arrow l" id="dkZPrev" aria-label="Previous slide">‹</button><button class="dk-arrow r" id="dkZNext" aria-label="Next slide">›</button></div>`;
    const $ = id => view.querySelector('#' + id), layer = $('dkZoomLayer');
    const draw = () => {
      const html = slideHTML(D, D.slides[i], i, total, esc, key);
      $('dkFrame').innerHTML = html; $('dkZFrame').innerHTML = html;
      view.querySelectorAll('.dk-dots button').forEach((b, j) => { b.classList.toggle('on', j === i); if (j === i) { b.setAttribute('aria-current', 'step'); const r = b.parentElement; if (r.scrollWidth > r.clientWidth) r.scrollLeft = b.offsetLeft - r.clientWidth / 2 + b.offsetWidth / 2; else r.scrollTop = b.offsetTop - r.clientHeight / 2; } else b.removeAttribute('aria-current'); });
      $('dkCount').textContent = `Slide ${i + 1} of ${total}`; $('dkProg').style.width = ((i + 1) / total * 100) + '%';
      const h = `#/whitepapers/${key}/deck/${i + 1}`;
      if (CIH.hash !== h) CIH.quiet(h);
      try { if (parent !== window) parent.postMessage({ type: 'ci:route', path: h.replace(/^#\/?/, '') }, location.origin); } catch (e) {}
    };
    const go = d => { i = Math.min(Math.max(i + d, 0), total - 1); draw(); };
    const open = () => { layer.hidden = false; document.body.style.overflow = 'hidden'; };
    const close = () => { layer.hidden = true; document.body.style.overflow = ''; };
    $('dkPrev').onclick = $('dkPrev2').onclick = $('dkZPrev').onclick = e => { e.stopPropagation(); go(-1); };
    $('dkNext').onclick = $('dkNext2').onclick = $('dkZNext').onclick = e => { e.stopPropagation(); go(1); };
    view.querySelectorAll('.dk-dots button').forEach(b => b.onclick = () => { i = +b.dataset.j; draw(); });
    $('dkStage').onclick = e => { if (!e.target.closest('a')) open(); };
    $('dkZoom').onclick = open;
    $('dkClose').onclick = close;
    $('dkZFrame').onclick = e => {
      if (e.target.closest('a')) return;
      const z = e.target.closest('.dk-z'), was = z?.classList.contains('focus');
      view.querySelectorAll('#dkZFrame .dk-z').forEach(x => x.classList.remove('focus'));
      $('dkZFrame').classList.toggle('focusing', !!z && !was);
      if (z && !was) z.classList.add('focus');
    };
    const key$ = e => {
      if (e.target.closest('input,textarea')) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') { e.preventDefault(); go(1); }
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); go(-1); }
      else if (e.key === 'Escape') close();
      else if (e.key === 'Home') { i = 0; draw(); } else if (e.key === 'End') { i = total - 1; draw(); }
    };
    let sx = null;
    const ts = e => { sx = e.touches[0].clientX; }, te = e => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1); };
    document.addEventListener('keydown', key$); view.addEventListener('touchstart', ts, { passive: true }); view.addEventListener('touchend', te);
    cleanup = () => { document.removeEventListener('keydown', key$); view.removeEventListener('touchstart', ts); view.removeEventListener('touchend', te); document.body.style.overflow = ''; };
    draw();
  }

  window.CantonDeck = { render, destroy, has: s => !!DECKS[s] };
})();
document.addEventListener('click', e => { const d = e.target.closest && e.target.closest('[data-deck]'); if (d) { e.preventDefault(); e.stopPropagation(); CIH.hash = '#/whitepapers/' + d.dataset.deck + '/deck'; } }, true);
