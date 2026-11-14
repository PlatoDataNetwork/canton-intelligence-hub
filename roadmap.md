# Roadmap

- [x] Switch dashboard search (/app/search) to Algolia
  - [x] Link Algolia connection (app ID QJ6HNLBSO1)
  - [x] Create `canton` index with settings in code (scripts/algolia-sync.mjs)
  - [x] Index 1,347 records (projects, repos, news, research, spotlights)
  - [x] Search-only public key for the browser; /app/search queries Algolia with local fallback
  - [x] Verified in preview: counts, typo tolerance, filters, no console errors
- [ ] Re-run `bun scripts/algolia-sync.mjs` whenever the registry/GitHub snapshot refreshes
