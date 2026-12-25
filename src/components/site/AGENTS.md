# Video navigation

- The video library uses `/video` and distinct `/video/<id>` routes from the browser-safe video catalog; the shared player resolves each clip to its canonical share address and old `/videos?video=...` links redirect without losing campaign parameters, preventing ambiguous video shares.

# Shared page heading

- `page-head-html.ts` must be reached by calling `installPageHeadHtml()` from a module whose bindings are used, never by a bare side-effect import: `package.json` sets `"sideEffects": false`, so the production build drops bare imports and legacy pages lose the heading's second line.
