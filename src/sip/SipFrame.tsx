import type { ReactNode } from "react";
import { TooltipProvider } from "@/sip/components/ui/tooltip";

/** Wraps an imported SIP page so it keeps its original palette inside the dashboard. */
export function SipFrame({ children }: { children: ReactNode }) {
  return <TooltipProvider><div className="sip-root min-h-full">{children}</div></TooltipProvider>;
}
