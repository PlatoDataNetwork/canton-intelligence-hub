import type { ReactNode } from "react";
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet";

/** Controlled presentation only; callers own filtering and URL state. */
export function MobileFilterSheet({ open, onOpenChange, children, title = "Project filters", description = "Filter the existing registry records.", trigger = ".reg-mobile-filter" }: { open: boolean; onOpenChange: (open: boolean) => void; children: ReactNode; title?: string; description?: string; trigger?: string }) {
  return <Sheet open={open} onOpenChange={onOpenChange}><SheetContent side="bottom" className="max-h-[85dvh] overflow-y-auto rounded-t-lg" onCloseAutoFocus={e => { const el = document.querySelector<HTMLElement>(trigger); if (el) { e.preventDefault(); el.focus(); } }}><SheetTitle>{title}</SheetTitle><SheetDescription>{description}</SheetDescription><div className="mt-5 grid gap-4">{children}</div></SheetContent></Sheet>;
}