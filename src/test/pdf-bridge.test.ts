import { describe, expect, it, vi } from "vitest";

vi.mock("@/research/github-snapshot", () => ({ loadGithubSnapshot: vi.fn(), applyGithubSnapshot: vi.fn() }));
vi.mock("@/lib/feed-refresh", () => ({ startFeedRefresh: vi.fn() }));
vi.mock("@/lib/pdf-export", () => ({ exportDoc: vi.fn(), exportDeck: vi.fn() }));

import * as pdfExport from "@/lib/pdf-export";
import { installBridge } from "@/components/dashboard/legacy-host";

describe("Dashboard PDF bridge", () => {
  it("reuses the already loaded exporter on every download", async () => {
    installBridge({ push: vi.fn(), replace: vi.fn() });
    const load = (window as Window & { CantonPdfExport?: () => Promise<typeof pdfExport> }).CantonPdfExport;
    if (!load) throw new Error("Missing PDF bridge");
    expect(await load()).toBe(pdfExport);
    expect(await load()).toBe(pdfExport);
  });
});