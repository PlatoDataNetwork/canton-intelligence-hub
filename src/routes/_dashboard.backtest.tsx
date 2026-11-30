import { createFileRoute } from '@tanstack/react-router';
import { BacktestPage, backtestQuery } from '@/components/dashboard/BacktestPage';
const title = 'CIPX Basket Backtesting — Canton Signals';
const description = 'Hypothetical current-basket CIPX backtesting with genuine dated prices, self-financing daily resets, execution costs, charts and audit tables.';
export const Route = createFileRoute('/_dashboard/backtest')({
  ssr: false,
  head: () => ({ meta: [{ title }, { name: 'description', content: description }, { property: 'og:title', content: title }, { property: 'og:description', content: description }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' }, { property: "og:image", content: "https://canton.w3ai.io/og-image.jpg?v=5" }, { name: "twitter:image", content: "https://canton.w3ai.io/og-image.jpg?v=5" }] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(backtestQuery),
  component: BacktestPage,
  errorComponent: ({ error }) => <main><h1>Basket backtesting</h1><p>{error instanceof Error ? error.message : 'Inputs unavailable. Refresh to retry.'}</p></main>,
});