import { createFileRoute } from '@tanstack/react-router';
import { CantonFrame } from '@/components/CantonFrame';

export const Route = createFileRoute('/app/calendar')({
  head: () => ({ meta: [
    { title: 'Canton Calendar — Official events & network schedule' },
    { name: 'description', content: 'Explore officially planned Canton events and network upgrades with month and agenda views, filters and calendar downloads.' },
    { property: 'og:title', content: 'Canton Calendar — Official events & network schedule' },
    { property: 'og:description', content: 'Official Canton Foundation and Canton Network schedules, confirmed and tentative plans, event details and calendar exports.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary_large_image' },
  ] }),
  component: () => <CantonFrame initialPath='/calendar' base='/app' />,
});