import { createFileRoute } from '@tanstack/react-router';
import { ResearchDeck } from '@/research-deck/ResearchDeck';
import { boundedSlide } from '@/research-deck/slides';

const title = 'Canton Deep Research Deck | Canton Signals';
const description = 'The 19-slide Canton Network deep research deck: institutions, adoption, privacy, validators, economics and CIPX, published by Infiniti Markets LLC.';
export const Route = createFileRoute('/research-deck')({
  validateSearch: (search: Record<string, unknown>) => ({ slide: boundedSlide(Number(search['slide'] ?? 1)), print: search['print'] === true || search['print'] === 'true' }),
  head: () => ({ meta: [{ title }, { name:'description', content:description }, { property:'og:title', content:title }, { property:'og:description', content:description }, { property:'og:type', content:'website' }, { name:'twitter:card', content:'summary' }], links:[{ rel:'canonical', href:'https://canton.w3ai.io/research-deck' }] }),
  component: DeepResearchDeck,
});
function DeepResearchDeck() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  return <ResearchDeck current={search.slide} print={search.print} published onNavigate={slide => { void navigate({ search:{ slide, print:false }, replace:true }); }} />;
}