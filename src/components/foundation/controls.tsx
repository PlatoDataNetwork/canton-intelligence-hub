import { useId, type ReactNode, type ComponentProps } from "react";
import { Grid2X2, List, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";

export function IconButton({ label, children, ...props }: ComponentProps<typeof Button> & { label: string }) {
  return <Tooltip><TooltipTrigger asChild><Button type="button" variant="ghost" size="icon" aria-label={label} {...props}>{children}</Button></TooltipTrigger><TooltipContent>{label}</TooltipContent></Tooltip>;
}
export function SearchInput({ label = "Search", className, ...props }: ComponentProps<typeof Input> & { label?: string }) {
  return <div className={cn("relative min-w-0", className)}><Search className="pointer-events-none absolute left-3 top-3.5 size-4 text-muted-foreground" aria-hidden="true" /><Input type="search" aria-label={label} className="pl-9" {...props} /></div>;
}
export type SelectorOption = { value: string; label: string; disabled?: boolean };
export function FilterControl({ label, value, onValueChange, options }: { label: string; value: string; onValueChange: (value: string) => void; options: SelectorOption[] }) {
  const id = useId();
  return <div className="grid min-w-0 gap-2"><label htmlFor={id} className="text-xs text-muted-foreground">{label}</label><Select value={value} onValueChange={onValueChange}><SelectTrigger id={id} className="h-11 bg-card"><SelectValue /></SelectTrigger><SelectContent>{options.map(o => <SelectItem key={o.value} value={o.value} disabled={o.disabled ?? false}>{o.label}</SelectItem>)}</SelectContent></Select></div>;
}
export function SegmentedSelector({ label, value, onValueChange, options }: { label: string; value: string; onValueChange: (value: string) => void; options: SelectorOption[] }) {
  return <ToggleGroup type="single" aria-label={label} value={value} onValueChange={v => { if (v) onValueChange(v); }} className="inline-flex max-w-full flex-wrap justify-start gap-1 rounded-md border border-border bg-card p-1">{options.map(o => <ToggleGroupItem key={o.value} value={o.value} disabled={o.disabled ?? false} aria-label={o.label} className="min-h-9 px-3 text-xs data-[state=on]:bg-primary data-[state=on]:text-primary-foreground">{o.label}</ToggleGroupItem>)}</ToggleGroup>;
}
export const TimeframeSelector = SegmentedSelector;
export function ViewToggle({ value, onValueChange }: { value: "grid" | "list"; onValueChange: (value: "grid" | "list") => void }) {
  return <ToggleGroup type="single" aria-label="Results view" value={value} onValueChange={v => { if (v === "grid" || v === "list") onValueChange(v); }} className="gap-1 rounded-md border border-border bg-card p-1">{([['grid', Grid2X2], ['list', List]] as const).map(([mode, Icon]) => <ToggleGroupItem key={mode} value={mode} aria-label={`${mode} view`} title={`${mode} view`} className="size-11 data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"><Icon className="size-4" /></ToggleGroupItem>)}</ToggleGroup>;
}
export function Toolbar({ children }: { children: ReactNode }) { return <div className="flex min-w-0 flex-wrap items-center gap-3">{children}</div>; }
