import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

type Row = { symbol: string; units: number; value: number; unitsPerToken: number };
type Result = { float: number; nav: number; gross: number; rows: Row[]; gain: number; gainPercent: number | null };
const context = {window:{} as { CipNav?: { FLOAT:number; model:(assets:unknown[],base:number,capital:number,liabilities:number)=>Result|null } }};
runInNewContext(readFileSync('public/canton/cip-nav.js','utf8'),context);
const nav=context.window.CipNav;
if (!nav) throw new Error('NAV model not loaded');
const assets=[{id:'cc',symbol:'CC',target:.25,units:2500,price:.1},{id:'other',symbol:'OTHER',target:.75,units:375,price:2}];
describe('CIP modeled token NAV',()=>{
  it('uses exactly 100,000,000 tokens for the float',()=>{
    expect(nav.FLOAT).toBe(100_000_000);
    expect(nav.model(assets,1000,1_000_000,0)?.nav).toBe(.01);
  });
  it('scales holdings from index composition and marks them at current prices',()=>{
    const result=nav.model([{...assets[0],price:.2},assets[1]],1000,1_000_000,0);
    expect(result?.gross).toBe(1_250_000);
    expect(result?.rows[0]?.unitsPerToken).toBe(.025);
    expect(result?.nav).toBe(.0125);
  });
  it('deducts liabilities from the modeled basket value',()=>{
    expect(nav.model(assets,1000,1_000_000,100_000)?.nav).toBe(.009);
  });
  it('shows modeled token gains against the initial NAV',()=>{
    const result=nav.model([{...assets[0],price:.2},assets[1]],1000,1_000_000,0);
    expect(result?.gain).toBeCloseTo(.0025);
    expect(result?.gainPercent).toBe(25);
  });
  it('does not publish a NAV when constituent pricing is missing',()=>{
    expect(nav.model([{...assets[0],price:null},assets[1]],1000,1_000_000,0)).toBeNull();
  });
});