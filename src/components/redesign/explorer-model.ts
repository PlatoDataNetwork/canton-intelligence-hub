/* eslint-disable @typescript-eslint/no-explicit-any */
/* Explorer presentation model. Every derivation is a verbatim port of public/canton/explorer.js
   (parity-tested in src/test/explorer-parity.test.ts); the proxy contract is unchanged. */
export const explorerApi = () => (typeof location !== "undefined" && /(^|\.)w3ai\.io$/.test(location.hostname) ? "https://canton-ecosystem-compass.lovable.app" : "") + "/api/public/explorer";
export const n = (v: any) => v == null || v === "" ? "—" : Number(v).toLocaleString("en-US", { maximumFractionDigits: 2 });
export const cc = (v: any) => { const x = Number(v); return !isFinite(x) ? "—" : x >= 1e9 ? (x / 1e9).toFixed(2) + "B" : x >= 1e6 ? (x / 1e6).toFixed(2) + "M" : x >= 1e3 ? (x / 1e3).toFixed(1) + "K" : x.toFixed(2); };
export const short = (s: any) => !s ? "—" : s.length > 22 ? s.slice(0, 10) + "…" + s.slice(-8) : s;
export const ago = (t: any, now = Date.now()) => { const s = Math.max(0, (now - +new Date(t)) / 1000); return s < 60 ? Math.round(s) + "s ago" : s < 3600 ? Math.round(s / 60) + "m ago" : Math.round(s / 3600) + "h ago"; };
export const owner = (a: any) => (a || "").split("::")[0] || "—";

/** Same request as the legacy `get`; also reports the proxy's X-Stale flag (served from its cache after an upstream failure). */
export async function explorerGet(p: string, extra = ""): Promise<{ body: any; stale: boolean; at: string }> {
  // Retry once when the source is busy (429), failing (5xx) or unreachable, so one slow answer doesn't blank the page.
  let r: Response;
  try { r = await fetch(`${explorerApi()}?p=${p}${extra}`); if (r.status === 429 || r.status >= 500) throw r; }
  catch { await new Promise((ok) => setTimeout(ok, 3000)); r = await fetch(`${explorerApi()}?p=${p}${extra}`); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || "Unavailable");
  return { body: j, stale: r.headers?.get?.("X-Stale") === "1", at: new Date().toISOString() };
}

export function statsModel(s: any) {
  const hh = (s.history_tx_14d || []).filter((d: any) => d.tx_count > 0), full = hh.slice(0, -1).length ? hh.slice(0, -1) : hh;
  const avg = full.length ? full.reduce((a: number, d: any) => a + d.tx_count, 0) / full.length : null;
  const half = Math.floor(full.length / 2), a1 = full.slice(0, half), a2 = full.slice(half), m = (x: any[]) => x.reduce((a, d) => a + d.tx_count, 0) / (x.length || 1);
  const tp = a1.length && a2.length ? (m(a2) / m(a1) - 1) * 100 : null;
  return {
    marketCap: s.cc_price ? "$" + cc(s.cc_price * s.total_cc) : "—", transactions: n(s.total_transaction), validators: n(s.total_validator), sv: n(s.total_sv), parties: n(s.total_parties),
    price: s.cc_price ? "$" + s.cc_price : "—", supply: cc(s.total_cc), rewards: cc(s.total_reward) + " CC", featured: n(s.featured_app_count), avg: n(Math.round(avg as number)),
    tp, trend: tp == null ? "—" : `${tp >= 0 ? "▲" : "▼"} ${Math.abs(tp).toFixed(1)}%`, txPerParty: n(Math.round(s.total_transaction / s.total_parties)),
    version: (s.version || "—") + " · mig " + n(s.migration), provider: s.cc_price_provider as string | undefined, hist14: (s.history_tx_14d || []) as { day: string; tx_count: number }[],
  };
}

export const SPANS: [string, string][] = [["30", "30D"], ["60", "60D"], ["90", "90D"], ["365", "1Y"], ["1825", "5Y"]];
export function spanSeries(hist14: any[], hist6m: any[] | null, span: number) {
  const src = span <= 14 || !hist6m ? hist14 : hist6m, h = src.slice(-span), mx = Math.max(1, ...h.map((d: any) => d.tx_count));
  const full = !!hist6m && span > hist6m.length;
  return { h: h as { day: string; tx_count: number }[], mx, fullNote: full ? `full available history (${hist6m!.length} days)` : "" };
}
export const peakDay = (hist6m: any[]) => hist6m.reduce((a, d) => d.tx_count > a.tx_count ? d : a, { tx_count: 0 } as any);

