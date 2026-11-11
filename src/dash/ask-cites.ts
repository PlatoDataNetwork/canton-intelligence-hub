/* Citations in Ask answers: [collection/id] or [market/<series>@YYYY-MM-DD]. Resolved against the data
   the page has loaded, so a source line is only shown for a record that actually exists. */
import type { Data } from "./types";

export const CITE_RE = /\[((?:market|intel_events|events|timeline)\/[A-Za-z0-9_.:-]+(?:@\d{4}-\d{2}-\d{2})?)\]/g;

export type Cite = { token: string; label: string; detail: string; url: string | null; found: boolean };

/** Replaces every citation token with a numbered marker and returns the ordered, de-duplicated list. */
export function numberCites(text: string) {
  const order: string[] = [];
  const out = text.replace(CITE_RE, (_, token: string) => {
    let n = order.indexOf(token);
    if (n < 0) n = order.push(token) - 1;
    return `\\[${n + 1}\\]`;
  });
  return { text: out, tokens: order };
}

const fmt = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 2 });

export function resolveCite(data: Data, token: string): Cite {
  const [path = "", date] = token.split("@");
  const [collection = "", id = ""] = path.split("/");
  const list = (data[collection as keyof Data] ?? []) as unknown as Record<string, unknown>[];
  const rec = list.find((r) => String(r["id"]) === id);
  if (!rec) return { token, label: token, detail: "Record not found in the loaded data.", url: null, found: false };
  if (collection === "market") {
    const sym = String(rec["symbol"] ?? id);
    const source = String(rec["source"] ?? "");
    if (date) {
      const bar = ((rec["rows"] ?? []) as [string, number, number, number, number, number][]).find((r) => r[0] === date);
      if (!bar) return { token, label: `${sym} · ${date}`, detail: "No daily bar for that date in the loaded data.", url: null, found: false };
      return {
        token,
        label: `${sym} daily bar · ${date}`,
        detail: `Open ${fmt(bar[1])} · high ${fmt(bar[2])} · low ${fmt(bar[3])} · close ${fmt(bar[4])} · volume ${fmt(bar[5])}. ${source}`,
        url: null,
        found: true,
      };
    }
    return { token, label: `${sym} price series`, detail: source, url: null, found: true };
  }
  const when = String(rec["date"] ?? rec["start"] ?? "");
  return {
    token,
    label: `${String(rec["title"] ?? rec["name"] ?? id)}${when ? ` · ${when}` : ""}`,
    detail: String(rec["note"] ?? rec["detail"] ?? collection),
    url: typeof rec["url"] === "string" ? (rec["url"] as string) : null,
    found: true,
  };
}
