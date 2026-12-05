import { createFileRoute } from '@tanstack/react-router';
import { WikiPage } from '@/wiki/WikiPage';
import { TOPICS } from '@/wiki/topics';
export const Route = createFileRoute('/_dashboard/wiki')({
  validateSearch: (s: Record<string, unknown>): { topic?: string } => typeof s['topic'] === 'string' ? { topic: s['topic'] } : {},
  head: ({ match }) => { const topic = TOPICS.find(t => t.id === match.search.topic); const title = topic ? `${topic.title} — Canton Wiki | Canton Signals` : 'Canton Wiki — Canton Signals'; const description = topic?.summary ?? 'Explore Canton Network, privacy, Daml, validators and tokenized finance in a connected, source-linked Wiki with an interactive Canton Agent.'; return { meta: [{title},{name:'description',content:description},{property:'og:title',content:title},{property:'og:description',content:description},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}] }; },
  component: Page,
});
function Page(){const {topic} = Route.useSearch(); return <WikiPage {...(topic ? {topicId:topic} : {})}/>;}
