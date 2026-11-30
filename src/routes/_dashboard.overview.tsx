import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/_dashboard/overview')({
  head: () => ({ meta: [
    { title: 'Ecosystem Overview — Canton Signals' },
    { name: 'description', content: 'Canton ecosystem statistics, network utility rankings, adoption evidence and GitHub activity in the Evidence Atlas Overview.' },
    { property: 'og:title', content: 'Ecosystem Overview — Canton Signals' },
    { property: 'og:description', content: 'Explore current Canton ecosystem figures, adoption evidence and developer activity.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary_large_image' }, { property: "og:image", content: "https://canton.w3ai.io/og-image.jpg?v=5" }, { name: "twitter:image", content: "https://canton.w3ai.io/og-image.jpg?v=5" },
  ] }),
  component: () => null,
});