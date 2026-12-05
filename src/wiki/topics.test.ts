import { describe, expect, it } from 'vitest';
import { TOPICS, PATHS, searchTopics } from './topics';
import { NAV_GROUPS, NATIVE_PAGES, navKey } from '@/components/dashboard/nav';
describe('Canton Wiki', () => {
 it('searches all entered terms and ranks exact title matches first', () => { expect(searchTopics('Daml')[0]?.id).toBe('daml'); expect(searchTopics('privacy permissions').some(t => t.id === 'privacy')).toBe(true); expect(searchTopics('unmatchedterm')).toEqual([]); });
 it('combines category and saved-topic filters', () => { expect(searchTopics('', 'Infrastructure', ['validators','daml']).map(t => t.id)).toEqual(['validators']); });
 it('resolves every related topic and learning-path step', () => { const ids = new Set(TOPICS.map(t => t.id)); expect(ids.size).toBe(TOPICS.length); for(const id of [...TOPICS.flatMap(t => t.related), ...PATHS.flatMap(p => p.ids)]) expect(ids.has(id)).toBe(true); });
 it('places Wiki in the left menu and renders it natively', () => { expect(NAV_GROUPS.flatMap(([,items]) => items)).toContainEqual(['wiki','Canton Wiki']); expect(NATIVE_PAGES.has('wiki')).toBe(true); expect(navKey('wiki?topic=privacy')).toBe('wiki'); });
});
