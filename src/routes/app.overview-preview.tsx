import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/app/overview-preview')({
  head: () => ({ meta: [
    { title: 'Overview Design Preview — Canton Signals' },
    { name: 'description', content: 'Two unapproved graphite Overview concepts using the existing Canton Signals figures and sources.' },
    { property: 'og:title', content: 'Overview Design Preview — Canton Signals' },
    { property: 'og:description', content: 'Preview-only Overview layouts; the current dashboard remains unchanged.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary_large_image' },
    { name: 'robots', content: 'noindex, nofollow' },
  ] }),
  component: () => null,
});