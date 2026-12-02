/* Interactive 16-slide decks built from the whitepapers. Route: #/whitepapers/<slug>/deck[/n] */
(function () {
  const DECKS = {
    'canton-network-ecosystem-deep-dive': {
      short: 'Canton Ecosystem Deck', kicker: 'Canton Signals · Ecosystem Deck', paper: 'The Canton Network Ecosystem',
      slides: [
        { cover: true, t: 'The Canton Network<br>Ecosystem', s: 'Institutional blockchain at scale — for investors and the community', m: ['16 slides', 'Canton Signals Deep Dive', 'Original Nov 2026 edition'] },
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
        { k: 'Disclaimer', t: 'Infiniti Markets LLC — full disclosure', b: ['Published by Infiniti Markets LLC as open research — informational only, not investment, legal or tax advice', 'No offer or solicitation to buy, sell or hold any asset, token or security', 'Infiniti Markets LLC does not manage money, hold client assets, or act as a broker, adviser or exchange', 'AI-assisted research from public sources; verify figures at the original publishers'], inv: 'No custody, reserves or issued tokens are connected to this research.', com: 'No endorsement by or affiliation with Canton, Digital Asset, or anyone named.' },
      ],
    },
    'canton-index-protocol': {
      short: 'CIPX Deck', kicker: 'Canton Index Protocol · Deck', paper: 'Canton Index Protocol (CIPX)',
      slides: [
        { cover: true, t: 'Canton Index Protocol<br>(CIPX)', s: 'Open intelligence for the Canton Network — for investors and the community', m: ['16 slides', 'Based on the CIPX white paper', 'Token not issued'] },
        { k: 'What is CIPX?', t: 'One number that tracks the Canton ecosystem', b: ['A reference basket of Canton-connected public tokens', 'Canton Coin anchored at 50%; the rest split equally', 'Reset every day at 00:00 UTC'], inv: 'A benchmark for Canton-wide exposure.', com: 'An easy way to see how the ecosystem is doing.' },
        { k: '1 · Approach', t: 'A fixed native anchor, not a cap weight', b: ['Canton Coin always holds 50% of the basket', 'Market-cap weighting would let one token dominate', 'A fixed anchor keeps the index about Canton itself'], inv: 'Exposure stays centered on the network’s native asset.', com: 'Canton Coin is the heart of the index.' },
        { k: '1 · Approach', t: 'Equal dollars across the ecosystem, reset daily', b: ['Every other constituent holds the same dollar weight', 'Small and large projects count the same', 'Observation, not simulation: built from real published prices'], inv: 'Broad ecosystem signal, not a few large caps.', com: 'Every eligible project gets an equal voice.' },
        { k: '2 · Universe', t: 'From the Canton registry to the basket', st: [['35', 'candidates assessed at inception'], ['26', 'constituents in the basket'], ['2.0000%', 'each ecosystem asset']], inv: 'Universe comes from documented Canton connections.', com: 'Projects can enter as they qualify.' },
        { k: '2 · Eligibility', t: 'Four tests every candidate must pass', tb: [['1', 'Priceable', 'public USD quote'], ['2', 'Liquidity', '≥ $100,000 / 24h'], ['3', 'Size', '≥ $1,000,000 mkt cap'], ['4', 'Not a stablecoin', 'excluded by class']], th: ['#', 'Test', 'Threshold'], inv: 'Screens keep the basket executable in principle.', com: 'Canton-native assets are exempt from tests 2 and 3.' },
        { k: '2 · Daily cycle', t: 'Value first, then reweight', b: ['Basket is valued before it is reweighted', 'The reset is self-financing: value is re-divided, never added', 'If a held asset has no price, the reset pauses that day'], inv: 'Performance is attributed to the holdings that earned it.', com: 'No fake −100% days from missing prices.' },
        { k: '3 · Mathematics', t: 'How the index moves', b: ['Each day: index × weighted average of constituent returns', 'If Canton Coin rises 10% and others are flat, CIPX rises 5%', 'Weights drift between resets, then snap back at 00:00 UTC'], inv: 'Transparent, reproducible math anyone can check.', com: 'Canton Coin moves explain half of every day’s change.' },
        { k: '3 · Contribution', t: 'Every move can be explained', b: ['Daily change decomposes into each constituent’s contribution', 'Contribution = weight × return', 'The dashboard shows contribution bars for every asset'], inv: 'See exactly what drove performance.', com: 'No black box: every point is accounted for.' },
        { k: '4 · Economic model', t: 'Modelled NAV on a 100,000,000 token float', st: [['100M', 'modelled token float'], ['$1M', 'implied basket capital'], ['$0.01', 'NAV per token at inception']], inv: 'NAV is modelled — not proof of backing.', com: 'No CIPX token has been issued.' },
        { k: '4 · Capacity', t: 'Liquidity is the binding constraint', st: [['$4.17M', 'basket size at ¼ of Canton Coin daily volume'], ['$4.19M', 'basket size at ¼ of FRAX daily volume'], ['1.5×', 'capacity gain from the 50% anchor']], inv: 'Replicable up to single-digit millions.', com: 'As a measurement, CIPX works at any size.' },
        { k: '4 · Size vs weight', t: 'Weight is independent of size', b: ['A tiny project weighs as much as a large one', 'This is a design choice for ecosystem breadth', 'Thin assets set the ceiling for a real portfolio'], inv: 'Know the trade-off before replicating.', com: 'Breadth means smaller builders are visible.' },
        { k: '5 · Architecture', t: 'Open data, feeds and programmatic access', b: ['Durable daily snapshots of observed market prices', 'Public endpoints for researchers and AI assistants', 'Deterministic: same inputs always give the same index'], inv: 'Auditable history for every reset.', com: 'Anyone can pull the data and verify it.' },
        { k: 'Status', t: 'What CIPX is — and is not — today', b: ['A reference basket and measurement instrument', 'Token not issued; reserves and supply unverified', 'Historical comparison lines are not reconstructed CIPX performance'], inv: 'Not investment advice; no custody connected.', com: 'Status is structural, not a disclaimer.' },
        { k: 'Conclusion', t: 'A transparent benchmark for the Canton economy', b: ['50% Canton Coin, 50% equal-weighted ecosystem', 'Daily self-financing reset with published math', 'Built in the open under CC-BY-4.0'], inv: 'Track the ecosystem with one honest number.', com: 'Read the full white paper and explore the index.', end: true },
        { k: 'Disclaimer', t: 'Infiniti Markets LLC — full disclosure', b: ['Published by Infiniti Markets LLC as open research — informational only, not investment, legal or tax advice', 'No offer or solicitation to buy, sell or hold any asset, token or security', 'Infiniti Markets LLC does not manage money, hold client assets, or act as a broker, adviser or exchange', 'AI-assisted research from public sources; verify figures at the original publishers'], inv: 'Modelled NAV and basket values are illustrative — not proof of backing.', com: 'No endorsement by or affiliation with Canton, Digital Asset, or anyone named.' },
      ],
    },
    'canton-issued-carbon-credits': {
      short: 'Carbon Credits Deck', kicker: 'Canton Signals · Carbon Markets Deck', paper: 'Canton Issued Carbon Credits',
      slides: [
        { cover: true, t: 'Canton Issued<br>Carbon Credits', s: 'The carbon credit market and Canton\'s approach to high-value market infrastructure', m: ['16 slides', 'Based on the Carbon Credits white paper', 'Nov 2026'] },
        { k: 'Executive summary', t: 'A huge market held back by its plumbing', b: ['Compliance carbon markets already trade hundreds of billions a year', 'The voluntary market is projected at $50–100B by 2030', 'Registries are fragmented, settlement is slow, double counting persists'], inv: 'Infrastructure, not demand, is the bottleneck.', com: 'Better rails mean more trustworthy climate claims.' },
        { k: '1 · Compliance demand', t: 'Mandatory markets prove the demand is real', st: [['~24%', 'of global emissions under carbon pricing'], ['$100B+', 'public revenue raised in 2024'], ['€55–100', 'EU allowance price range 2023–25']], inv: 'Policy-driven demand is durable, not cyclical.', com: 'Carbon is already a balance-sheet asset.' },
        { k: '1 · Voluntary market', t: 'Small today, structural tomorrow', st: [['$1–2B', 'traded in 2023–24'], ['$50–100B', 'projected annually by 2030'], ['2027', 'CORSIA becomes mandatory']], inv: 'Integrity reforms are restoring buyer confidence.', com: '4,000+ companies have net-zero targets to meet.' },
        { k: '2 · Why carbon fits', t: 'The profile of a high-value market', b: ['High unit values with institutional counterparties', 'Multi-party workflows across jurisdictions', 'Growing use as collateral and in forward financing', 'Auditability is a legal requirement, not a feature'], inv: 'Carbon converges with securities-market requirements.', com: 'This is the same profile as repo and tokenized bonds.' },
        { k: '3 · What is broken', t: 'Fragmented registries and manual reconciliation', b: ['Credits live on siloed registries: Verra, Gold Standard, ACR, Article 6.4', 'Issuance to retirement can touch four or five systems', 'Reconciliation still happens by email and spreadsheet'], inv: 'Fragmentation is a direct cost on every trade.', com: 'One tonne, five databases, no shared truth.' },
        { k: '3 · What is broken', t: 'Double counting and slow, opaque settlement', b: ['The same tonne can be claimed by a country and sold to a corporate', 'OTC trades settle bilaterally, weeks after execution', 'The same credit can trade at a 30–50% spread across venues'], inv: 'Settlement risk and poor price discovery tax the market.', com: 'Article 6 makes precise accounting a legal duty.' },
        { k: '4 · Why Canton', t: 'Sub-transaction privacy is the unlock', b: ['Trade terms — price, volume, counterparty — stay visible only to stakeholders', 'A single consistent record without broadcasting positions', 'Auditors and regulators get the views they are entitled to'], inv: 'Banks and utilities can finally trade on shared rails.', com: 'Privacy is why institutions can participate at all.' },
        { k: '4 · Why Canton', t: 'Atomic settlement across a network of networks', b: ['Credit transfer, cash leg, fees and registry attestation settle all-or-nothing', 'Independent registry, venue, custody and financing apps interoperate', 'The same architecture already settles trillions in repo and securities'], inv: 'Delivery-versus-payment removes settlement risk.', com: 'No single operator owns the market.' },
        { k: '5 · The blueprint', t: 'Registry-anchored, not registry-replacing', b: ['Integrity stays with standards bodies and independent verification', 'Credits are locked on the source registry and represented on Canton', 'Vintage, methodology and verification hashes travel with the token'], inv: 'One-way bridging prevents double issuance by construction.', com: 'Environmental integrity is not negotiated.' },
        { k: '5 · The blueprint', t: 'Programmable retirement and financing', b: ['Retirement is an irreversible on-ledger action written back to the registry', 'Retirement certificates are verifiable records for audited disclosures', 'Credits can be pledged as collateral or forward-sold for project finance'], inv: 'A collateral-eligible carbon asset opens market-making.', com: 'Developers get paid faster and cheaper.' },
        { k: '6 · Lifecycle', t: 'From verified tonne to audited claim', tb: [['Issuance', 'Registry entry', 'Anchored token with metadata'], ['Trading', 'OTC, weeks to settle', 'Atomic DvP in seconds'], ['Retirement', 'Email + PDF', 'Irreversible on-ledger record']], th: ['Stage', 'Today', 'On Canton'], inv: 'Every stage compresses cost and risk.', com: 'The claim history is cryptographically verifiable.' },
        { k: '6 · Guardrails', t: 'Integrity first, no double counting by design', b: ['Only ICVCM-grade credits eligible for tokenization', 'Corresponding-adjustment flags enforced in the issuance contract', 'Open access for project developers in the Global South'], inv: 'Infrastructure must not launder low-quality supply.', com: 'Guardrails are code, not policy memos.' },
        { k: '7 · Roadmap', t: 'Three phases to market scale', b: ['Phase 1: pilot a bounded pool of CORSIA-eligible credits with one registry partner', 'Phase 2: connect venues and custody, add forward and financing contracts', 'Phase 3: Article 6 linkage — Canton as the settlement layer between markets'], inv: 'Start narrow, prove DvP, then scale.', com: 'Each phase is measurable and public.' },
        { k: 'Conclusion', t: 'The next high-value market on institutional rails', b: ['Carbon value touching institutional settlement could reach trillions this decade', 'Canton already runs the rails: privacy, atomicity, interoperability', 'Carbon credits are the natural adjacent asset class'], inv: 'The settlement layer position is the prize.', com: 'Read the full white paper for every source.', end: true },
        { k: 'Disclaimer', t: 'Infiniti Markets LLC — full disclosure', b: ['Published by Infiniti Markets LLC as open research — informational only, not investment, legal or tax advice', 'No offer or solicitation to buy, sell or hold any asset, token or security', 'Infiniti Markets LLC does not manage money, hold client assets, or act as a broker, adviser or exchange', 'AI-assisted research from public sources; verify figures at the original publishers'], inv: 'Market projections are third-party estimates, not forecasts by Infiniti Markets LLC.', com: 'No endorsement by or affiliation with Canton, Digital Asset, or anyone named.' },
      ],
    },
  };

  let cleanup = null;
  function destroy() { if (cleanup) cleanup(); cleanup = null; }

  // Canton Signals orb + wordmark, same artwork as the home page header.
  const BRAND = `<div class="wp-brand dk-brand notranslate" translate="no"><svg class="dk-orb" viewBox="0 0 512 512" aria-hidden="true"><circle cx="256" cy="256" r="240" fill="#e6ff6a" fill-opacity=".14"/><g style="mix-blend-mode:screen">${[0,22.5,45,67.5,90,112.5,135,157.5].map(a => `<ellipse cx="256" cy="256" rx="72" ry="224" fill="#e6ff6a" fill-opacity=".3" transform="rotate(${a} 256 256)"/>`).join('')}</g></svg><span class="dk-wordmark"><b>Canton</b>Signals</span></div>`;
  // Disclaimer always sits on slide 2, right after the cover.
  function ordered(slides) {
    const d = slides.findIndex(x => x.k === 'Disclaimer');
    if (d < 0) return slides;
    const rest = slides.filter((_, j) => j !== d);
    return [rest[0], slides[d], ...rest.slice(1)];
  }
  function slideHTML(D, s, i, n, esc, slug) {
    const body = s.cover
      ? `<h1>${s.t}</h1><p class="dk-sub">${esc(s.s)}</p><div class="wp-cover-rule"></div><div class="wp-meta">${s.m.map(x => `<span>${esc(x)}</span>`).join('')}</div>`
      : `<div class="wp-kicker">${esc(s.k)}</div><h2>${esc(s.t)}</h2>
        ${s.b ? `<ul class="dk-list">${s.b.map(x => `<li class="dk-z">${esc(x)}</li>`).join('')}</ul>` : ''}
        ${s.st ? `<div class="dk-stats">${s.st.map(x => `<div class="dk-stat dk-z"><b>${esc(x[0])}</b><span>${esc(x[1])}</span></div>`).join('')}</div>` : ''}
        ${s.tb ? `<table class="dk-table dk-z"><thead><tr>${s.th.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${s.tb.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>` : ''}
        <div class="dk-aud"><div class="dk-z"><em>For investors</em>${esc(s.inv)}</div><div class="dk-z"><em>For the community</em>${esc(s.com)}</div></div>
        `;
    return `<section class="dk-slide wp-cover${s.cover ? ' dk-cover' : ''}">
      ${BRAND}
      ${body}
      <div class="dk-foot"><span>${esc(D.paper)}</span><span>${i + 1} / ${n}</span></div></section>`;
  }

  function render({ view, esc, slug, n, isolated = false }) {
    if (!isolated) destroy();
    const D0 = DECKS[slug] || DECKS['canton-network-ecosystem-deep-dive'], D = { ...D0, slides: ordered(D0.slides) };
    const key = DECKS[slug] ? slug : 'canton-network-ecosystem-deep-dive';
    const total = D.slides.length;
    let i = Math.min(Math.max((parseInt(n, 10) || 1) - 1, 0), total - 1);
    view.innerHTML = `<div class="dk-page">
      <div class="dk-top"><a class="src" href="#/whitepapers/${key}">← ${esc(D.paper)}</a><div class="eyebrow">${esc(D.kicker)}</div></div>
      <div class="dk-stage" id="dkStage"><div class="dk-frame" id="dkFrame"></div></div>
      <div class="dk-bar"><button class="action-btn" id="dkPrev2">← Prev</button>
        <div class="dk-dots">${D.slides.map((_, j) => `<button data-j="${j}" aria-label="Slide ${j + 1}">${j + 1}</button>`).join('')}</div>
        <button class="action-btn" id="dkNext2">Next →</button><button class="action-btn" id="dkZoom"${isolated ? ' hidden' : ''}>Zoom ⤢</button><button class="action-btn" id="dkPdf"${isolated ? ' hidden' : ''}>Download PDF ↓</button></div>
      <p class="dk-hint">Use ← → keys, swipe, or the numbers. Zoom opens full screen; Esc to close.</p>
    </div><div class="dk-zoom" id="dkZoomLayer" hidden><div class="dk-zframe" id="dkZFrame"></div><button class="dk-close" id="dkClose" aria-label="Close zoom">✕</button>
      <button class="dk-arrow l" id="dkZPrev" aria-label="Previous slide">‹</button><button class="dk-arrow r" id="dkZNext" aria-label="Next slide">›</button></div>`;
    const $ = id => view.querySelector('#' + id), layer = $('dkZoomLayer');
    const draw = () => {
      const html = slideHTML(D, D.slides[i], i, total, esc, key);
      $('dkFrame').innerHTML = html; $('dkZFrame').innerHTML = html;
      view.querySelectorAll('.dk-dots button').forEach((b, j) => b.classList.toggle('on', j === i));
      const h = `#/whitepapers/${key}/deck/${i + 1}`;
      if (!isolated) {
        if (CIH.hash !== h) CIH.quiet(h);
        try { if (parent !== window) parent.postMessage({ type: 'ci:route', path: h.replace(/^#\/?/, '') }, location.origin); } catch (e) {}
      }
    };
    const go = d => { i = Math.min(Math.max(i + d, 0), total - 1); draw(); };
    const open = () => { layer.hidden = false; document.body.style.overflow = 'hidden'; };
    const close = () => { layer.hidden = true; document.body.style.overflow = ''; };
    $('dkPrev2').onclick = $('dkZPrev').onclick = e => { e.stopPropagation(); go(-1); };
    $('dkNext2').onclick = $('dkZNext').onclick = e => { e.stopPropagation(); go(1); };
    view.querySelectorAll('.dk-dots button').forEach(b => b.onclick = () => { i = +b.dataset.j; draw(); });
    $('dkZoom').onclick = open;
    $('dkPdf').onclick = () => window.CantonPDF?.deck({ title: D.paper, slides: D.slides.map((s, j) => slideHTML(D, s, j, total, esc, key)) });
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
    const dispose = () => { document.removeEventListener('keydown', key$); view.removeEventListener('touchstart', ts); view.removeEventListener('touchend', te); if (!isolated) document.body.style.overflow = ''; };
    if (!isolated) cleanup = dispose;
    draw();
    return dispose;
  }

  async function download(slug, esc, disclosure = []) {
    const D0 = DECKS[slug];
    if (!D0 || !window.CantonPDF) throw new Error('The deck is still loading. Please try again.');
    const appendix = [];
    for (let i = 0; i < disclosure.length; i += 2) {
      appendix.push({ k: 'Research Disclaimer & Important Disclosures', t: 'Infiniti Markets LLC — full disclosure', b: disclosure.slice(i, i + 2), inv: 'Information only. Not investment advice.', com: 'Canton Signals · canton.w3ai.io' });
    }
    const slides = [...ordered(D0.slides), ...appendix];
    slides[0] = { ...slides[0], m: [`${slides.length} slides including disclosures`, 'Canton Signals Deep Dive', 'Original Nov 2026 edition'] };
    return window.CantonPDF.deck({ title: D0.paper + ' Dark', slides: slides.map((s, i) => slideHTML(D0, s, i, slides.length, esc, slug)) });
  }
  window.CantonDeck = { render, destroy, download, has: s => !!DECKS[s] };
})();
document.addEventListener('click', e => { const d = e.target.closest && e.target.closest('[data-deck]'); if (d) { e.preventDefault(); e.stopPropagation(); CIH.hash = '#/whitepapers/' + d.dataset.deck + '/deck'; } }, true);
