import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

// Isolated unit inputs only: never used as an API response or placed in app data.
describe('Phase 3 financial invariants', () => {
  afterEach(() => { document.body.innerHTML = ''; vi.restoreAllMocks(); });
  it('preserves the 50% CC baseline and 100,000,000 modeled float in the rendered model', async () => {
    const view = document.createElement('main'); document.body.appendChild(view);
    const windowStub: Record<string, any> = {};
    const datum = { generated:'2026-11-14T00:00:00Z', constituents:[{id:'canton-network',symbol:'CC',name:'Canton Coin',target:.5,weight:.5,units:5000,price:.1,marketCap:2e6,volume:2e5,native:true,change24h:0,changeSinceInception:0},{id:'a',symbol:'A',name:'Asset A',target:.5,weight:.5,units:250,price:2,marketCap:2e6,volume:2e5,change24h:0,changeSinceInception:0}],series:[{d:'2026-11-13',v:1000},{d:'2026-11-14',v:1000}],currentLevel:1000,nextRebalance:'2026-11-15T00:00:00Z',lastRebalance:'2026-11-14',skipped:[] };
    const ctx = { window:windowStub, document, location:{hostname:'localhost'}, Date, Set, Event, ResizeObserver:class { observe() {} unobserve() {} disconnect() {} }, fetch:vi.fn(async (url:string) => ({ok:true,json:async()=>url.includes('history') ? {prices:{}} : datum})) };
    for (const file of ['analytics.js','cip-nav.js','cip-chart.js','canton-index.js']) runInNewContext(readFileSync('public/canton/'+file,'utf8'),ctx);
    windowStub['CantonIndex'].render({view,esc:(s:unknown)=>String(s ?? '')});
    await vi.waitFor(()=>expect(view.querySelector('#ixNav')?.textContent).toBe('$0.01000000'));
    expect(view.querySelector<HTMLInputElement>('#ixSupply')?.value).toBe('100000000');
    expect(view.querySelectorAll('.ix-stat b')[1]?.textContent).toBe('50.00%');
    const reserve=view.querySelector<HTMLInputElement>('#ixReserve');
    if (!reserve) throw Error('Missing existing model input');
    reserve.value='2000000';reserve.dispatchEvent(new Event('input'));
    expect(view.querySelector('#ixNav')?.textContent).toBe('$0.02000000');
    const liability=view.querySelector<HTMLInputElement>('#ixLiabilities');
    if (!liability) throw Error('Missing liability input');
    liability.value='100000';liability.dispatchEvent(new Event('input'));
    expect(view.querySelector('#ixNav')?.textContent).toBe('$0.01900000');
    expect(view.querySelector('#ixNet')?.textContent).toBe('$1.90M');
  });
});