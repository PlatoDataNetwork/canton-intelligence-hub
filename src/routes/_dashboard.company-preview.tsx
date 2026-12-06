import { createFileRoute } from '@tanstack/react-router';
import { queryOptions, useSuspenseQuery } from '@tanstack/react-query';
import { loadCompanyProfile } from '@/components/company-review/profile-data';
import { CompanyReview } from '@/components/company-review/CompanyReview';
import { Button } from '@/components/ui/button';

const profileQuery = queryOptions({ queryKey: ['company-consolidated-preview'], queryFn: loadCompanyProfile, staleTime: 60 * 60_000 });
const title = 'Canton Signals Company Preview — Registry & Showcase';
const description = 'A consolidated Canton Signals company profile combining sourced Showcase research with structured Project Registry facts and public code evidence.';

export const Route = createFileRoute('/_dashboard/company-preview')({
  ssr: false,
  head: () => ({ links: [{ rel: 'stylesheet', href: '/canton/host.css' }], meta: [
    { title }, { name: 'description', content: description }, { property: 'og:title', content: title },
    { property: 'og:description', content: description }, { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary' }, { name: 'robots', content: 'noindex, nofollow' },
  ] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(profileQuery),
  component: CompanyPreviewPage,
  errorComponent: ({ error, reset }) => <main><h1>Company preview unavailable</h1><p>{error instanceof Error ? error.message : 'Please try loading this company again.'}</p><Button onClick={reset}>Try again</Button></main>,
});

function CompanyPreviewPage() { return <CompanyReview profile={useSuspenseQuery(profileQuery).data} />; }