import { createServerFn } from "@tanstack/react-start";
import { gatewayFetch, type PaddleEnv } from "@/lib/paddle.server";
import { GENESIS_PRICE_ID, genesisSoldOut } from "@/research/genesis";

const asEnv = (e: unknown): PaddleEnv => (e === "live" ? "live" : "sandbox");

// Resolves the Genesis price and refuses once the 1,000 pass cap is reached.
export const resolveGenesisPrice = createServerFn({ method: "POST" })
  .inputValidator((data: { environment: PaddleEnv }) => ({ environment: asEnv(data?.environment) }))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: sold, error } = await supabaseAdmin.rpc("genesis_passes_sold", { check_env: data.environment });
    if (error) throw new Error("Could not check availability");
    if (genesisSoldOut(Number(sold ?? 0))) throw new Error("Genesis passes are sold out");
    const res = await gatewayFetch(data.environment, `/prices?external_id=${encodeURIComponent(GENESIS_PRICE_ID)}`);
    const json = await res.json();
    if (!json.data?.length) throw new Error("Price not found");
    return json.data[0].id as string;
  });
