import { describe, expect, it } from 'vitest';
import { filterTopics, githubLinks, type Topic } from './data';
import { operatorSummary, activitySummary } from '@/validators/activity-data';
const topic: Topic = { id: 1, title: 'Rust SDK proposal', sig: 'Daml Tooling', url: 'https://forum.canton.network/t/sdk/1', summary: 'Seeking a champion', replies: 2, views: 5, likes: 0, updatedAt: null, createdAt: '2026-12-08', closed: false, github: ['https://github.com/canton-foundation/canton-dev-fund/issues/1'], canton: [], links: [] };
describe('Dev Fund evidence and network boundaries', () => {
  it('combines search, SIG and evidence filters without labelling proposals funded', () => {
    expect(filterTopics([topic], 'rust', 'Daml Tooling', 'github')).toEqual([topic]);
    expect(filterTopics([topic], 'rust', 'Security', 'github')).toEqual([]);
    expect(filterTopics([topic], '', '', 'canton')).toEqual([]);
  });
  it('extracts and deduplicates only explicit GitHub evidence', () => {
    expect(githubLinks('https://github.com/a/b/issues/3 https://github.com/a/b/issues/3 https://evil.test/a')).toEqual(['https://github.com/a/b/issues/3']);
  });
  it('separates operating nodes from hosted, escrow and removed configurations', () => {
    const base = {name:'node',weight:100,hosted_on:'',is_escrow:false,join_at_round:10};
    const result = operatorSummary([base,{...base,name:'hosted',hosted_on:'node'},{...base,name:'escrow',is_escrow:true},{...base,name:'removed',removed_at:'2026-12-01'}]);
    expect(result.nodes.map(n=>n.name)).toEqual(['node']); expect(result.hosted).toBe(1); expect(result.escrow).toBe(1);
  });
  it('derives missed rounds and onboarding from observed licenses', () => {
    expect(activitySummary([{id:'a',name:'a',sponsor:'sv',first:1,last:10,miss:2,version:'1',created:'2026-12-01',lastSeen:''}])).toEqual({missed:2,perfect:0,cohorts:[['2026-12',1]]});
  });
});