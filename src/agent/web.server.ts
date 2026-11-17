// Live web tools for the Canton Agent, through the project's Firecrawl key. Read-only; https URLs on public hosts only.

const PRIVATE = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|0\.|\[?::1\]?$)/i;

export function safeUrl(raw: string): URL {
  const u = new URL(raw);
  if (u.protocol !== "https:" || PRIVATE.test(u.hostname) || !u.hostname.includes(".")) throw new Error("Only public https pages can be read.");
  return u;
}

// External web search/reading is switched off; the Agent answers from stored data only.
export async function searchWeb(_query: string): Promise<{ title: string; url: string; snippet: string }[]> {
  return [];
}

export async function readWebPage(raw: string) {
  const url = safeUrl(raw).toString();
  return { url, title: "", text: "", truncated: false };
}
