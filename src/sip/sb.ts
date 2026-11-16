// Project database client, with `functions.invoke` routed to this app's own SIP service endpoint.
import { supabase as base } from "@/integrations/supabase/client";

async function invoke(name: string, opts: { body?: unknown; method?: string } = {}) {
  try {
    const res = await fetch(`/api/public/sip/${name}`, {
      method: opts.method ?? "POST",
      headers: { "Content-Type": "application/json" },
      ...(opts.body === undefined ? {} : { body: JSON.stringify(opts.body) }),
    });
    const text = await res.text();
    let data: unknown = text;
    try { data = JSON.parse(text); } catch { /* plain text */ }
    if (!res.ok) return { data: null, error: new Error(typeof data === "object" && data && "error" in data ? String((data as { error: unknown }).error) : `HTTP ${res.status}`) };
    return { data, error: null };
  } catch (e) {
    return { data: null, error: e as Error };
  }
}

export const supabase = new Proxy(base, {
  get(target, prop, recv) {
    if (prop === "functions") return { invoke };
    return Reflect.get(target, prop, recv);
  },
}) as typeof base;
