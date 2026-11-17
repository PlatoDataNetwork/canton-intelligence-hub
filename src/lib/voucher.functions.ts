import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Voucher amounts run $5–$500 in $5 steps; the cube skews draws so large rewards stay rare. */
export function drawAmount(r: number): number {
  return Math.min(500, Math.max(5, Math.round((5 + 495 * r ** 3) / 5) * 5));
}

async function sign(payload: string): Promise<string> {
  const secret = process.env["VOUCHER_SECRET"];
  if (!secret) throw new Error("Vouchers are not configured.");
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
}

export type Voucher = { code: string; projectId: string; amount: number; exp: number; sig: string };
const payloadOf = (v: Omit<Voucher, "sig">) => `${v.code}|${v.projectId}|${v.amount}|${v.exp}`;

/** Opens a voucher: the amount is drawn and signed on the server so it cannot be edited in the browser. */
export const openVoucher = createServerFn({ method: "POST" })
  .inputValidator((i: { projectId: string }) => z.object({ projectId: z.string().trim().min(1).max(120) }).parse(i))
  .handler(async ({ data }) => {
    const rnd = new Uint32Array(1); crypto.getRandomValues(rnd);
    const v = { code: crypto.randomUUID(), projectId: data.projectId, amount: drawAmount(rnd[0]! / 2 ** 32), exp: Date.now() + 7 * 864e5 };
    return { ...v, sig: await sign(payloadOf(v)) } satisfies Voucher;
  });

const claimSchema = z.object({
  voucher: z.object({ code: z.string().uuid(), projectId: z.string().max(120), amount: z.number().int().min(5).max(500), exp: z.number(), sig: z.string().regex(/^[0-9a-f]{64}$/) }),
  displayName: z.string().trim().max(60).optional(),
  wallet: z.string().trim().regex(/^[A-Za-z0-9:_\-.]{6,200}$/, "Enter a valid wallet or Canton party ID."),
  consent: z.literal(true),
});

export const claimVoucher = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: z.input<typeof claimSchema>) => claimSchema.parse(i))
  .handler(async ({ data, context }) => {
    const v = data.voucher;
    if (v.exp < Date.now()) throw new Error("This voucher has expired. Flip a card to open a new one.");
    if ((await sign(payloadOf(v))) !== v.sig) throw new Error("This voucher could not be verified.");
    const email = (context.claims as { email?: string }).email;
    if (!email) throw new Error("Your account needs a confirmed email.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("cipx_voucher_claims").insert({
      user_id: context.userId, code: v.code, project_id: v.projectId, amount_usd: v.amount,
      display_name: data.displayName || null, email, wallet_address: data.wallet, consent_at: new Date().toISOString(),
    });
    if (error) throw new Error(error.code === "23505" ? "This voucher was already claimed." : "Could not save your claim. Please try again.");
    return { ok: true, amount: v.amount };
  });
