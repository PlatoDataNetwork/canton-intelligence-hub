import { createFileRoute } from '@tanstack/react-router';
import { ResearchDeck } from '@/research-deck/ResearchDeck';
import { boundedSlide } from '@/research-deck/slides';

const TITLE = 'Canton Deep Research — 19-slide review | Canton Signals';
const DESCRIPTION = 'Independent Canton Network ecosystem research: privacy, institutions, validators, economics and dated evidence. A 19-slide review edition by Infiniti Markets LLC.';
export const Route = createFileRoute('/research-deck-preview')({
  validateSearch: (search: Record<string, unknown>) => ({ slide: boundedSlide(Number(search['slide'] ?? 1)), print: search['print'] === true || search['print'] === 'true' }),
  head: () => ({ meta: [{ title: TITLE }, { name:'description', content:DESCRIPTION }, { property:'og:title', content:TITLE }, { property:'og:description', content:DESCRIPTION }, { property:'og:type', content:'website' }, { name:'twitter:card', content:'summary' }, { name:'robots', content:'noindex, nofollow' }] }),
  component: ReviewDeck,
});
function ReviewDeck() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  return <ResearchDeck current={search.slide} print={search.print} onNavigate={slide => { void navigate({ search: { slide, print:false }, replace:true }); }} />;
}