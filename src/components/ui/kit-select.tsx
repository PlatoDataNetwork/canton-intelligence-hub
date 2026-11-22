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
  const [q, setQ] = React.useState("");
  const searchRef = React.useRef<HTMLInputElement>(null);
  const text = (o: Opt) => React.Children.toArray(o.label).join("").toLowerCase();
  const shown = q ? opts.filter((o) => text(o).includes(q.toLowerCase())) : opts;
  return (
    <Select
      onOpenChange={(o) => { if (!o) setQ(""); else setTimeout(() => searchRef.current?.focus(), 30); }}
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
        <div className="cip-search-field mx-1 mb-1" onKeyDown={(e) => e.stopPropagation()}>
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5" /><path d="m13 13 4 4" /></svg>
          <input ref={searchRef} type="search" value={q} autoComplete="off" placeholder="Search options…" aria-label="Search options"
            onChange={(e) => { setQ(e.target.value); requestAnimationFrame(() => searchRef.current?.focus()); }} onPointerDown={(e) => e.stopPropagation()} />
        </div>
        {shown.length === 0 && <div className="cip-native-empty">No matching options</div>}
        {/* keep the selected item mounted so the trigger label stays correct while filtering */}
        {opts.filter((o) => !shown.includes(o) && enc(o.value) === enc(current)).map((o) => (
          <SelectItem key={o.value} value={enc(o.value)} className="hidden">{o.label}</SelectItem>
        ))}
        {shown.map((o) => (
          <SelectItem key={o.value} value={enc(o.value)} disabled={o.disabled}>{o.label}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
