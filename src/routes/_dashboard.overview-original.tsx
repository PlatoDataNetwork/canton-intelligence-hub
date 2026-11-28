import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/_dashboard/overview-original')({
  head: () => ({ meta: [
    { title: 'Original Overview — Canton Signals' },
    { name: 'description', content: 'The preserved original Canton Signals Overview with current ecosystem figures, sources and dashboard links.' },
    { property: 'og:title', content: 'Original Overview — Canton Signals' },
    { property: 'og:description', content: 'The original dashboard layout, preserved with the same dynamic ecosystem data.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary_large_image' },
    { name: 'robots', content: 'noindex, follow' },
  ] }),
  component: () => null,
});