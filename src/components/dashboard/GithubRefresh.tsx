import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

export function GithubRefresh({ refresh }: { refresh: () => Promise<unknown> }) {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const run = async () => {
    if (busy) return;
    setBusy(true); setStatus("");
    try { await refresh(); setStatus("Latest saved stats loaded."); }
    catch { setStatus("Refresh failed. Previous stats are still shown."); }
    finally { setBusy(false); }
  };
  return <div className="flex flex-wrap items-center gap-3 py-2">
    <Button variant="outline" size="icon" title="Refresh GitHub stats from last pull" aria-label="Refresh GitHub stats" disabled={busy} aria-busy={busy} onClick={() => void run()}><RefreshCw className={busy ? "motion-safe:animate-spin" : ""} /></Button>
    <span className="text-sm text-muted-foreground" role="status">{busy ? "Refreshing…" : status}</span>
  </div>;
}