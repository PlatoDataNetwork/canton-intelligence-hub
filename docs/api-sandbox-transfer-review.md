# API-only sandbox transfer review — December 5, 2026

## Authoritative source
Read-only checkout of Canton Signals Sandbox, commit `5f6dc902`, obtained from the workspace project rather than the old ZIP or screenshots. API Docs, playground, key dialog and API-scoped CSS were transferred from that source. Existing identical key-store, combobox helpers, Data Exports, formatters and core route wrappers were retained. Public and Terminal pages still render shared ApiDocs/DataExports implementations.

## Production boundaries
No sandbox credentials, keys, database records, content snapshots, global theme, header/navigation, generated client configuration, scheduled jobs or AI routes were imported. Existing production `api_consume`, hashed storage, revocation checks, key issuance limits and export validation remain unchanged. No migration was needed. Same-origin browser requests retain the existing production server-to-server forwarding on external hosts; there is no sandbox runtime dependency.

## Verified in preview
- 47 tests across 9 focused files passed.
- Actual new-key issuance returned 201. Existing-key saving, card opening and obtaining a key did not run requests; only Run did.
- Production Wallet project request returned 200, 10 rows and 31 matching projects.
- V1 and V2 projects, profiles, sources, repositories, activity, changes, metadata, health and OpenAPI returned 200 (18 requests).
- Filtered Canton Signals pages returned two records each with disjoint IDs and a next-page marker. Full available articles retain their text; missing bodies carry explicit summary-only status instead of causing sparse pages.
- Signals JSON, RSS and Markdown returned 200; browser downloads were saved and parsed. Playground JSON and CSV contain actual returned project data. Multi-dataset JSON/RSS/Markdown contain real Signals and Registry records.
- All 11 Data Exports datasets returned 200 individually: Signals, Registry, Showcase, Research, GitHub, Developers, Sources, Relationships, Validators, Network and Calendar. Their original observation timestamps remain visible.
- V1/V2 direct links, hero/sticky synchronization, sticky section navigation, category/dataset searching, highlighted matches and keyboard selection/focus passed.
- Data Exports opened /data-export; Terminal continues using /exports. Public and Terminal show the same 11 request cards without an extra public header in Terminal.
- Chromium: 1280px and 390px in both themes, plus 320px light; no horizontal overflow or page errors. WebKit: 1280px and 390px, direct V1/key dialog; no overflow or page errors. Light active buttons are rgb(20,20,22), not yellow/blue/white; dark uses Canton yellow.
- Existing desktop Agent docks the content with a 380px margin; its existing implementation was preserved. No sandbox requests were observed.
- Legacy explicit type=github reads and Signals sync/articles-sync/context returned 200 and remain available.

## Deliberate differences / mismatches (not invented functionality)
1. The sandbox OpenAPI additionally advertises network-status, validators, governance, topology, featured, learn, wiki, comparisons, whitepapers and research routes from its ecosystem-hub module. They are not request cards or extra datasets required by the current API Docs/Data Exports UI. That module contains sandbox editorial/model catalogs and expects a different validator snapshot shape. It was not imported as production data or claimed to exist here; production OpenAPI lists implemented production routes only. Existing Validators/Research/Network export datasets are verified working.
2. The sandbox heading “Open endpoints” describes several calls as universally public, but production canton-feed, research-search, research and research-suggest enforce same-origin requests. These restrictions were preserved, not weakened. The preserved off-site curl research examples are not a promise of cross-origin access. Paid AI calls were not exercised or changed.
3. V2 /signals now defaults to the sandbox JSON Feed export contract. Explicit legacy filters (type, source_type, project, host, until or format) preserve the previous JSON/CSV standard-quota contract; detail and mirror routes are preserved. Existing unfiltered JSON clients that depended on the former `data` envelope should use an explicit legacy `type=articles` query. V1 is unchanged.
4. Production-specific /feed article links and /exports Terminal links replace sandbox /briefing and /data-export Terminal paths so generated links work here.
5. Source defects fixed during transfer: RSS intrinsic-width overflow, version-switch scroll reset caused by dropping router history state, recreated Terminal wrappers resetting child state, and response pagination dropping rows without full rewrites. Scoped light theme enforces the explicitly requested black-and-white treatment.

## Release gate
Nothing published automatically. After approval and production deployment, repeat real keyed request, filtered Signals pagination and JSON/CSV/RSS/Markdown downloads at https://canton.w3ai.io/api-docs. Current checks are preview checks against production data, not post-deployment checks. Temporary verification keys are revoked at completion.
