import { legacyBundle, type XDataView } from "@/xdata/x-history";
import type { XDataBundle } from "@/xdata/x-data";

/**
 * The part of the @CantonSignals record that public pages show (Social and a company's Social tab): the public
 * profile and the newest posts with the counts anyone sees on X. Link and profile clicks, audience history,
 * daily totals, older posts and the read budget stay with administrators.
 */
export function publicXBundle(view: XDataView): XDataBundle {
  const bundle = legacyBundle(view) ?? { generatedAt: view.generatedAt, accounts: [] };
  return {
    generatedAt: bundle.generatedAt,
    accounts: bundle.accounts.map(({ staleReason: _internal, ...account }) => ({
      ...account,
      posts: account.posts?.map((post) => ({ ...post, linkClicks: null, profileClicks: null })) ?? [],
    })),
  };
}
