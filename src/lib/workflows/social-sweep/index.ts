import { createWorkflow } from "@lovable.dev/workflows-sdk";

export const socialSweep = createWorkflow({
  id: "social-sweep",
  version: "v1",
  description: "Reads at most one registry company's X timeline each hour and saves the rotating Social Pulse sweep state.",
}).handler(async (ctx) => {
  return ctx.step("read-next-registry-x-account", async () => {
    const { runSocialSweep } = await import("@/social/social-sweep.server");
    return runSocialSweep();
  }, {
    timeout: 120000,
    meta: {
      title: "Sweep next X account",
      description: `Reads the next registry company's public X timeline and saves its posts for Social Pulse.
- Reads at most one account per run, up to the existing daily cap of 25 accounts.
- Requests at most 10 posts for the selected account.
- Skips the read when the daily cap or minimum gap has been reached.
- Advances the rotation after a failed account read instead of retrying it.`,
    },
  });
});
