import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/_dashboard/overview-preview')({
  head: () => ({ meta: [
    { title: 'Overview Design Preview — Canton Signals' },
    { name: 'description', content: 'The approved Evidence Atlas Overview design using current Canton Signals figures and sources.' },
    { property: 'og:title', content: 'Overview Design Preview — Canton Signals' },
    { property: 'og:description', content: 'The retained preview address for the approved Canton Signals Overview design.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary_large_image' },
    { name: 'robots', content: 'noindex, nofollow' },
  ] }),
  component: () => null,
});