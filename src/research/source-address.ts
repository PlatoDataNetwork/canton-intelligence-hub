/* One source page, one address: the same page reached with http or https, with or without "www", with a tracking
   query, a #fragment or a trailing slash is the same page. Pure; shared by the article writer and the intel desk. */
export function sourceAddress(url: string): string {
  const raw = String(url ?? "").trim();
  try {
    const u = new URL(raw);
    return (u.hostname.replace(/^www\./i, "") + u.pathname.replace(/\/+$/, "")).toLowerCase();
  } catch { return raw.toLowerCase(); }
}
