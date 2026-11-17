import type { AnchorHTMLAttributes } from "react";

/** Plain same-origin link so copied CIP pages work inside the /app shell. */
export function CipLink({ to, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { to: string }) {
  return <a href={to} {...rest} />;
}
