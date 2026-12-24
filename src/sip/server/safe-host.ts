/* Article links are fetched by our server, so a link must never lead to a private or internal address. The lookup goes
   over HTTPS because the hosting runtimes have no DNS module in common. */
const isPrivateIPv4 = (ip: string): boolean => {
  const p = ip.split(".").map(Number);
  if (p.length !== 4 || p.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
  const [a, b] = p as [number, number, number, number];
  return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31)
    || (a === 192 && (b === 168 || b === 0)) || (a === 100 && b >= 64 && b <= 127) || (a === 198 && (b === 18 || b === 19));
};

// Public IPv6 addresses all start with 2 or 3; everything else is local, mapped or reserved. 2002: and 64:ff9b: can hide an IPv4 one.
const isPrivateIPv6 = (ip: string): boolean => !/^[23][0-9a-f]{3}:/i.test(ip) || /^2002:/i.test(ip);

const RESOLVERS = ["https://cloudflare-dns.com/dns-query", "https://dns.google/resolve"];

async function lookup(host: string, type: "A" | "AAAA"): Promise<string[]> {
  const want = type === "A" ? 1 : 28;
  for (const resolver of RESOLVERS) {
    try {
      const r = await fetch(`${resolver}?name=${encodeURIComponent(host)}&type=${type}`, { headers: { Accept: "application/dns-json" }, signal: AbortSignal.timeout(4_000) });
      if (!r.ok) continue;
      const data = (await r.json()) as { Answer?: { type: number; data: string }[] };
      return (data.Answer ?? []).filter((a) => a.type === want).map((a) => a.data);
    } catch { /* try the next resolver */ }
  }
  throw new Error("address lookup unavailable");
}

export async function assertPublicHost(u: URL): Promise<void> {
  if (u.protocol !== "http:" && u.protocol !== "https:") throw new Error("only http(s) urls are allowed");
  if (u.port && u.port !== "80" && u.port !== "443") throw new Error("blocked port");
  const host = u.hostname.toLowerCase().replace(/\.$/, "");
  if (!host.includes(".") || /(^|\.)(localhost|local|internal|arpa)$/.test(host)) throw new Error("blocked host");
  // Literal addresses are never valid article sources.
  if (/^[\d.]+$/.test(host) || host.includes(":")) throw new Error("blocked ip");
  const [v4, v6] = await Promise.all([lookup(host, "A"), lookup(host, "AAAA")]);
  if (!v4.length && !v6.length) throw new Error("host not resolvable");
  if (v4.some(isPrivateIPv4) || v6.some(isPrivateIPv6)) throw new Error("blocked ip");
}

/** Fetches a page, checking the address again at every redirect. */
export async function fetchPublicPage(start: URL, headers: Record<string, string>): Promise<Response> {
  let url = start;
  const signal = AbortSignal.timeout(10_000);
  for (let hop = 0; hop < 4; hop++) {
    await assertPublicHost(url);
    const r = await fetch(url.toString(), { headers, redirect: "manual", signal });
    const next = r.status >= 300 && r.status < 400 ? r.headers.get("location") : null;
    if (!next) return r;
    url = new URL(next, url);
  }
  throw new Error("too many redirects");
}
