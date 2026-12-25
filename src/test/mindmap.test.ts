import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { dashboardHref, dashboardKey, dashboardRedirect } from '@/lib/dashboard-path';
const source = readFileSync('public/canton/app.js','utf8');
const select = runInNewContext(source.slice(source.indexOf('function mindmapValues('),source.indexOf('function graph(q)')) + '\nmindmapSelection', { URLSearchParams }) as (r: typeof data, q: URLSearchParams) => { members: typeof data.projects; peers: typeof data.projects; external: typeof data.projects; edges: typeof data.relationships };
const data = { projects: [
  ...Array.from({length:15},(_,i) => ({id:`p${i}`,name:`Company ${i}`,categories:['Finance'],roles:['Builder'],utilities:['Payments']})),
  {id:'outside',name:'Outside',categories:['Security'],roles:['Auditor'],utilities:[]},
  {id:'isolated',name:'Isolated',categories:['Other'],roles:[],utilities:[]},
], relationships:[{a:'p0',b:'outside',kind:'co_announced'},{a:'p0',b:'p1',kind:'shares_domain'},{a:'isolated',b:'outside',kind:'co_announced'}] };
describe('MindMap section rules',() => {
  it('keeps every matching company, including companies without relationships',() => { const r=select(data,new URLSearchParams('cat=Finance')); expect(r.members).toHaveLength(15); expect(r.members.map(x=>x.id)).toContain('p14'); });
  it('includes sourced relationships to peers and external Registry entities only when they touch the section',() => {const r=select(data,new URLSearchParams('cat=Finance'));expect(r.edges).toHaveLength(2);expect(r.external.map(x=>x.id)).toEqual(['outside']);});
  it('combines role, utility and company search filters',() => {const r=select(data,new URLSearchParams('role=Builder&util=Payments&q=Company+14'));expect(r.members.map(x=>x.id)).toEqual(['p14']);});
  it('filters relationship kinds without removing section companies',() => {const r=select(data,new URLSearchParams('cat=Finance&kind=co_announced'));expect(r.members).toHaveLength(15);expect(r.edges).toHaveLength(1);});
  it('distinguishes category peers from evidenced relationships in a focused view',() => {const r=select(data,new URLSearchParams('cat=Finance&focus=p0'));expect(r.peers).toHaveLength(14);expect(r.edges).toHaveLength(2);});
  it('returns an empty selection for nonmatching filters',() => {const r=select(data,new URLSearchParams('cat=Unknown'));expect(r.members).toHaveLength(0);expect(r.edges).toHaveLength(0);});
  it('redirects old addresses while retaining filters and the legacy renderer',() => { expect(dashboardHref('#/graph?cat=Finance&focus=p0')).toBe('/mindmap?cat=Finance&focus=p0');expect(dashboardRedirect('graph')).toBe('/mindmap');expect(dashboardKey('/mindmap')).toBe('graph');expect(dashboardHref('/app/graph?role=Builder')).toBe('/mindmap?role=Builder'); });
});

describe('Enhanced MindMap filters', () => {
  it('matches any category within a multi-selection and combines other filters', () => {
    const r = select(data,new URLSearchParams({cat:JSON.stringify(['Finance','Security']),role:JSON.stringify(['Auditor'])}));
    expect(r.members.map(x=>x.id)).toEqual(['outside']);
  });
  it('supports multiple relationship types', () => {
    const r = select(data,new URLSearchParams({cat:'Finance',kind:JSON.stringify(['co_announced','shares_domain'])}));
    expect(r.edges).toHaveLength(2);
  });
  it('preserves category peers when a focus is selected after searching another name', () => {
    const r = select(data,new URLSearchParams('q=Outside&focus=p0'));
    expect(r.members.map(x=>x.id)).toEqual(['outside']);
    expect(r.peers).toHaveLength(14);
    expect(r.edges).toHaveLength(2);
  });
  it('shows only in-section relationships in peers scope', () => {
    const r=select(data,new URLSearchParams('cat=Finance&scope=peers'));
    expect(r.edges.map(e=>e.kind)).toEqual(['shares_domain']);
    expect(r.external).toHaveLength(0);
  });
  it('shows only links outside the section in external scope', () => {
    const r=select(data,new URLSearchParams('cat=Finance&scope=external'));
    expect(r.edges.map(e=>e.kind)).toEqual(['co_announced']);
    expect(r.external.map(x=>x.id)).toEqual(['outside']);
  });
  it('can hide broad Canton membership without hiding other evidence', () => {
    const augmented={...data,relationships:[...data.relationships,{a:'p0',b:'outside',kind:'canton_network'}]};
    expect(select(augmented,new URLSearchParams('focus=p0')).edges).toHaveLength(3);
    expect(select(augmented,new URLSearchParams('focus=p0&membership=hide')).edges.map(e=>e.kind)).toEqual(['co_announced','shares_domain']);
  });
});
