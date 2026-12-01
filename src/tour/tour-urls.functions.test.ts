import { beforeEach, describe, expect, it, vi } from "vitest";
import SHOTS from "./tour-manifest.json";

const { sign, bucket } = vi.hoisted(() => ({ sign: vi.fn(), bucket: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => ({ handler: (handler: () => Promise<unknown>) => handler }),
}));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: { storage: { from: bucket } },
}));

import { getTourUrls } from "./tour-urls.functions";

describe("public tour viewing", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    bucket.mockReturnValue({ createSignedUrls: sign });
  });

  it("provides tour image links without a password, restricted to the tour manifest", async () => {
    const first = SHOTS[0];
    if (!first) throw new Error("Tour must contain screenshots");
    const path = first.src.replace(/^\/tour\//, "");
    sign.mockResolvedValue({ data: [{ path, signedUrl: "https://example.com/signed-tour-image" }], error: null });
    const result = await getTourUrls();
    expect(result).toEqual({ ok: true, urls: { [first.src]: "https://example.com/signed-tour-image" } });
    expect(bucket).toHaveBeenCalledWith("tour");
    expect(sign).toHaveBeenCalledWith(
      SHOTS.flatMap((shot) => [shot.src, shot.thumb]).map((src) => src.replace(/^\/tour\//, "")),
      14400,
    );
  });

  it("does not return image links if storage signing fails", async () => {
    sign.mockResolvedValue({ data: null, error: { message: "Unavailable" } });
    await expect(getTourUrls()).rejects.toThrow("Tour images are unavailable right now.");
  });
});