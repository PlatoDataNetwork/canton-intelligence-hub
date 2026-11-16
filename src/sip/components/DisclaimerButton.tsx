// @ts-nocheck — imported SIP code, kept close to the source project.
import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/sip/components/ui/dialog";
import { Button } from "@/sip/components/ui/button";
import { ScrollArea } from "@/sip/components/ui/scroll-area";
import { ShieldAlert, FileWarning, ScrollText } from "lucide-react";

interface DisclaimerButtonProps {
  /** When true, render only the dialog and let parent control the trigger via `open`. */
  hideTrigger?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

const DisclaimerButton = ({ hideTrigger, open: openProp, onOpenChange }: DisclaimerButtonProps) => {
  const [internalOpen, setInternalOpen] = useState(false);
  const isControlled = openProp !== undefined;
  const open = isControlled ? openProp : internalOpen;
  const setOpen = (next: boolean) => {
    if (!isControlled) setInternalOpen(next);
    onOpenChange?.(next);
  };

  return (
    <>
      {!hideTrigger && (
        <button
          onClick={() => setOpen(true)}
          className="flex items-center justify-center w-8 h-8 rounded-lg border border-border bg-muted/50 hover:bg-muted text-foreground transition-colors"
          title="Disclaimer"
          aria-label="Disclaimer"
        >
          <ScrollText className="w-4 h-4 text-foreground" />
        </button>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-md bg-primary/10 text-primary">
                <ShieldAlert className="h-5 w-5" />
              </div>
              <DialogTitle className="text-2xl">Disclaimer</DialogTitle>
            </div>
            <DialogDescription>
              Full legal disclaimer for the Saylor Index Protocol.
            </DialogDescription>
          </DialogHeader>

          <ScrollArea className="max-h-[60vh] pr-4 rounded-md border border-border p-4 text-sm text-muted-foreground leading-relaxed">
            <p className="mb-3">
              This website and all its hosted content and applications are for{" "}
              <strong className="text-foreground">informational purposes only</strong>.
              They do not constitute investment, legal, tax, or financial advice, nor an offer
              or solicitation to buy or sell any securities, tokens, or financial instruments.
            </p>
            <p className="mb-3">
              Cryptocurrencies and digital assets involve significant risk, including the
              potential loss of principal. Forward-looking statements regarding $SIP, the
              Saylor Index, and roadmap milestones are subject to change and are not
              guarantees of future performance.
            </p>
            <p className="mb-3">
              All references to "Saylor" are{" "}
              <strong className="text-foreground">memetic and cultural</strong>, and do not
              imply endorsement, affiliation, or partnership with Michael Saylor,
              Strategy, or any related entity. The "Saylor 2028" content is a
              cultural/memetic project and is not a political campaign or endorsement of
              any candidate.
            </p>
            <p className="mb-3">
              Analyst data, charts, sentiment scores, and AI-generated research are
              aggregated from third-party sources and AI models. They may be inaccurate,
              delayed, or incomplete and must not be relied on as the sole basis for any
              financial decision.
            </p>
            <p className="mb-3">
              $SIP may not be available in your jurisdiction. It is your responsibility to
              ensure compliance with all applicable local laws and regulations before
              interacting with the protocol, connecting a wallet, or transacting in any way.
            </p>
            <p>
              By using this site you confirm that you have read, understood, and accept this
              Disclaimer in full, and agree that you are solely responsible for your
              own due diligence and decisions.
            </p>
          </ScrollArea>

          <DialogFooter>
            <Button onClick={() => setOpen(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default DisclaimerButton;
