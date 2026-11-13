// Live web tools for the Canton Agent, through the project's Firecrawl key. Read-only; https URLs on public hosts only.

const PRIVATE = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|0\.|\[?::1\]?$)/i;

export function safeUrl(raw: string): URL {
  const u = new URL(raw);
  if (u.protocol !== "https:" || PRIVATE.test(u.hostname) || !u.hostname.includes(".")) throw new Error("Only public https pages can be read.");
  return u;
}

function key() {
  const k = process.env["FIRECRAWL_API_KEY"];
  if (!k) throw new Error("Web access is not configured.");
  return k;
}

export async function searchWeb(query: string) {
  const r = await fetch("https://api.firecrawl.dev/v2/search", {
    method: "POST",
    headers: { Authorization: `Bearer ${key()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query, limit: 6 }),
  });
  if (!r.ok) throw new Error(`Web search failed (HTTP ${r.status})`);
  const j = (await r.json()) as { data?: { web?: { title?: string; url?: string; description?: string }[] } | { title?: string; url?: string; description?: string }[] };
  const list = Array.isArray(j.data) ? j.data : (j.data?.web ?? []);
  return list.slice(0, 6).map((x) => ({ title: x.title ?? "", url: x.url ?? "", snippet: (x.description ?? "").slice(0, 400) }));
}

export async function readWebPage(raw: string) {
  const url = safeUrl(raw).toString();
  const r = await fetch("https://api.firecrawl.dev/v2/scrape", {
    method: "POST",
    headers: { Authorization: `Bearer ${key()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ url, formats: ["markdown"], onlyMainContent: true }),
  });
  if (!r.ok) throw new Error(`Page read failed (HTTP ${r.status})`);
  const j = (await r.json()) as { data?: { markdown?: string; metadata?: { title?: string } } };
  const text = j.data?.markdown ?? "";
  return { url, title: j.data?.metadata?.title ?? "", text: text.slice(0, 14000), truncated: text.length > 14000 };
}
