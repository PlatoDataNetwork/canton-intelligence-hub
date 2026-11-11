import { Fragment, useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import FILINGS from "@/dashboard.filings.json";
import { ExtLink, Seg } from "./ui";

type Filing = (typeof FILINGS.filings)[number];

/** What each EDGAR form is, in plain words. Source: SEC form descriptions (sec.gov/forms). */
const FORMS: Record<string, string> = {
  "10-K": "Annual report: audited financial statements, business, risks and MD&A.",
  "10-Q": "Quarterly report: unaudited financial statements and MD&A.",
  "8-K": "Current report on a material event (see items).",
  "DEF 14A": "Definitive proxy statement for a shareholder meeting.",
  "DEFA14A": "Additional proxy soliciting material.",
  "PRE 14A": "Preliminary proxy statement.",
  "DEF 14C": "Definitive information statement (action by written consent).",
  "PRE 14C": "Preliminary information statement.",
  "4": "Insider change in beneficial ownership.",
  "3": "Insider initial statement of beneficial ownership.",
  "5": "Insider annual statement of beneficial ownership.",
  "SC 13D": "Activist / control holder report of more than 5% ownership.",
  "SC 13G": "Passive holder report of more than 5% ownership.",
  "SCHEDULE 13D": "Activist / control holder report of more than 5% ownership.",
  "SCHEDULE 13G": "Passive holder report of more than 5% ownership.",
  "S-1": "Registration statement for securities offered to the public.",
  "S-3": "Short-form shelf registration statement.",
  "S-3ASR": "Automatic shelf registration (well-known seasoned issuer).",
  "S-4": "Registration for securities issued in a merger or exchange.",
  "S-8": "Registration of securities for employee benefit plans.",
  "424B1": "Final prospectus.",
  "424B3": "Prospectus supplement.",
  "424B4": "Final prospectus (pricing).",
  "424B5": "Prospectus supplement for a shelf takedown.",
  "FWP": "Free writing prospectus.",
  "CORRESP": "Company correspondence with SEC staff.",
  "UPLOAD": "SEC staff letter to the company.",
  "EFFECT": "SEC notice that a registration statement is effective.",
  "RW": "Request to withdraw a registration statement.",
  "8-A12B": "Registration of a class of securities on an exchange.",
  "ARS": "Annual report to shareholders.",
  "NT 10-K": "Notice of late annual report.",
  "NT 10-Q": "Notice of late quarterly report.",
};
const ITEMS: Record<string, string> = {
  "1.01": "Entry into a material agreement", "1.02": "Termination of a material agreement",
  "2.01": "Acquisition or disposition of assets", "2.02": "Results of operations",
  "2.03": "New direct financial obligation", "3.01": "Listing notice or transfer",
  "3.02": "Unregistered sale of equity", "3.03": "Change to rights of holders",
  "5.02": "Officer or director change", "5.03": "Charter or bylaw amendment",
  "5.07": "Shareholder vote results", "7.01": "Regulation FD disclosure",
  "8.01": "Other events", "9.01": "Financial statements and exhibits",
  "2.05": "Exit or disposal costs", "2.06": "Material impairment", "4.01": "Auditor change",
  "4.02": "Non-reliance on prior financials", "5.01": "Change in control", "5.05": "Code of ethics change",
  "5.08": "Shareholder director nominations", "1.05": "Cybersecurity incident",
};
const base = (f: string) => f.replace(/\/A$/, "").replace(/ POS$/, "");
const CATS: [string, string, (f: string) => boolean][] = [
  ["periodic", "Periodic", (f) => /^(10-K|10-Q|NT 10|ARS)/.test(f)],
  ["current", "8-K", (f) => f.startsWith("8-K")],
  ["proxy", "Proxy", (f) => /14[AC]/.test(f)],
  ["insider", "Insider", (f) => /^[345](\/A)?$/.test(f)],
  ["holders", "13D/13G", (f) => /13[DG]/.test(f)],
  ["offering", "Offerings", (f) => /^(S-|424|FWP|EFFECT|RW|8-A)/.test(f)],
  ["staff", "SEC letters", (f) => /^(CORRESP|UPLOAD)/.test(f)],
];
const catOf = (f: string) => CATS.find((c) => c[2](f))?.[0] || "other";
const describe = (r: Filing) =>
  FORMS[r.form] || FORMS[base(r.form)] || (r.desc && r.desc !== r.form ? r.desc : "EDGAR filing.");
const PAGE = 40;

export function SecFilings() {
  const all = FILINGS.filings as Filing[];
  const [cat, setCat] = useState("all");
  const [year, setYear] = useState("all");
  const [q, setQ] = useState("");
  const [n, setN] = useState(PAGE);
  const [open, setOpen] = useState<string | null>(null);
  const years = useMemo(() => [...new Set(all.map((r) => r.date.slice(0, 4)))], [all]);
  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    all.forEach((r) => (c[catOf(r.form)] = (c[catOf(r.form)] || 0) + 1));
    return c;
  }, [all]);
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return all.filter(
      (r) =>
        (cat === "all" || catOf(r.form) === cat) &&
        (year === "all" || r.date.startsWith(year)) &&
        (!s ||
          [r.form, r.desc, r.acc, r.doc, describe(r), ...r.items.map((i) => `${i} ${ITEMS[i] || ""}`)]
            .join(" ")
            .toLowerCase()
            .includes(s)),
    );
  }, [all, cat, year, q]);
  const latest = (re: RegExp) => all.find((r) => re.test(r.form));
  const k10 = latest(/^10-K$/), q10 = latest(/^10-Q$/), k8 = latest(/^8-K$/);
  const last12 = all.filter((r) => r.date >= new Date(Date.now() - 365 * 864e5).toISOString().slice(0, 10)).length;
  const reset = () => { setN(PAGE); setOpen(null); };

  return (
    <section id="i-sec" aria-labelledby="isec-h">
      <div className="sec-head">
        <div>
          <span className="eyebrow">SEC EDGAR · CIK {FILINGS.cik}</span>
          <h2 id="isec-h">SEC filings</h2>
          <p>
            {`Every filing ${FILINGS.name} has made on EDGAR, including those under its former names (${FILINGS.formerNames.map((f) => f.name).join(", ")}). Snapshot retrieved ${FILINGS.retrieved}; open any row for its description, items and documents.`}
          </p>
        </div>
      </div>
      <div className="kpis">
        <div className="kpi"><span className="s">Total filings</span><span className="v">{all.length}</span><span className="s">since {all[all.length - 1]?.date}</span></div>
        <div className="kpi"><span className="s">Last 12 months</span><span className="v">{last12}</span><span className="s">filings</span></div>
        <div className="kpi"><span className="s">Latest 10-K</span><span className="v" style={{ fontSize: 20 }}>{k10?.date || "—"}</span><span className="s">period {k10?.period || "—"}</span></div>
        <div className="kpi"><span className="s">Latest 10-Q</span><span className="v" style={{ fontSize: 20 }}>{q10?.date || "—"}</span><span className="s">period {q10?.period || "—"}</span></div>
        <div className="kpi"><span className="s">Latest 8-K</span><span className="v" style={{ fontSize: 20 }}>{k8?.date || "—"}</span><span className="s">{k8?.items.map((i) => ITEMS[i] || i).join(", ") || "—"}</span></div>
        <div className="kpi"><span className="s">8-K current reports</span><span className="v">{counts["current"] || 0}</span><span className="s">{counts["insider"] || 0} insider forms</span></div>
      </div>
      <div className="filters" style={{ marginTop: 14, flexWrap: "wrap", gap: 10, display: "flex" }}>
        <Seg
          label="Filing type"
          value={cat}
          onChange={(v) => { setCat(v); reset(); }}
          options={[
            { v: "all", l: `All ${all.length}` },
            ...CATS.filter((c) => counts[c[0]]).map((c) => ({ v: c[0], l: `${c[1]} ${counts[c[0]]}` })),
            ...(counts["other"] ? [{ v: "other", l: `Other ${counts["other"]}` }] : []),
          ]}
        />
        <Seg
          label="Year"
          value={year}
          onChange={(v) => { setYear(v); reset(); }}
          options={[{ v: "all", l: "All years" }, ...years.slice(0, 8).map((y) => ({ v: y, l: y }))]}
        />
        {years.length > 8 ? (
          <select aria-label="Earlier year" value={years.slice(8).includes(year) ? year : ""} onChange={(e) => { setYear(e.target.value || "all"); reset(); }}>
            <option value="">Earlier…</option>
            {years.slice(8).map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        ) : null}
      </div>
      <div className="documents-search" style={{ marginTop: 10 }}>
        <Search size={18} aria-hidden="true" />
        <input type="search" aria-label="Search filings" placeholder="Search form, item, description, accession…" value={q} onChange={(e) => { setQ(e.target.value); reset(); }} />
        {q ? <button type="button" aria-label="Clear search" onClick={() => setQ("")}><X size={16} /></button> : null}
      </div>
      <p className="note mt">{`${rows.length} of ${all.length} filings`}</p>
      <div className="tablebox">
        <table aria-label="SEC filings">
          <thead>
            <tr><th>Filed</th><th>Form</th><th>Description</th><th className="num">Period</th><th className="num">Docs</th></tr>
          </thead>
          <tbody>
            {!rows.length ? (
              <tr><td colSpan={5} className="note">No filings match these filters.</td></tr>
            ) : (
              rows.slice(0, n).map((r) => (
                <Fragment key={r.acc}>
                  <tr className={open === r.acc ? "hl" : ""} style={{ cursor: "pointer" }} onClick={() => setOpen(open === r.acc ? null : r.acc)} aria-expanded={open === r.acc}>
                    <td className="num" style={{ whiteSpace: "nowrap" }}>{r.date}</td>
                    <td><b>{r.form}</b></td>
                    <td>
                      <div className="acct">{describe(r)}</div>
                      {r.items.length ? <div className="note">{r.items.map((i) => `${i} ${ITEMS[i] || ""}`.trim()).join(" · ")}</div> : null}
                    </td>
                    <td className="num">{r.period || "—"}</td>
                    <td className="num" onClick={(e) => e.stopPropagation()}><ExtLink href={r.index}>Index</ExtLink></td>
                  </tr>
                  {open === r.acc ? (
                    <tr>
                      <td colSpan={5}>
                        <div className="note" style={{ display: "grid", gap: 4 }}>
                          <div><b>Form:</b> {r.form} — {describe(r)}</div>
                          {r.desc && r.desc !== r.form ? <div><b>Filer description:</b> {r.desc}</div> : null}
                          {r.items.length ? <div><b>8-K items:</b> {r.items.map((i) => `${i} ${ITEMS[i] || "(see filing)"}`).join("; ")}</div> : null}
                          <div><b>Accession:</b> {r.acc} · <b>Accepted:</b> {r.accepted.replace("T", " ").slice(0, 19)} UTC</div>
                          <div><b>Report period:</b> {r.period || "n/a"} · <b>Size:</b> {(r.size / 1024).toFixed(0)} KB · <b>XBRL:</b> {r.xbrl ? "yes" : "no"}</div>
                          <div>
                            {r.url ? <ExtLink href={r.url}>Primary document ({r.doc})</ExtLink> : null}
                            {r.url ? " · " : ""}
                            <ExtLink href={r.index}>Filing index and exhibits</ExtLink>
                          </div>
                        </div>
                      </td>
                    </tr>
                  ) : null}
                </Fragment>
              ))
            )}
          </tbody>
        </table>
      </div>
      {rows.length > n ? (
        <button type="button" className="btn" style={{ marginTop: 10 }} onClick={() => setN(n + PAGE)}>{`Show ${Math.min(PAGE, rows.length - n)} more`}</button>
      ) : null}
      <p className="note mt">
        Source: <ExtLink href={FILINGS.source}>SEC EDGAR</ExtLink> submissions API. Form and 8-K item descriptions are the SEC's standard definitions. Refresh with <code>node scripts/sec-filings.mjs</code>.
      </p>
    </section>
  );
}
