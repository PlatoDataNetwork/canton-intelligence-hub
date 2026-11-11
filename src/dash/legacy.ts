/* Lossless mapping from the pre-template dashboards' exports into the data contract (1.3.0). COPR and the
   SNES rebuild already use the contract's collection names; QUCY's artifact export does not, and a few
   fields are stored in tool-specific shapes. This renames and restructures, never drops:
   src/test/contract-loss.test.ts checks every key path, and every value per document, on the real
   snapshots.

   Any dataset
     geo.engines as keys + per_engine  → engines rows { name, key, score, named, total, rate, … }
     geo.prompts                       → branded flag from type when missing (type is the intent)
     geo.sentiment as a number         → sentimentScore; sentiment_label → sentiment
     actions.impact / status           → lowercase
   QUCY export
     prices (one doc per symbol-year, columns d/o/h/l/c/v) → market, one doc per symbol (id = lowercase
                                         symbol), rows zipped by date; each source doc kept in merged[]
     market "status" (live quote)      → market[<self>].quote (needs opts.self, the company's ticker)
     releases                          → intel_events, type "pr"; keeps era / cat / day0
     capevents                         → intel_events, type from kind; session (a date) → day0;
                                         detail → note
     capstructure                      → intel "meta": sharesBasic, options, warrants, supply, atm,
                                         financials (currency USD), float + floatAsOf (floatSrc says the
                                         date comes only from the key name float_may21)
     shortvol                          → intel "meta".shortVolume[] + shortVolumeSrc
     social "stocktwits-daily"         → social "stocktwits".daily[]; one watcher count → watchers[]
     exportedFrom / exportedAt         → intel "meta" */
import type { Data } from "./types";

type Doc = Record<string, unknown> & { id: string };
export type Trace = Map<string, string>; // "collection/id" of a raw doc → "collection/id" it went into

const iso = (d: Date) => d.toISOString().slice(0, 10);
const isDate = (v: unknown) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v);

/** Capital-market event kinds (QUCY capevents.kind) → event-study types (kinds.ts ITYPES). */
const KIND_TYPE: Record<string, string> = {
  offering: "financing",
  financing: "financing",
  shelf: "financing",
  insider: "filing",
  listing: "governance",
  governance: "governance",
  corporate: "pr",
};

/** Engine keys as people read them. */
const ENGINE: Record<string, string> = {
  gpt: "ChatGPT",
  chatgpt: "ChatGPT",
  perplexity: "Perplexity",
  gemini: "Gemini",
  anthropic: "Claude",
  claude: "Claude",
  google_ai_overview: "Google AI Overview",
};

/** The latest month-day on or before `asof`, e.g. ("06-30", "2026-10-07") → "2026-06-30". */
function lastBefore(md: string, asof: unknown) {
  const ref = isDate(asof) ? new Date(String(asof).slice(0, 10) + "T00:00:00Z") : new Date();
  let y = ref.getUTCFullYear();
  if (`${y}-${md}` > iso(ref)) y--;
  return `${y}-${md}`;
}

export function fromLegacy(
  raw: Record<string, unknown>,
  opts: { self?: string } = {},
): Partial<Data> & Record<string, unknown> {
  return fromLegacyTraced(raw, opts).data;
}

