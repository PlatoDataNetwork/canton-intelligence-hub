import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';

const source = readFileSync('public/canton/app.js', 'utf8');
type Project = { id: string; name: string; links: { url: string }[] };
const helpers = runInNewContext(source.slice(source.indexOf('function socialXHandle('), source.indexOf('let socialWidgetsPromise;')) + '\n({socialXHandle, socialXAccounts})', { URL }) as {
  socialXHandle: (url: string) => string | null;
  socialXAccounts: (projects: Project[]) => { handle: string; companies: { id: string; name: string }[] }[];
};
describe('Social directory X coverage', () => {
  it('accepts public X and legacy Twitter profiles, not post links or unrelated hosts', () => {
    expect(helpers.socialXHandle('https://x.com/CantonSignals')).toBe('cantonsignals');
    expect(helpers.socialXHandle('https://www.twitter.com/@Example/')).toBe('example');
    for (const url of ['https://evil.test/x.com/example', 'https://x.com/search', 'https://x.com/example/status/12', 'javascript:alert(1)']) expect(helpers.socialXHandle(url)).toBeNull();
  });
  it('deduplicates shared handles without dropping the represented companies', () => {
    const accounts = helpers.socialXAccounts([
      { id: 'a', name: 'Alpha', links: [{ url: 'https://x.com/Shared' }, { url: 'https://twitter.com/shared' }] },
      { id: 'b', name: 'Beta', links: [{ url: 'https://x.com/shared' }] },
    ]);
    expect(accounts).toHaveLength(1);
    expect(accounts[0]?.companies.map(p => p.id)).toEqual(['a', 'b']);
  });
  it('keeps every directory account, not only the owned accounts or the first page', () => {
    const projects = Array.from({ length: 19 }, (_, i) => ({ id: String(i), name: `Company ${i}`, links: [{ url: `https://x.com/company${i}` }] }));
    expect(helpers.socialXAccounts(projects)).toHaveLength(19);
    expect(helpers.socialXAccounts(projects.slice(7))).toHaveLength(12);
    expect(helpers.socialXAccounts([])).toHaveLength(0);
  });
});