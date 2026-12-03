import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Grid2X2, Maximize, Presentation, X, ShieldCheck, Network, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { BrandOrb } from '@/components/BrandMark';
import { EXPORT_DISCLOSURE } from '@/lib/public-api/export-disclosure';
import { RESEARCH_SLIDES, boundedSlide, COVER_FOOTER, COVER_DATE, COVER_TOPICS, type ResearchSlide } from './slides';
import { REVIEW_POWER_25 } from './players';
import { TechnicalFigure } from './TechnicalFigures';
import './research-deck.css';
import './technical-figures.css';
import { deckMarkdown } from './deck-markdown';
import { downloadMarkdown } from '@/lib/dom-markdown';

function Brand() { return <div className="rd-brand"><img src="/canton/orb.svg" alt="" />CantonSignals</div>; }

const TOTAL = RESEARCH_SLIDES.length;

export function ResearchSlideView({ slide, index }: { slide: ResearchSlide; index: number }) {
  const hero = slide.type === 'cover' || slide.type === 'contact';
  return <article className={`rd-slide rd-${slide.type}`} aria-label={`Slide ${index + 1}: ${slide.title}`}>
    <header className="rd-slide-header">{index !== 0 && <><Brand /><span>DEEP RESEARCH · DECEMBER 2026</span></>}</header>
    <div className="rd-slide-body">
      {slide.type !== 'cover' && <p className="rd-kicker">{slide.kicker}</p>}
      {slide.type === 'cover' ? <div className="rd-cover-heading"><div><p className="rd-kicker rd-cover-kicker">{slide.kicker}</p><h1 className="rd-title-hero">{slide.title}</h1>{slide.summary && <p className="rd-summary">{slide.summary}</p>}<span className="rd-cover-rule" /><p className="rd-cover-date">{COVER_DATE}</p></div><BrandOrb size={460} className="rd-cover-orb" /></div> : <><h1 className={hero ? 'rd-title-hero' : 'rd-title'}>{slide.title}</h1>{slide.summary && <p className="rd-summary">{slide.summary}</p>}</>}
      {slide.type === 'cover' && <div className="rd-cover-bottom">{COVER_TOPICS.map(topic => <span key={topic}>{topic}</span>)}</div>}
      {slide.type === 'power25' && <div className="rd-company-grid">{REVIEW_POWER_25.map(player => <a className="rd-company" key={player.id} href={`https://canton.w3ai.io${player.registry}`} target="_blank" rel="noreferrer"><span className="rd-company-rank">{String(player.rank).padStart(2, '0')}</span><img src={player.logo} alt={`${player.name} logo`} /><div><h2>{player.name}</h2><p>{player.sector}</p></div></a>)}</div>}
      {slide.figure && <TechnicalFigure figure={slide.figure} />}
      {slide.type === 'rewards' && <div className="rd-rw"><div className="rd-rw-eq" aria-label="Operator net economics"><section className="rd-rw-in"><span>Income</span><h2>Eligible rewards</h2><p>Minted for approved activity</p></section><b>+</b><section className="rd-rw-in"><span>Income</span><h2>Service income</h2><p>Fees from apps and clients</p></section><b>−</b><section className="rd-rw-out"><span>Costs</span><h2>Operating costs</h2><p>Infrastructure, traffic, operations, sharing</p></section><b>=</b><section className="rd-rw-net"><span>Result</span><h2>Net economics</h2><p>Realized, not guaranteed</p></section></div><div className="rd-rw-facts">{slide.points?.slice(0, 3).map(([v, d]) => <section key={v}><h2>{v}</h2><p>{d}</p></section>)}</div></div>}
      {slide.points && slide.type !== 'rewards' && <div className="rd-points">{slide.points.map(([title, detail], i) => <section key={`${i}-${title}`} className="rd-point"><span className="rd-point-index">{String(i + 1).padStart(2, '0')}{slide.type === 'roles' && (i === 0 ? <ShieldCheck aria-hidden="true" /> : <Network aria-hidden="true" />)}</span><h2>{title}</h2><p>{detail}</p></section>)}</div>}
      {slide.type === 'basket' && <div className="rd-basket-bar" aria-label="CIPX target weights"><span>50%</span><span>40%</span><span>5%</span><span>5%</span></div>}
      {slide.type === 'roles' && <p className="rd-callout">Participant validation and shared coordination are separate layers. A validator license alone does not confer SV governance rights.</p>}
      {slide.type === 'sources' && <div className="rd-source-links"><a href="https://canton.w3ai.io/whitepapers/canton-network-ecosystem-deep-dive" target="_blank" rel="noreferrer">Read the full report ↗</a><a href="https://docs.canton.network" target="_blank" rel="noreferrer">Official Canton documentation ↗</a><a href="https://canton.foundation" target="_blank" rel="noreferrer">Canton Foundation ↗</a><a href="https://guide.canton.foundation" target="_blank" rel="noreferrer">Foundation guide ↗</a></div>}
      {slide.type === 'full-disclosure' && <div className="rd-full-disclosure">{EXPORT_DISCLOSURE.split('\n\n').map(text => <p key={text}>{text}</p>)}</div>}
      {slide.type === 'contact' && <div className="rd-contact-details"><a href="mailto:zephr@w3ai.io">zephr@w3ai.io</a><a href="https://canton.w3ai.io/">canton.w3ai.io</a><p>Corrections and rights requests: <a href="mailto:Infiniiti@w3ai.io">Infiniiti@w3ai.io</a></p><Brand /></div>}
    </div>
    <footer className="rd-slide-footer"><span>{index === 0 ? COVER_FOOTER : <>{slide.source}<br />Information only. Not investment advice. © 2026 Infiniti Markets LLC.</>}</span><strong>{String(index + 1).padStart(2, '0')} / {TOTAL}</strong></footer>
  </article>;
}

