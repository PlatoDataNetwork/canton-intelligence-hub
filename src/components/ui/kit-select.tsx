import * as React from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./select";
import { cn } from "@/lib/utils";

// Drop-in replacement for a native <select> with <option> children, rendered with the shared
// controls-kit Select. Handlers keep receiving `e.target.value`, so existing logic is unchanged.
const EMPTY = "__cip_empty__";
type Opt = { value: string; label: React.ReactNode; disabled: boolean };

function collect(children: React.ReactNode, out: Opt[] = []): Opt[] {
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return;
    const p = child.props as { value?: unknown; children?: React.ReactNode; disabled?: boolean };
    if (child.type === "option") {
      const text = React.Children.toArray(p.children).join("");
      out.push({ value: p.value != null ? String(p.value) : text, label: p.children, disabled: !!p.disabled });
    } else if (child.type === React.Fragment || child.type === "optgroup") collect(p.children, out);
  });
  return out;
}

type Props = Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "onChange" | "value"> & {
  value?: string | number | readonly string[] | undefined;
  onChange?: (e: { target: { value: string }; currentTarget: { value: string } }) => void;
};

export function KitSelect({ value, defaultValue, onChange, children, className, disabled, id, style, title, ...rest }: Props) {
  const opts = collect(children);
  const enc = (v: string) => (v === "" ? EMPTY : v);
  const current = value != null ? String(value) : defaultValue != null ? String(defaultValue) : opts[0]?.value ?? "";
  const label = rest["aria-label"];
  return (
    <Select
      value={enc(current)}
      disabled={!!disabled}
      onValueChange={(v) => { const real = v === EMPTY ? "" : v; onChange?.({ target: { value: real }, currentTarget: { value: real } }); }}
    >
      <SelectTrigger
        className={cn("cip-kit-select h-9 w-auto min-w-[9rem]", className)}
        {...(id ? { id } : {})}
        {...(style ? { style } : {})}
        {...(title ? { title } : {})}
        {...(label ? { "aria-label": label } : {})}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {opts.map((o) => (
          <SelectItem key={o.value} value={enc(o.value)} disabled={o.disabled}>{o.label}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
