import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { describe, expect, it, vi } from "vitest";

import { routeTree } from "@/routeTree.gen";

import snapshot from "@/dashboard.data.json";

import { Route as Pr } from "../routes/pr.$campaign";

// Switch the aliases off here rather than assume the active dashboard has none (SNES lists both), and use
// the active dataset's own campaign, so the 404 comes from the switch and not from an unknown campaign.
vi.mock("@/dashboard.config", async (orig) => {
  const real = ((await orig()) as { default: Record<string, unknown> }).default;
  return { default: { ...real, aliases: [] } };
});
const known = (snapshot as { campaigns?: { id: string }[] }).campaigns?.[0]?.id ?? "";

// The alias routes exist in every dashboard; config.aliases decides whether they answer (SNES) or 404.
// Both run on the server (no ssr:false), so a disabled alias is a real 404 status, never a soft 404.
describe("alias routes", () => {
  it("are part of the route tree", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    expect(router.matchRoutes("/intelligence").at(-1)?.routeId).toBe("/intelligence");
    expect(router.matchRoutes("/pr/q3prelim").at(-1)?.routeId).toBe("/pr/$campaign");
  });

  it("render on the server, so their status is real", () => {
    expect((Pr.options as { ssr?: unknown }).ssr).toBeUndefined();
  });

  it("answer 404 when the dashboard does not list them, even for a known campaign", () => {
    expect(known, "the active dataset needs at least one campaign").toBeTruthy();
    const run = () =>
      (Pr.options.beforeLoad as unknown as (a: { params: { campaign: string } }) => void)({
        params: { campaign: known },
      });
    expect(run).toThrow();
    try {
      run();
    } catch (e) {
      expect((e as { isNotFound?: boolean }).isNotFound).toBe(true);
    }
  });
});
