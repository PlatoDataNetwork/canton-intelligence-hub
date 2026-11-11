// Snapshot of the issuer's EDGAR filing index → src/dashboard.filings.json. Source: data.sec.gov submissions API.
import { writeFileSync } from "node:fs";
const CIK = process.argv[2] || "0001591890";
const UA = { "User-Agent": "Plato Dashboard amjad1503d@aptechgdn.net" };
const get = async (u) => (await fetch(u, { headers: UA })).json();
const sub = await get(`https://data.sec.gov/submissions/CIK${CIK}.json`);
const blocks = [sub.filings.recent];
for (const f of sub.filings.files || []) blocks.push(await get(`https://data.sec.gov/submissions/${f.name}`));
const cik = String(+CIK);
const rows = [];
for (const b of blocks) for (let i = 0; i < b.form.length; i++) {
  const acc = b.accessionNumber[i], a = acc.replace(/-/g, "");
  rows.push({ acc, form: b.form[i], date: b.filingDate[i], period: b.reportDate[i] || null,
    accepted: b.acceptanceDateTime[i], items: b.items[i] ? b.items[i].split(",").filter(Boolean) : [],
    desc: b.primaryDocDescription[i] || "", doc: b.primaryDocument[i] || "", size: b.size[i], xbrl: !!b.isXBRL[i],
    index: `https://www.sec.gov/Archives/edgar/data/${cik}/${a}/${acc}-index.htm`,
    url: b.primaryDocument[i] ? `https://www.sec.gov/Archives/edgar/data/${cik}/${a}/${b.primaryDocument[i]}` : null });
}
rows.sort((x, y) => (x.date < y.date ? 1 : -1));
writeFileSync("src/dashboard.filings.json", JSON.stringify({ cik: CIK, name: sub.name, formerNames: sub.formerNames, retrieved: new Date().toISOString().slice(0, 10), source: `https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=${CIK}`, filings: rows }));
console.log(rows.length, rows[0]);
