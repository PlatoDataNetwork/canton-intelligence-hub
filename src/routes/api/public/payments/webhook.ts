import { createFileRoute } from "@tanstack/react-router";
import { verifyWebhook, EventName, type PaddleEnv } from "@/lib/paddle.server";
import { GENESIS_PRICE_ID } from "@/research/genesis";

// Public on purpose: Paddle never sends a session; every request is signature-verified.
async function handleTransactionCompleted(data: any, env: PaddleEnv) {
  const userId = data?.customData?.userId;
  if (!userId) return console.error("Genesis: no userId in customData", data?.id);
  const item = data?.items?.find((i: any) => i?.price?.importMeta?.externalId === GENESIS_PRICE_ID);
  if (!item) return console.log("Transaction without Genesis price", data?.id);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin.from("genesis_passes").upsert(
    {
      user_id: userId,
      paddle_transaction_id: data.id,
      paddle_customer_id: data.customerId ?? null,
      price_id: GENESIS_PRICE_ID,
      environment: env,
      status: "active",
      updated_at: new Date().toISOString(),
    },
    { onConflict: "paddle_transaction_id" },
  );
  if (error) throw error;
}

export const Route = createFileRoute("/api/public/payments/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const env: PaddleEnv = new URL(request.url).searchParams.get("env") === "live" ? "live" : "sandbox";
        try {
          const event = await verifyWebhook(request, env);
          if (event.eventType === EventName.TransactionCompleted) await handleTransactionCompleted(event.data, env);
          else console.log("Unhandled event:", event.eventType);
          return Response.json({ received: true });
        } catch (e) {
          console.error("Webhook error:", e);
          return new Response("Webhook error", { status: 400 });
        }
      },
    },
  },
});
