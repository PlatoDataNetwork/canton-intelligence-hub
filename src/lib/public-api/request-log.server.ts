import { runInBackground } from "@/lib/server/background";
import { endpointPattern, isLoggedRequest, knownErrorCode } from "./request-log";

/**
 * Notes one V2 API request: time, route pattern, status, error code and duration. The answer is never held back or
 * changed: the write starts after it, gives up after three seconds, and a failure is ignored. Only the host with
 * the privileged key writes, so a request the custom domain passes on is counted once.
 */
export async function recordApiRequest(request: Request, response: Response, startedAt: number): Promise<void> {
  try {
    const pathname = new URL(request.url).pathname;
    if (!isLoggedRequest(request.method, pathname) || !process.env["SUPABASE_SERVICE_ROLE_KEY"]) return;
    const duration = Math.max(0, Math.round(Date.now() - startedAt)), status = response.status;
    const copy = status >= 400 && response.headers.get("content-type")?.includes("json") ? response.clone() : null;
    await runInBackground(async () => {
      try {
        const code = copy ? knownErrorCode(await copy.json().catch(() => null)) : null;
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        await supabaseAdmin.rpc("log_api_request", { _endpoint: endpointPattern(pathname), _status: status, _error_code: code as string, _duration_ms: duration }).abortSignal(AbortSignal.timeout(3000));
      } catch { /* a lost log line is fine; a broken API answer is not */ }
    }, { detach: true });
  } catch { /* recording must never break an answer */ }
}
