import { authenticate } from "./guard";

/** Export requests share authentication but do not consume standard-request quotas. */
export async function exportAccess(request: Request): Promise<Response | null> {
  const result = await authenticate(request, false);
  return result.ok ? null : result.res;
}
