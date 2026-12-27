import type { ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import type { CipIdx } from './useCipIndexFeed';
import { heroStats, heroPrice, heroChange, heroLevel, heroDay, heroPercent, heroBar, type HeroHolding, type HeroStats } from './hero-stats';

const tone = (n: number | null) => n == null || n === 0 ? 'text-muted-foreground' : n > 0 ? 'hb-up' : 'text-destructive';
function Movers({ stats }: { stats: HeroStats }) {
  const row = (c: HeroHolding, i: number) => <li key={c.id} className={`hb-move leading-[14px] ${i === 3 ? 'hb-fourth' : ''}`}>
    <Link to="/asset/$id" params={{ id: c.id }} className="block min-w-0 rounded-sm focus-visible:outline-2 focus-visible:outline-ring">
      <div className="flex items-baseline justify-between gap-2"><span className="text-xs font-semibold">{c.symbol}</span><span className={`text-xs font-semibold tabular-nums ${tone(c.change)}`}>{heroChange(c.change)}</span></div>
      <div className="mt-0.5 flex items-baseline justify-between gap-2"><span className="min-w-0 truncate text-[11px] text-muted-foreground" title={c.name}>{c.name}</span><span className="shrink-0 text-[11px] tabular-nums">{heroPrice(c.price)}</span></div>
      <div className="mt-0.5 h-px bg-border"><div className={`h-px ${c.change != null && c.change > 0 ? 'hb-up-bar' : 'bg-destructive'}`} style={{ width: `${heroBar(c.change, stats.largestMove)}%` }} /></div>
    </Link>
  </li>;
  return <section aria-label="Holdings on the move" className="hb-movers min-w-0 border-t border-border pt-2">
    <h2 className="text-sm font-semibold">Holdings on the move · 24h</h2>
    <Link to="/asset/$id" params={{ id: stats.cc?.id ?? 'canton-network' }} className="mt-1.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-y border-border py-1.5 text-xs">
      <span><b>Canton Coin</b><span className="text-muted-foreground"> · half the basket</span></span><span className="flex gap-3 tabular-nums"><span>{heroPrice(stats.cc?.price ?? null)}</span><span className={tone(stats.cc?.change ?? null)}>{heroChange(stats.cc?.change ?? null)}</span></span>
    </Link>
    <div className="hb-lists mt-2 grid min-w-0 grid-cols-2 gap-4">
      {(['Rising', 'Falling'] as const).map(label => { const rows = label === 'Rising' ? stats.rising : stats.falling; return <div key={label} className="hb-list min-w-0">
        <h3 className="text-xs font-semibold">{label}</h3>
        <ul className="hb-rows mt-2">{rows.map(row)}{stats.loading && Array.from({ length: 4 }, (_, i) => <li key={i} className={`hb-move text-xs text-muted-foreground ${i === 3 ? 'hb-fourth' : ''}`}>—<div className="mt-2 h-px w-full bg-border" /></li>)}</ul>
        {!stats.loading && rows.length < 4 && <p className="mt-2 text-[10px] text-muted-foreground">{rows.length ? 'All available moves shown.' : `No ${label.toLowerCase()} holdings with a price and 24h change.`}</p>}
      </div>; })}
    </div>
    <p className="mt-2 text-[10px] text-muted-foreground">Token price changes, not contributions; they do not add up to CIPX’s change.</p>
  </section>;
}

/** DOM order is also the phone reading/keyboard order: summary, index, movers, footer.
 * On desktop the same nodes form a stretched two-column grid; no duplicated controls. */
export function HeroBasket({ idx, header, indexCard, footer }: { idx: CipIdx | null; header: ReactNode; indexCard: ReactNode; footer: ReactNode }) {
  const stats = heroStats(idx);
  return <div className="hb-grid" data-testid="hero-basket">
    <style>{`
      .hb-grid{display:grid;gap:20px;min-width:0;font-variant-numeric:tabular-nums}
      .hb-top{min-width:0}.hb-sleeves>div>dd:nth-child(2){min-height:14px}.hb-top section>p{min-height:28px}.hb-top dl[aria-label]>div>dd:last-child{min-height:28px}.hb-top .site-page-head{flex:0 0 auto!important;padding-bottom:8px!important}
      .hb-up{color:var(--success)}.hb-up-bar{background:var(--success)}
      html[data-theme=light] .hb-up,.hb-grid:where(.light *) .hb-up{color:#526500}
      html[data-theme=light] .hb-up-bar,.hb-grid:where(.light *) .hb-up-bar{background:#526500}
      .hb-movers{display:flex;flex-direction:column}.hb-rows{display:flex;flex-direction:column;gap:8px}
      .hb-move{min-height:34px}.hb-move span,.hb-move div{line-height:14px}.hb-footer{min-width:0}.hb-index{min-width:0;display:flex;flex-direction:column}.hb-index>div{flex:1}
      @media(min-width:1024px){
        .hb-grid{grid-template-columns:minmax(0,1.22fr) minmax(0,1fr);grid-template-rows:auto minmax(0,1fr) auto;column-gap:32px;row-gap:12px;align-items:stretch}
        .hb-top{grid-column:1;grid-row:1}.hb-index{grid-column:2;grid-row:1/4}.hb-movers{grid-column:1;grid-row:2}.hb-footer{grid-column:1;grid-row:3}
        .hb-lists{flex:1}.hb-list{display:flex;flex-direction:column}.hb-rows{flex:1;justify-content:space-evenly;gap:8px}
      }
      @media(min-width:1024px) and (max-width:1279px){.hb-fourth{display:none}.hb-grid{column-gap:24px}}
      @media(max-width:639px){.hb-grid{gap:16px}.hb-rows{gap:8px}.hb-move{min-height:34px}.hb-move span,.hb-move div{line-height:14px}.hb-sleeves>div{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:0 8px}.hb-sleeves>div>dd:last-child{grid-column:1/-1}.hb-sleeves>div>dd:nth-child(2){font-size:10px;margin-top:0;min-height:14px}}
      @media(max-width:359px){.hb-lists{grid-template-columns:minmax(0,1fr)}}
    `}</style>
    <div className="hb-top" data-testid="hero-summary">
      {header}
      <section aria-label="Basket weights" className="mt-2">
        <div className="flex h-2 overflow-hidden rounded-full" role="img" aria-label="Basket targets: 50% Canton Coin, 40% criteria-met tokens, 10% other registered">
          {stats.sleeves.map(s => <span key={s.label} style={{ width: `${s.target * 100}%`, background: s.color }} />)}
        </div>
        <dl className="hb-sleeves mt-3 grid gap-2 sm:grid-cols-3">{stats.sleeves.map(s => <div key={s.label} className="min-w-0">
          <dt className="flex items-center gap-1.5 text-xs font-semibold"><span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: s.color }} />{s.label}</dt>
          <dd className="mt-1 text-[11px] tabular-nums">{s.target * 100}% target · {heroPercent(s.live)} now{s.count != null ? ` · ${s.count} ${s.count === 1 ? 'holding' : 'holdings'}` : ''}</dd>
          <dd className="mt-0.5 text-[10px] text-muted-foreground">{s.note}</dd>
        </div>)}</dl>
        <p className="mt-2 min-h-[14px] text-[10px] text-muted-foreground">{stats.loading ? 'Loading basket observations…' : stats.stale ? 'Prices are the last stored ones.' : !stats.reliable ? 'The split between the groups is unavailable right now.' : stats.sleeves.reduce((total, s) => total + (s.count ?? 0), 0) > stats.held.length ? `Most tokens count in both the 40% and 10% groups, so the counts add up to more than ${stats.held.length}.` : ''}</p>
      </section>
      <dl aria-label="Basket key figures · daily levels since launch" className="mt-3 grid grid-cols-2 gap-x-3 gap-y-3 border-y border-border py-3 sm:grid-cols-4">
        <div><dt className="text-[10px] text-muted-foreground">Holdings</dt><dd className="mt-1 text-lg font-semibold leading-6">{stats.loading ? '—' : stats.held.length}</dd><dd className="text-[10px] text-muted-foreground">Held now</dd></div>
        <div><dt className="text-[10px] text-muted-foreground">Rising / falling</dt><dd className="mt-1 whitespace-nowrap text-xs font-semibold leading-7">{stats.loading ? '—' : `${stats.up} up · ${stats.down} down`}</dd><dd className="text-[10px] text-muted-foreground">Tokens, past 24h</dd></div>
        <div><dt className="text-[10px] text-muted-foreground">Highest daily level</dt><dd className="mt-1 text-lg font-semibold leading-6">{heroLevel(stats.high?.v)}</dd><dd className="text-[10px] text-muted-foreground">{heroDay(stats.high?.d)}</dd></div>
        <div><dt className="text-[10px] text-muted-foreground">Lowest daily level</dt><dd className="mt-1 text-lg font-semibold leading-6">{heroLevel(stats.low?.v)}</dd><dd className="text-[10px] text-muted-foreground">{heroDay(stats.low?.d)}</dd></div>
      </dl>
    </div>
    <div className="hb-index" data-testid="hero-index">{indexCard}</div>
    <Movers stats={stats} />
    <div className="hb-footer" data-testid="hero-footer">{footer}</div>
  </div>;
}
