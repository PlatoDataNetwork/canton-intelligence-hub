// @ts-nocheck
// SEC EDGAR filings proxy.
// SEC requires a User-Agent header — browsers can't always send it reliably,
// so we proxy from the edge.
//
// GET ?mode=stack|btc-companies|btc-mention&q=...&forms=...&from=0
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

// Saylor / Strategy stack — single CIK covers MSTR + all preferreds (STRC/STRD/STRK/STRF).
const SAYLOR_STACK_CIKS = ["0001050446"];

// Curated BTC-treasury / BTC-native public companies.
const BTC_COMPANIES: { cik: string; ticker: string; name: string }[] = [
  { cik: "0001050446", ticker: "MSTR", name: "Strategy (MicroStrategy)" },
  { cik: "0001507605", ticker: "MARA", name: "MARA Holdings" },
  { cik: "0001167419", ticker: "RIOT", name: "Riot Platforms" },
  { cik: "0000827876", ticker: "CLSK", name: "CleanSpark" },
  { cik: "0001679788", ticker: "COIN", name: "Coinbase Global" },
  { cik: "0001318605", ticker: "TSLA", name: "Tesla" },
  { cik: "0001512673", ticker: "SQ",   name: "Block, Inc." },
  { cik: "0001783879", ticker: "HOOD", name: "Robinhood Markets" },
  { cik: "0000766704", ticker: "SMLR", name: "Semler Scientific" },
  { cik: "0001819516", ticker: "CIFR", name: "Cipher Mining" },
  { cik: "0001821806", ticker: "BITF", name: "Bitfarms" },
  { cik: "0001829126", ticker: "HUT",  name: "Hut 8" },
  { cik: "0001937891", ticker: "IREN", name: "IREN (Iris Energy)" },
];

const UA = "SIP Research filings.sip@w3ai.io";

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

interface EdgarHit {
  _id: string;
  _source: {
    ciks: string[];
    display_names?: string[];
    form?: string;
    file_date?: string;
    adsh?: string;
    file_type?: string;
    file_description?: string;
    items?: string;
  };
}

interface Filing {
  accession: string;
  cik: string;
  company: string;
  form: string;
  filedAt: string;
  description: string;
  url: string;          // index page (all documents)
  primaryUrl: string;   // primary document
  edgarUrl: string;
  primaryDocName: string;
}

function buildFilingUrls(hit: EdgarHit): { url: string; primaryUrl: string; edgarUrl: string; primaryDocName: string } {
  // _id format: "<accession-with-dashes>:<primary-doc-file-name>"
  const [accession, fileName = ""] = hit._id.split(":");
  const accNoDash = accession.replace(/-/g, "");
  const cik = (hit._source.ciks?.[0] ?? "").replace(/^0+/, "") || "0";
  const base = `https://www.sec.gov/Archives/edgar/data/${cik}/${accNoDash}`;
  const url = `${base}/${accession}-index.htm`;
  const primaryUrl = fileName ? `${base}/${fileName}` : url;
  const edgarUrl = `https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=${cik}&type=&dateb=&owner=include&count=40`;
  return { url, primaryUrl, edgarUrl, primaryDocName: fileName };
}


async function searchEdgar(params: URLSearchParams): Promise<Filing[]> {
  const upstream = `https://efts.sec.gov/LATEST/search-index?${params.toString()}`;
  const res = await fetch(upstream, {
    headers: { "User-Agent": UA, "Accept": "application/json" },
  });
  if (!res.ok) {
    throw new Error(`EDGAR ${res.status}: ${(await res.text()).slice(0, 200)}`);
  }
  const data = await res.json();
  const hits: EdgarHit[] = data?.hits?.hits ?? [];
  return hits.map((h) => {
    const urls = buildFilingUrls(h);
    return {
      accession: h._id.split(":")[0],
      cik: h._source.ciks?.[0] ?? "",
      company: h._source.display_names?.[0] ?? "",
      form: h._source.form ?? "",
      filedAt: h._source.file_date ?? "",
      description: h._source.file_description ?? h._source.items ?? "",
      ...urls,
    };
  });
}


const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "GET") return json({ error: "GET only" }, 405);

  try {
    const u = new URL(req.url);
    const mode = u.searchParams.get("mode") ?? "stack";
    const q = u.searchParams.get("q") ?? "";
    const forms = u.searchParams.get("forms") ?? "";
    const from = u.searchParams.get("from") ?? "0";
    const year = u.searchParams.get("year") ?? "";

    const p = new URLSearchParams();
    if (q) p.set("q", `"${q}"`);
    if (forms) p.set("forms", forms);
    p.set("from", from);
    if (/^\d{4}$/.test(year)) {
      p.set("dateRange", "custom");
      p.set("startdt", `${year}-01-01`);
      p.set("enddt", `${year}-12-31`);
    }


    if (mode === "stack") {
      p.set("ciks", SAYLOR_STACK_CIKS.join(","));
      // Pinpoint a specific Saylor equity by injecting its ticker as a keyword.
      const equity = (u.searchParams.get("equity") ?? "all").toUpperCase();
      const STRAT_TICKERS = ["MSTR", "STRC", "STRD", "STRK", "STRF"];
      if (STRAT_TICKERS.includes(equity)) {
        const base = q ? `${equity} ${q}` : equity;
        p.set("q", `"${base}"`);
      }
      const filings = await searchEdgar(p);
      return json({ mode, equity, filings, companies: BTC_COMPANIES.filter(c => SAYLOR_STACK_CIKS.includes(c.cik)) });
    }


    if (mode === "btc-companies") {
      p.set("ciks", BTC_COMPANIES.map((c) => c.cik).join(","));
      const filings = await searchEdgar(p);
      return json({ mode, filings, companies: BTC_COMPANIES });
    }

    if (mode === "btc-mention") {
      const keyword = q ? `bitcoin ${q}` : "bitcoin";
      p.set("q", `"${keyword}"`);
      const filings = await searchEdgar(p);
      return json({ mode, filings, keyword });
    }

    if (mode === "sip") {
      // Full-text search for filings mentioning the Saylor Index Protocol.
      const keyword = q ? `Saylor Index Protocol ${q}` : "Saylor Index Protocol";
      p.set("q", `"${keyword}"`);
      const filings = await searchEdgar(p);
      return json({ mode, filings, keyword });
    }


    return json({ error: "unknown mode" }, 400);
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "unknown" }, 500);
  }
};
export default handler;
