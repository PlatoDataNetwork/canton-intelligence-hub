/* Static preview: the same dashboard as src/routes/index.tsx, as a plain single-page build for GitHub
   Pages (npm run build:pages → dist-pages/). Styles load in the same order as the app: styles.css, then
   dash.css. Lovable Cloud is not connected here, so the page shows the bundled snapshot. */
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import "../src/styles.css";
import "../src/dash/dash.css";
import { Dashboard } from "../src/dash/Dashboard";
import type { Data } from "../src/dash/types";
import config from "../src/dashboard.config";
import content from "../src/dashboard.content";
import snapshot from "../src/dashboard.data.json";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Dashboard config={config} content={content} snapshot={snapshot as unknown as Data} />
  </StrictMode>,
);
