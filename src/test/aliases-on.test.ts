import { describe, expect, it, vi } from "vitest";

// A dashboard that lists both aliases (SNES): a known campaign redirects (307 on the server) to the
// #pr-<campaign> hash the dashboard opens; an unknown one is a true 404.
vi.mock("@/dashboard.config", async (orig) => {
  const real = ((await orig()) as { default: Record<string, unknown> }).default;
  return { default: { ...real, aliases: ["intelligence", "pr"] } };
});

// The route checks the ACTIVE snapshot's campaigns, so the test uses the active dataset's own first campaign:
// every dashboard runs this suite against its own data (COPR's only campaign is "cumo12", not "q4").
const snapshot = (await import("@/dashboard.data.json")).default as {
  campaigns?: { id: string }[];
};
const known = snapshot.campaigns?.[0]?.id;

const { Route: Pr } = await import("../routes/pr.$campaign");
const { Route: Intel } = await import("../routes/intelligence");
const call = (r: { options: { beforeLoad?: unknown } }, campaign = known ?? "") => {
  try {
    (r.options.beforeLoad as (a: { params: { campaign: string } }) => void)({
      params: { campaign },
    });
    return null;
  } catch (e) {
    return e as {
      isNotFound?: boolean;
      options?: { hash?: string; to?: string };
      statusCode?: number;
    };
  }
};

describe("aliases switched on", () => {
  it("redirects a known campaign to its #pr- hash", () => {
    expect(known, "the active dataset needs at least one campaign").toBeTruthy();
    const e = call(Pr, known);
    expect(e?.isNotFound).toBeFalsy();
    expect(e?.options?.hash).toBe(`pr-${known}`);
    expect(e?.options?.to).toBe("/");
  });
  it("answers an unknown campaign with 404", () => {
    expect(call(Pr, "no-such-campaign")?.isNotFound).toBe(true);
  });
  it("redirects /intelligence to the Intelligence view", () => {
    expect(call(Intel)?.options?.hash).toBe("intelligence");
  });
});
