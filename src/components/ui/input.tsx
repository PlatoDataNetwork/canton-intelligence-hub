import * as React from "react";
import { Search, Mail, LockKeyhole, Hash, Type, Link, Phone } from "lucide-react";

import { cn } from "@/lib/utils";

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => {
    const isSearch = type === "search" || /\b(search|filter)\b/i.test(`${props.placeholder ?? ""} ${props["aria-label"] ?? ""}`);
    const hasExistingIcon = /\bpl-(9|10|11|12)\b/.test(className ?? "");
    const showIcon = !hasExistingIcon && !["file", "checkbox", "radio", "hidden", "range", "color", "date", "datetime-local", "time"].includes(type ?? "text");
    const Icon = isSearch ? Search : type === "email" ? Mail : type === "password" ? LockKeyhole : type === "number" ? Hash : type === "url" ? Link : type === "tel" ? Phone : Type;
    const field = (
      <input
        type={type}
        className={cn(
          "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-base ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
          className,
          showIcon && "pl-9",
        )}
        ref={ref}
        {...props}
        autoComplete={isSearch ? "off" : props.autoComplete}
      />
    );
    return showIcon ? <span className="cip-input-wrap relative block min-w-0 w-full"><Icon aria-hidden="true" className="cip-field-icon pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />{field}</span> : field;
  },
);
Input.displayName = "Input";

export { Input };
