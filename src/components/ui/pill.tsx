import * as React from "react";
import { Button, type ButtonProps } from "./button";
import { cn } from "@/lib/utils";

export interface PillProps extends ButtonProps { active?: boolean }
export const Pill = React.forwardRef<HTMLButtonElement, PillProps>(({ active = false, className, ...props }, ref) => (
  <Button ref={ref} variant="ghost" aria-pressed={active} className={cn("cip-pill h-8", className)} {...props} />
));
Pill.displayName = "Pill";