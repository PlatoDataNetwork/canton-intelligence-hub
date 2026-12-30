/** Stored CRM text is written by any member, so a link is only made for http, https and mailto addresses. */
export function safeLink(value: string | null | undefined): string | null {
  // eslint-disable-next-line no-control-regex
  const text = (value ?? "").replace(/[\u0000-\u0020\u007f]/g, "");
  if (!text) return null;
  const scheme = /^([a-z][a-z0-9+.-]*):(?!\d+(?:[/?#]|$))/i.exec(text)?.[1]?.toLowerCase();
  if (scheme && !["http", "https", "mailto"].includes(scheme)) return null;
  try {
    const url = new URL(scheme ? text : `https://${text.replace(/^\/+/, "")}`);
    return ["http:", "https:", "mailto:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

/** Images load from the web only. */
export function safeImage(value: string | null | undefined): string | null {
  const url = safeLink(value);
  return url && !url.startsWith("mailto:") ? url : null;
}

/** A mailto link for one plain address; anything carrying extra mail fields is refused. */
export function mailLink(email: string | null | undefined): string | null {
  const text = (email ?? "").trim();
  return /^[^\s@?&#%,;:<>"/\\]+@[^\s@?&#%,;:<>"/\\]+$/.test(text) ? `mailto:${text}` : null;
}
