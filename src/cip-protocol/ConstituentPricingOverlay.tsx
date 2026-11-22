import { useState, type ReactNode } from "react";
import { PRICED_ASSETS as CANDIDATES } from "@/research/cip-basket";
import { AssetPage } from "@/asset-page/AssetPage";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

/** Keep the constituent tab and scroll position behind the real pricing page. */
export function ConstituentPricingOverlay({ children }: { children: ReactNode }) {
  const [id, setId] = useState<string | null>(null);
  const candidate = CANDIDATES.find((c) => c.id === id);
  return <div onClickCapture={(event) => {
    if (!(event.target instanceof Element)) return;
    const link = event.target.closest<HTMLAnchorElement>("a[href]");
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const url = new URL(link.href, window.location.origin);
    if (url.origin !== window.location.origin || !url.pathname.startsWith("/app/asset/")) return;
    const asset = decodeURIComponent(url.pathname.slice("/app/asset/".length));
    if (!CANDIDATES.some((c) => c.id === asset)) return;
    event.preventDefault(); event.stopPropagation(); setId(asset);
  }}>
    {children}
    <Dialog open={!!candidate} onOpenChange={(open) => { if (!open) setId(null); }}>
      <DialogContent className="ci-dash h-[94dvh] w-[96vw] max-w-7xl! overflow-y-auto bg-[var(--bg)]! text-[var(--ink)]! p-3 pt-12 sm:p-6 sm:pt-12" aria-describedby={undefined}>
        <DialogTitle className="sr-only">{candidate?.name} individual pricing</DialogTitle>
        {candidate && <AssetPage key={candidate.id} id={candidate.id} embedded />}
      </DialogContent>
    </Dialog>
  </div>;
}