export function fromLegacyTraced(
  raw: Record<string, unknown>,
  opts: { self?: string } = {},
): { data: Partial<Data> & Record<string, unknown>; trace: Trace } {
  const out: Record<string, Doc[]> = {};
  const trace: Trace = new Map();
  const scalars: Record<string, unknown> = {};
  const add = (c: string, d: Doc, from: string) => {
    (out[c] ||= []).push(d);
    trace.set(from, `${c}/${d.id}`);
  };
  const find = (c: string, id: string) => (out[c] || []).find((d) => d.id === id);

  // Pass 1: copy every collection, renamed, with the per-document fixes.
  for (const [name, val] of Object.entries(raw)) {
    if (!Array.isArray(val)) {
      scalars[name] = val;
      continue;
    }
    for (const d0 of val as Doc[]) {
      const d: Doc = structuredClone(d0);
      const from = `${name}/${d0.id}`;
      if (name === "prices" || name === "capstructure" || name === "shortvol") continue; // pass 2
      if (name === "market" && d["rows"] === undefined && d["price"] !== undefined) continue; // pass 2
      if (name === "social" && Array.isArray(d["msgs"])) continue; // pass 2
      if (name === "releases") {
        d["type"] ??= "pr";
        add("intel_events", d, from);
        continue;
      }
      if (name === "capevents") {
        d["type"] ??= KIND_TYPE[String(d["kind"])] ?? "pr";
        if (isDate(d["session"])) {
          d["day0"] ??= d["session"];
          delete d["session"];
        }
        if (d["detail"] !== undefined && d["note"] === undefined) {
          d["note"] = d["detail"];
          delete d["detail"];
        }
        add("intel_events", d, from);
        continue;
      }
      if (name === "geo") geoRows(d);
      if (name === "actions") {
        if (typeof d["impact"] === "string") d["impact"] = d["impact"].toLowerCase();
        if (typeof d["status"] === "string") d["status"] = d["status"].toLowerCase();
      }
      add(name, d, from);
    }
  }

  // Pass 2a: columnar prices → one row series per symbol.
  const prices = (raw["prices"] as Doc[] | undefined) || [];
  const bySym = new Map<string, Doc[]>();
  for (const p of prices) {
    const sym = String(p["symbol"] ?? p.id.split("-")[0]);
    (bySym.get(sym) || bySym.set(sym, []).get(sym)!).push(p);
  }
  for (const [sym, docs] of bySym) {
    const rows = new Map<string, unknown[]>();
    for (const p of docs) {
      const d = p["d"] as string[];
      d.forEach((day, i) =>
        rows.set(day, [
          day,
          (p["o"] as number[])[i],
          (p["h"] as number[])[i],
          (p["l"] as number[])[i],
          (p["c"] as number[])[i],
          (p["v"] as number[])[i],
        ]),
      );
    }
    const ups = docs.map((p) => p["updated"]).filter(Boolean) as string[];
    const target: Doc = {
      id: sym.toLowerCase(),
      symbol: sym,
      ...(opts.self && sym.toUpperCase() === opts.self.toUpperCase() ? { role: "self" } : {}),
      rows: [...rows.keys()].sort().map((k) => rows.get(k)!),
      ...(ups.length ? { updated: ups.sort().at(-1) } : {}),
      merged: docs.map((p) => ({
        id: p.id,
        ...(p["year"] !== undefined ? { year: String(p["year"]) } : {}),
        ...(p["updated"] !== undefined ? { updated: p["updated"] } : {}),
        ...(p["source"] !== undefined ? { source: p["source"] } : {}),
      })),
    };
    const srcs = [...new Set(docs.map((p) => p["source"]).filter(Boolean))];
    if (srcs.length) target["source"] = srcs.join("; ");
    out["market"] ||= [];
    out["market"].push(target);
    for (const p of docs) trace.set(`prices/${p.id}`, `market/${target.id}`);
  }

  // Pass 2b: the live-quote doc → the company's own series.
  for (const q of ((raw["market"] as Doc[] | undefined) || []).filter(
    (m) => m["rows"] === undefined && m["price"] !== undefined,
  )) {
    const id = (opts.self || "").toLowerCase();
    const own = id ? find("market", id) : undefined;
    if (!own) {
      add("market", structuredClone(q), `market/${q.id}`); // no ticker given: left for validation to flag
      continue;
    }
    own["quote"] = {
      price: q["price"],
      mode: q["mode"],
      time: q["refreshed"] ?? q["asof"],
      ...(q["bid"] !== undefined ? { bid: q["bid"] } : {}),
      ...(q["ask"] !== undefined ? { ask: q["ask"] } : {}),
      ...(q["session"] !== undefined ? { session: q["session"] } : {}),
      ...(q["last_trade"] !== undefined ? { lastTrade: q["last_trade"] } : {}),
      ...(q["sources"] !== undefined ? { sources: q["sources"] } : {}),
    };
    if (q["asof"] !== undefined) own["asof"] = q["asof"];
    (own["merged"] as unknown[]).push({
      id: q.id,
      ...(q["updated"] ? { updated: q["updated"] } : {}),
    });
    trace.set(`market/${q.id}`, `market/${own.id}`);
  }

  // Pass 2c: capital structure, short volume and export stamps → one intel "meta" doc.
  const caps = (raw["capstructure"] as Doc[] | undefined) || [];
  const svs = (raw["shortvol"] as Doc[] | undefined) || [];
  if (caps.length || svs.length || Object.keys(scalars).length) {
    let meta = find("intel", "meta");
    if (!meta) add("intel", (meta = { id: "meta" }), "intel/meta");
    const m = meta;
    const mergedList = ((m["merged"] as unknown[]) ||= []);
    for (const c of caps) {
      trace.set(`capstructure/${c.id}`, "intel/meta");
      mergedList.push({ id: c.id, ...(c["updated"] ? { updated: c["updated"] } : {}) });
      const n = (k: string) => (typeof c[k] === "number" ? (c[k] as number) : undefined);
      if (c["asof"] !== undefined) m["asof"] ??= c["asof"];
      if (n("outstanding") != null) {
        m["sharesBasic"] ??= n("outstanding");
        if (c["source"] !== undefined) m["sharesBasicSrc"] ??= c["source"];
      }
      if (n("options") != null)
        m["options"] ??= [[n("options_strike") ?? 0, n("options")]].filter((x) => x[1] != null);
      if (n("warrants") != null) m["warrants"] ??= [[n("warrant_strike") ?? 0, n("warrants")]];
      const supply = ((m["supply"] as unknown[]) ||= []);
      const holder = c["holder_preferred"];
      if (n("seriesD_conv") != null)
        supply.push({
          label: "Series D preferred, as converted",
          shares: n("seriesD_conv"),
          ...(holder ? { holder } : {}),
        });
      if (n("seriesE_conv") != null)
        supply.push({
          label: "Series E preferred, as converted",
          shares: n("seriesE_conv"),
          ...(holder ? { holder } : {}),
        });
      if (n("plan_reserve") != null)
        supply.push({ label: "Equity plan reserve", shares: n("plan_reserve") });
      if (c["atm_agent"] !== undefined || n("atm_cap_usd") != null)
        m["atm"] = {
          ...(c["atm_agent"] !== undefined ? { agent: c["atm_agent"] } : {}),
          ...(n("atm_fee") != null ? { fee: n("atm_fee") } : {}),
          ...(n("atm_cap_usd") != null ? { capUsd: n("atm_cap_usd") } : {}),
          ...(n("atm_assumed_px") != null ? { assumedPx: n("atm_assumed_px") } : {}),
          ...(n("atm_assumed_shares") != null ? { assumedShares: n("atm_assumed_shares") } : {}),
        };
      const cashAsOf = n("cash_jun30") != null ? lastBefore("06-30", c["asof"]) : undefined;
      m["financials"] = {
        ...(n("cash_jun30") != null ? { cash: n("cash_jun30"), cashAsOf } : {}),
        ...(n("net_loss_h1") != null ? { netLoss: n("net_loss_h1") } : {}),
        ...(n("revenue_h1") != null ? { revenue: n("revenue_h1") } : {}),
        ...(n("net_loss_h1") != null || n("revenue_h1") != null
          ? { period: `H1 ${(cashAsOf || lastBefore("06-30", c["asof"])).slice(0, 4)}` }
          : {}),
        ...(n("acc_deficit") != null ? { accDeficit: n("acc_deficit") } : {}),
        ...(n("ntbv_ps_proforma") != null
          ? { ntbvPs: n("ntbv_ps_proforma"), ntbvPsBasis: "pro forma" }
          : {}),
        ...(c["source"] !== undefined ? { source: c["source"] } : {}),
        ...(isDate(c["asof"]) ? { asOf: String(c["asof"]).slice(0, 10) } : {}),
        currency: "USD",
      };
      if (n("float_may21") != null) {
        m["float"] ??= n("float_may21");
        // Only the key name dates it: say so, never present it as a sourced date.
        m["floatAsOf"] ??= lastBefore("05-21", c["asof"]);
        m["floatSrc"] ??=
          "As of May 21 (date from the source field name float_may21; year from the doc's asof; filing not recorded)";
      }
    }
    for (const sv of svs) {
      trace.set(`shortvol/${sv.id}`, "intel/meta");
      mergedList.push({ id: sv.id, ...(sv["updated"] ? { updated: sv["updated"] } : {}) });
      const d = (sv["d"] as string[]) || [];
      const prev = ((m["shortVolume"] as unknown[]) ||= []);
      d.forEach((day, i) =>
        prev.push({
          date: day,
          short: (sv["short"] as number[])[i],
          total: (sv["total"] as number[])[i],
        }),
      );
      if (sv["source"] !== undefined) m["shortVolumeSrc"] ??= sv["source"];
    }
    for (const [k, v] of Object.entries(scalars)) m[k] ??= v;
    if (!mergedList.length) delete m["merged"];
    if (!(m["supply"] as unknown[] | undefined)?.length) delete m["supply"];
  }

  // Pass 2d: daily StockTwits counts → social "stocktwits".daily[].
  for (const s of ((raw["social"] as Doc[] | undefined) || []).filter((x) =>
    Array.isArray(x["msgs"]),
  )) {
    let st = find("social", "stocktwits");
    if (!st) add("social", (st = { id: "stocktwits" }), `social/${s.id}`);
    else trace.set(`social/${s.id}`, "social/stocktwits");
    const t = st;
    const d = s["d"] as string[];
    const col = (k: string, i: number) => (s[k] as number[] | undefined)?.[i];
    t["daily"] = d.map((day, i) => ({
      date: day,
      msgs: col("msgs", i),
      ...(col("users", i) !== undefined ? { users: col("users", i) } : {}),
      ...(col("bull", i) !== undefined ? { bull: col("bull", i) } : {}),
      ...(col("bear", i) !== undefined ? { bear: col("bear", i) } : {}),
    }));
    if (typeof s["watchers"] === "number")
      ((t["watchers"] as unknown[]) ||= []).push({
        date: s["watchers_date"] ?? s["updated"],
        value: s["watchers"],
      });
    if (s["source"] !== undefined) t["source"] ??= s["source"];
    ((t["merged"] as unknown[]) ||= []).push({
      id: s.id,
      ...(s["updated"] ? { updated: s["updated"] } : {}),
    });
  }
  // Raw docs that were copied in pass 1 under their own collection/id are traced already.
  return { data: out as Partial<Data> & Record<string, unknown>, trace };
}