export type Row = { id: string; time: string; a: string; b: string; amt: string; raw: any; fresh?: boolean };
export const norm = (t: string, x: any): Row => t === "transfers"
  ? { id: "f" + x.id, time: x.created_at, a: x.sender_address, b: x.receiver_address, amt: cc(x.amount) + " CC", raw: x }
  : { id: "u" + x.update_id, time: x.record_time, a: x.update_id, b: x.choice || (x.is_cip56 ? "CIP-56 token" : "Ledger update"), amt: x.round ? "Round " + x.round : "Mig " + x.migration_id, raw: x };
/** Legacy poll merge: newest first, de-duplicated by id, capped at 200; only rows after the first load are flagged fresh. */
export function mergeRows(rows: Row[], seen: Set<string>, list: Row[]) {
  const first = !rows.length, out = rows.map((r) => ({ ...r, fresh: false }));
  list.slice().reverse().forEach((r) => { if (!seen.has(r.id)) { seen.add(r.id); out.unshift({ ...r, fresh: !first }); } });
  return out.slice(0, 200);
}
export const filterRows = (rows: Row[], filt: string) => { const f = filt.toLowerCase(); return rows.filter((r) => !f || JSON.stringify(r.raw).toLowerCase().includes(f)); };

export function flowModel(rows: Row[], price: number) {
  const t = rows.map((r) => r.raw).filter((x) => x.amount != null); if (!t.length) return null;
  const vol = t.reduce((a, x) => a + Number(x.amount), 0), big = Math.max(...t.map((x) => Number(x.amount)));
  const span = (+new Date(t[0].created_at) - +new Date(t[t.length - 1].created_at)) / 60000 || 1;
  const recv: Record<string, number> = {}; t.forEach((x) => recv[owner(x.receiver_address)] = (recv[owner(x.receiver_address)] || 0) + Number(x.amount));
  const send = new Set(t.map((x) => x.sender_address)).size;
  const sizes = ([["< 1 CC", 0, 1], ["1–10", 1, 10], ["10–100", 10, 100], ["100–1K", 100, 1e3], ["1K–100K", 1e3, 1e5], ["100K+", 1e5, Infinity]] as [string, number, number][]).map(([k, lo, hi]) => [k, t.filter((x) => x.amount >= lo && x.amount < hi).length] as [string, number]);
  return { count: t.length, minutes: span.toFixed(1), volume: cc(vol) + " CC", avg: cc(vol / t.length), largest: cc(big), perMinute: n(t.length / span), senders: n(send), value: price ? "$" + cc(vol * price) : "—",
    sizes, receivers: Object.entries(recv).sort((a, b) => b[1] - a[1]).slice(0, 6) };
}
export function validatorModel(j: any) {
  const v = j.validators || [], sp: Record<string, number> = {}; v.forEach((x: any) => { const k = owner(x.sponsor); sp[k] = (sp[k] || 0) + 1; });
  const yr: Record<string, number> = {}; v.forEach((x: any) => { const y = (x.created_at || "").slice(0, 7); if (y) yr[y] = (yr[y] || 0) + 1; });
  return { count: j.count, sample: v.length, all: v.length >= j.count, sponsors: Object.entries(sp).sort((a, b) => b[1] - a[1]).slice(0, 7), months: Object.entries(yr).sort().slice(-8) };
}
export function governanceModel(j: any, now = Date.now()) {
  const v = j.vote_requests || [], isOpen = (x: any) => +new Date(x.vote_before) > now;
  return { total: v.length, open: v.filter(isOpen).length, items: v.slice(0, 5).map((x: any) => ({ requester: x.requester || "Unknown", open: isOpen(x), until: (x.vote_before || "").slice(0, 10), body: (x.reason_body || "").slice(0, 180) + ((x.reason_body || "").length > 180 ? "…" : ""), url: x.reason_url || null })) };
}
export const detailEntries = (raw: any) => Object.entries(raw).filter(([, v]) => v !== null && v !== "").map(([k, v]) => [k.replace(/_/g, " "), typeof v === "object" ? JSON.stringify(v, null, 1) : String(v)] as [string, string]);
export function searchResults(j: any) {
  const items = Array.isArray(j) ? j : (j.results || j.items || Object.values(j).find(Array.isArray) || []);
  return items.length ? { list: items.slice(0, 12).map((x: any) => Object.entries(x).filter(([, v]) => v != null && v !== "" && typeof v !== "object").slice(0, 6).map(([k, v]) => [k, String(v)] as [string, string])) }
    : { list: [Object.entries(j).filter(([, v]) => v != null && typeof v !== "object").map(([k, v]) => [k, String(v)] as [string, string])].filter((l) => l.length) };
}
/** Canton Index tile on the Explorer: last vs prior observed level, as in the legacy card. */
export function indexTile(d: any) { const v = d.series[d.series.length - 1], p = d.series[d.series.length - 2]; return v && p ? { level: v.v.toFixed(1), up: v.v >= p.v, change: Math.abs((v.v / p.v - 1) * 100).toFixed(2) + "%" } : null; }