function ScaledSlide({ slide, index }: { slide: ResearchSlide; index: number }) {
  const holder = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = holder.current;
    if (!element) return;
    const observer = new ResizeObserver(entries => {
      const rect = entries[0]?.contentRect;
      if (rect) content.current?.style.setProperty('--rd-scale', String(Math.min(rect.width / 1920, rect.height / 1080)));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return <div ref={holder} className="rd-slide-holder"><div className="rd-scaled" ref={content}><ResearchSlideView slide={slide} index={index} /></div></div>;
}

export function ResearchDeck({ current, print, onNavigate, published = false, embedded = false }: { current: number; print: boolean; onNavigate: (n: number) => void; published?: boolean; embedded?: boolean }) {
  const [grid, setGrid] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const slide = RESEARCH_SLIDES[current - 1] ?? RESEARCH_SLIDES[0];
  useEffect(() => {
    if (!print) document.title = `${current}/${TOTAL} — ${slide?.title ?? 'Canton Deep Research'} — Canton Signals`;
    const key = (e: KeyboardEvent) => {
      if (print || (e.target instanceof HTMLElement && e.target.closest('input,textarea,select,a,button'))) return;
      if (['ArrowRight', ' ', 'PageDown'].includes(e.key)) { e.preventDefault(); onNavigate(boundedSlide(current + 1)); }
      if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); onNavigate(boundedSlide(current - 1)); }
      if (e.key === 'Home') onNavigate(1);
      if (e.key === 'End') onNavigate(TOTAL);
      if (e.key.toLowerCase() === 'g') setGrid(v => !v);
    };
    const change = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('keydown', key);
    document.addEventListener('fullscreenchange', change);
    return () => { document.removeEventListener('keydown', key); document.removeEventListener('fullscreenchange', change); };
  }, [current, onNavigate, print, slide]);
  if (print) return <div className="rd-print">{RESEARCH_SLIDES.map((s, i) => <ResearchSlideView slide={s} index={i} key={s.title} />)}</div>;
  if (!slide) return null;
  return <main className="rd-preview">
    <div className="rd-toolbar"><Brand /><span className="rd-review-label">Canton Deep Research{published ? '' : ' · Review edition'}</span><div className="rd-tools">{published && !embedded && <><Button variant="ghost" size="sm" className="rd-download" title="Download the deck as a PDF" onClick={() => { window.location.href = '/api/public/whitepaper-pdf?slug=canton-deep-research-deck'; }}><Download />Download Deck</Button><Button variant="ghost" size="sm" className="rd-download" title="Download the deck as Markdown" onClick={() => downloadMarkdown(deckMarkdown(), 'Canton-Deep-Research.md')}><Download />Download .md</Button></>}<Button variant="ghost" size="icon" title={grid ? 'Presentation view' : 'All slides'} aria-label={grid ? 'Presentation view' : 'All slides'} onClick={() => setGrid(v => !v)}>{grid ? <Presentation /> : <Grid2X2 />}</Button><Button variant="ghost" size="icon" title="Present full screen" aria-label="Present full screen" onClick={() => stage.current?.requestFullscreen().catch(() => undefined)}><Maximize /></Button></div></div>
    {grid ? <div className="rd-grid">{RESEARCH_SLIDES.map((s, i) => <Button variant="ghost" key={s.title} className="rd-thumbnail" onClick={() => { onNavigate(i + 1); setGrid(false); }} aria-label={`Open slide ${i + 1}`}><ScaledSlide slide={s} index={i} /><span>{String(i + 1).padStart(2, '0')} · {s.title}</span></Button>)}</div> : <div ref={stage} className="rd-stage" onTouchStart={e => { const t = e.touches[0]; if (t) touch.current = { x:t.clientX, y:t.clientY }; }} onTouchEnd={e => { const t=e.changedTouches[0], start=touch.current; touch.current=null; if(t && start && Math.abs(t.clientX-start.x)>45 && Math.abs(t.clientX-start.x)>Math.abs(t.clientY-start.y)*1.4) onNavigate(boundedSlide(current+(t.clientX<start.x?1:-1))); }}>
      <ScaledSlide key={current} slide={slide} index={current - 1} />
      {fullscreen && <Button variant="ghost" size="icon" className="rd-exit" aria-label="Exit full screen" onClick={() => document.exitFullscreen()}><X /></Button>}
      <nav className="rd-nav" aria-label="Slide navigation"><Button variant="ghost" size="icon" aria-label="Previous slide" title="Previous slide" disabled={current===1} onClick={() => onNavigate(current-1)}><ArrowLeft /></Button><span>{String(current).padStart(2,'0')} / {TOTAL}</span><Button variant="ghost" size="icon" aria-label="Next slide" title="Next slide" disabled={current===TOTAL} onClick={() => onNavigate(current+1)}><ArrowRight /></Button></nav>
    </div>}
    <div className="rd-strip">{RESEARCH_SLIDES.map((s,i) => <Button key={s.title} variant="ghost" size="sm" title={s.title} aria-label={`Slide ${i+1}`} aria-current={current===i+1 ? 'step' : undefined} onClick={() => {onNavigate(i+1);setGrid(false);}}>{String(i+1).padStart(2,'0')}</Button>)}</div>
  </main>;
}