/** Engine keys + per_engine numbers → engine rows; branded flag; numeric sentiment → sentimentScore. */
function geoRows(g: Doc) {
  const prompts = (g["prompts"] as Doc[] | undefined) || [];
  for (const p of prompts) {
    // Data written for 1.3.0's first draft held the brand split in type; keep it as the flag.
    if (p["type"] === "unbranded") {
      p["branded"] ??= false;
      p["type"] = (p["intent"] as string | undefined) ?? "general";
      delete p["intent"];
    }
    if (p["intent"] !== undefined) {
      p["type"] = p["intent"];
      delete p["intent"];
    }
    if (p["branded"] === undefined) p["branded"] = p["type"] === "branded";
  }
  if (typeof g["sentiment"] === "number") {
    g["sentimentScore"] = g["sentiment"];
    delete g["sentiment"];
    if (g["sentiment_label"] !== undefined) {
      g["sentiment"] = g["sentiment_label"];
      delete g["sentiment_label"];
    }
  }
  const eng = g["engines"] as unknown[] | undefined;
  if (!Array.isArray(eng) || !eng.every((e) => typeof e === "string")) return;
  const per = (g["per_engine"] as Record<string, Record<string, number>> | undefined) || {};
  g["engines"] = (eng as string[]).map((key, i) => {
    const pe = per[key] || {};
    const named = prompts.filter((p) => (p["hit"] as boolean[] | undefined)?.[i]).length;
    return {
      name: ENGINE[key] ?? key,
      key,
      score: pe["score"] ?? 0,
      named,
      total: prompts.length,
      ...(pe["rate"] !== undefined ? { rate: pe["rate"] } : {}),
      ...(pe["mention_rate"] !== undefined ? { rate: pe["mention_rate"] } : {}),
      ...(pe["mentioned"] !== undefined ? { mentioned: pe["mentioned"] } : {}),
      ...(pe["cited"] !== undefined ? { cited: pe["cited"] } : {}),
      ...(pe["citations"] !== undefined ? { citations: pe["citations"] } : {}),
      ...(pe["target_citations"] !== undefined ? { target_citations: pe["target_citations"] } : {}),
    };
  });
  delete g["per_engine"];
}
