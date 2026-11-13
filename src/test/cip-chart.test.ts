import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const sandbox = { window: {} as { CipChart?: { buildSeries: (d: unknown, history: unknown, days: number) => Array<{ id: string; points: Array<{ p: number; v: number }> }> } } };
runInNewContext(readFileSync('public/canton/cip-chart.js', 'utf8'), sandbox);
const build = sandbox.window.CipChart?.buildSeries;
if (!build) throw new Error('Chart data helper unavailable');

describe('CIP constituent comparisons', () => {
  it('normalizes an individual asset without inventing CIP history', () => {
    const result = build({ generated: '2026-11-13T02:00:00Z', series: [{d:'2026-11-13',v:1000}], constituents: [{id:'chainlink',symbol:'LINK',name:'Chainlink',target:.0625,price:12}] }, {prices:{chainlink:[[Date.parse('2026-11-12'),10]]}}, 30);
    expect(result[0]?.points.length).toBe(1);
    expect(result.find(r=>r.id==='chainlink')?.points.map(p=>p.v)).toEqual([100,120]);
  });
  it('does not convert a single current price into a historical series', () => {
    const result = build({generated:'2026-11-13T02:00:00Z',series:[],constituents:[{id:'new',symbol:'NEW',name:'New',target:.05,price:2}]},{prices:{}},30);
    expect(result.find(r=>r.id==='new')?.points.length).toBe(1);
  });
});