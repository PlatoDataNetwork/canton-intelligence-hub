// @ts-nocheck — imported CIP code, kept close to the source project.
// CIP Filings — SEC EDGAR filings explorer for Strategy Inc. (MSTR, STRC, STRD, STRK, STRF).
//
// Layout (top → bottom):
//   1. Page header
//   2. Two-column row:
//        Left  — CIP Analyst launcher (question input that hands off to /analyst)
//        Right — Pinpoint Strategy Equity cards (click to filter the filings below)
//   3. Filters bar + Cards/List view toggle
//   4. Filings results
import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { useNavigate } from "@/sip/router-shim";

import { Card } from "@/sip/components/ui/card";
import { Button } from "@/sip/components/ui/button";
import { Input } from "@/sip/components/ui/input";
import { Textarea } from "@/sip/components/ui/textarea";
import { Badge } from "@/sip/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/sip/components/ui/select";
import { Skeleton } from "@/sip/components/ui/skeleton";
import {
  ExternalLink, Search, Filter, Briefcase, Sparkles, Crosshair, Calendar,
  FileText, Files, X, LayoutGrid, List, ArrowRight, Brain,
} from "lucide-react";
import { supabase } from "@/sip/sb";
import Navbar from "@/sip/components/Navbar";

interface Filing {
  accession: string;
  cik: string;
  company: string;
  form: string;
  filedAt: string;
  description: string;
  url: string;
  primaryUrl: string;
  edgarUrl: string;
  primaryDocName?: string;
}

interface ApiResponse {
  mode: "stack";
  filings: Filing[];
  error?: string;
}

const QUICK_FORMS = ["all", "10-K", "10-Q", "8-K", "424B5", "DEF 14A"];

const CURRENT_YEAR = new Date().getFullYear();
const YEAR_OPTIONS: string[] = ["all", ...Array.from({ length: CURRENT_YEAR - 2009 }, (_, i) => String(CURRENT_YEAR - i))];

interface EquityMeta {
  value: string;
  ticker: string;
  label: string;
  blurb: string;
}

const EQUITY_CARDS: EquityMeta[] = [
  { value: "all",  ticker: "ALL",  label: "All Strategy filings",   blurb: "MSTR + every preferred series" },
  { value: "MSTR", ticker: "MSTR", label: "Common stock",            blurb: "Strategy Inc. Class A common" },
  { value: "STRC", ticker: "STRC", label: "Stretch Preferred",       blurb: "Variable-rate Series A" },
  { value: "STRD", ticker: "STRD", label: "Stride Preferred",        blurb: "10% Series A perpetual" },
  { value: "STRK", ticker: "STRK", label: "Strike Preferred",        blurb: "8% Series A perpetual" },
  { value: "STRF", ticker: "STRF", label: "Strife Preferred",        blurb: "10% Series A perpetual" },
];

// ---------------- Filing renderers ----------------

function FilingCard({ f, index }: { f: Filing; index: number }) {
  const cikShort = (f.cik || "").replace(/^0+/, "") || f.cik;
  const filedDate = f.filedAt
    ? new Date(f.filedAt + "T00:00:00Z").toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })
    : "—";

  return (
    <div className="group flex items-start gap-3 p-4 rounded-lg border border-border/60 bg-card/50 hover:bg-accent/30 hover:border-border transition-colors">
      <div className="mt-1 w-9 h-9 rounded-md bg-primary/10 text-primary flex items-center justify-center shrink-0 text-xs font-mono">
        {index + 1}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2 mb-1.5">
          <Badge className="font-mono text-[10px] bg-primary/15 text-primary border-transparent hover:bg-primary/20">
            {f.form || "—"}
          </Badge>
          <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
            <Calendar className="w-3 h-3" /> {filedDate}
          </span>
        </div>
        <div className="font-semibold text-sm leading-tight">{f.company}</div>
        {f.description ? (
          <div className="text-xs text-muted-foreground mt-1 line-clamp-2">{f.description}</div>
        ) : null}

        <dl className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
          <div className="flex items-center gap-1.5 min-w-0">
            <dt className="text-muted-foreground/80 shrink-0">CIK</dt>
            <dd className="font-mono text-foreground/90 truncate">{cikShort || "—"}</dd>
          </div>
          <div className="flex items-center gap-1.5 min-w-0">
            <dt className="text-muted-foreground/80 shrink-0">Form</dt>
            <dd className="font-mono text-foreground/90 truncate">{f.form || "—"}</dd>
          </div>
          <div className="flex items-center gap-1.5 min-w-0 col-span-2">
            <dt className="text-muted-foreground/80 shrink-0">Accession</dt>
            <dd className="font-mono text-foreground/90 truncate" title={f.accession}>{f.accession}</dd>
          </div>
        </dl>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 mt-3 pt-2.5 border-t border-border/40">
          <a href={f.primaryUrl || f.url} target="_blank" rel="noreferrer"
             className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
            <FileText className="w-3.5 h-3.5" /> Primary document
          </a>
          <a href={f.url} target="_blank" rel="noreferrer"
             className="inline-flex items-center gap-1 text-xs text-foreground/80 hover:text-foreground hover:underline">
            <Files className="w-3.5 h-3.5" /> All documents
          </a>
          <a href={f.edgarUrl} target="_blank" rel="noreferrer"
             className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground ml-auto">
            EDGAR <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>
    </div>
  );
}

function FilingListItem({ f, index }: { f: Filing; index: number }) {
  const filedDate = f.filedAt
    ? new Date(f.filedAt + "T00:00:00Z").toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })
    : "—";
  return (
    <a
      href={f.primaryUrl || f.url}
      target="_blank"
      rel="noreferrer"
      className="group grid grid-cols-[auto_70px_110px_1fr_auto] items-center gap-3 px-3 py-2.5 rounded-md border border-border/50 bg-card/40 hover:bg-accent/30 hover:border-border transition-colors text-xs"
    >
      <span className="font-mono text-[10px] text-muted-foreground w-6 text-right">{index + 1}</span>
      <Badge className="font-mono text-[10px] bg-primary/15 text-primary border-transparent justify-center">
        {f.form || "—"}
      </Badge>
      <span className="text-muted-foreground inline-flex items-center gap-1">
        <Calendar className="w-3 h-3" /> {filedDate}
      </span>
      <span className="min-w-0 truncate">
        <span className="font-medium text-foreground">{f.company}</span>
        {f.description ? <span className="text-muted-foreground"> — {f.description}</span> : null}
      </span>
      <ExternalLink className="w-3.5 h-3.5 text-muted-foreground group-hover:text-foreground shrink-0" />
    </a>
  );
}

function ResultsView({
  loading, error, filings, view,
}: { loading: boolean; error: string | null; filings: Filing[]; view: "cards" | "list" }) {
  if (loading) {
    return view === "cards" ? (
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-40 w-full rounded-lg" />)}
      </div>
    ) : (
      <div className="space-y-2">
        {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-10 w-full rounded-md" />)}
      </div>
    );
  }
  if (error) {
    return (
      <Card className="p-6 text-sm text-destructive border-destructive/30 bg-destructive/5">
        Failed to load filings: {error}
      </Card>
    );
  }
  if (filings.length === 0) {
    return (
      <Card className="p-10 text-center text-sm text-muted-foreground">
        No filings match the current filters. Try a different equity, form, or keyword.
      </Card>
    );
  }
  if (view === "list") {
    return (
      <div className="space-y-1.5">
        {filings.map((f, i) => <FilingListItem key={`${f.accession}-${f.url}`} f={f} index={i} />)}
      </div>
    );
  }
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {filings.map((f, i) => <FilingCard key={`${f.accession}-${f.url}`} f={f} index={i} />)}
    </div>
  );
}

// ---------------- CIP Analyst launcher ----------------

function SipAnalystLauncher({
  filings, equity, form,
}: { filings: Filing[]; equity: string; form: string }) {
  const navigate = useNavigate();
  const [question, setQuestion] = useState("");

  const suggestions = useMemo(() => [
    equity !== "all"
      ? `Summarize the most recent ${equity} filings and any material changes.`
      : "Summarize the latest Strategy filings across MSTR and the preferred series.",
    "What does Strategy disclose about its Bitcoin holdings cadence?",
    "Are there any new issuances or buybacks of preferred series?",
    "List every material 8-K Strategy filed in the last 12 months and why it matters.",
    "Compare disclosures across MSTR, STRC, STRD, STRK, and STRF.",
  ], [equity]);

  function handOff(q: string) {
    const text = q.trim();
    if (!text) return;
    try {
      // Pre-load the canonical /analyst workspace with this question
      // plus the filings currently in view as grounding context.
      sessionStorage.setItem("sip:askAi:pending", text);
      sessionStorage.setItem("sip:askAi:context", JSON.stringify({
        source: "sip-filings",
        equity, form,
        filings: filings.slice(0, 40).map((f) => ({
          accession: f.accession, company: f.company, form: f.form,
          filedAt: f.filedAt, description: f.description, url: f.url,
        })),
      }));
    } catch { /* ignore */ }
    navigate("/analyst");
  }

  return (
    <Card className="p-5 border-primary/30 bg-gradient-to-br from-primary/5 to-transparent h-full flex flex-col">
      <div className="flex items-start gap-3 mb-4">
        <div className="w-10 h-10 rounded-lg bg-primary/15 text-primary flex items-center justify-center shrink-0">
          <Brain className="w-5 h-5" />
        </div>
        <div className="flex-1 min-w-0">
          <h2 className="text-lg font-semibold tracking-tight">CIP Analyst</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Ask a question — your prompt opens in the CIP Analyst workspace, grounded on the
            <span className="font-medium text-foreground"> {filings.length}</span> filing{filings.length === 1 ? "" : "s"} currently in view.
          </p>
        </div>
      </div>

      <form onSubmit={(e) => { e.preventDefault(); handOff(question); }} className="space-y-3 flex-1 flex flex-col">
        <Textarea
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="e.g. What does the latest 8-K say about Strategy's Bitcoin purchases?"
          rows={3}
          className="resize-none"
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); handOff(question); }
          }}
        />
        <div className="flex flex-wrap gap-1.5">
          {suggestions.map((s) => (
            <button
              type="button"
              key={s}
              onClick={() => handOff(s)}
              className="text-[11px] px-2.5 py-1 rounded-full border border-border/60 bg-card/60 hover:bg-accent/60 hover:border-border transition-colors text-muted-foreground hover:text-foreground text-left"
            >
              {s}
            </button>
          ))}
        </div>
        <div className="flex items-center justify-between gap-3 mt-auto pt-1">
          <span className="text-[11px] text-muted-foreground">⌘/Ctrl + Enter to send</span>
          <Button type="submit" disabled={!question.trim()}>
            Open in Analyst <ArrowRight className="w-4 h-4 ml-1" />
          </Button>
        </div>
      </form>
    </Card>
  );
}

// ---------------- Equity pinpoint cards ----------------

function EquityPinpointCards({
  equity, onChange, counts,
}: { equity: string; onChange: (v: string) => void; counts: Record<string, number> }) {
  return (
    <Card className="p-5 bg-card/60 border-border/60 h-full">
      <div className="flex items-center gap-2 mb-3">
        <Crosshair className="w-4 h-4 text-primary" />
        <h2 className="text-sm font-semibold tracking-tight">Pinpoint Strategy Equity</h2>
      </div>
      <p className="text-xs text-muted-foreground mb-4">
        Click a card to filter filings to that specific Strategy security.
      </p>
      <div className="grid grid-cols-2 gap-2">
        {EQUITY_CARDS.map((e) => {
          const active = equity === e.value;
          const count = counts[e.value];
          return (
            <button
              key={e.value}
              type="button"
              onClick={() => onChange(e.value)}
              className={
                "text-left p-3 rounded-lg border transition-all " +
                (active
                  ? "bg-primary/10 border-primary shadow-sm"
                  : "bg-card/50 border-border/60 hover:bg-accent/40 hover:border-border")
              }
            >
              <div className="flex items-center justify-between gap-2 mb-0.5">
                <span className={"font-mono text-xs font-bold " + (active ? "text-primary" : "text-foreground")}>
                  {e.ticker}
                </span>
                {typeof count === "number" && (
                  <Badge variant="outline" className="text-[10px] h-4 px-1.5">{count}</Badge>
                )}
              </div>
              <div className="text-[11px] font-medium text-foreground/90 leading-tight">{e.label}</div>
              <div className="text-[10px] text-muted-foreground mt-0.5 line-clamp-1">{e.blurb}</div>
            </button>
          );
        })}
      </div>
    </Card>
  );
}

// ---------------- Page ----------------

interface SipFilingsProps {
  embedded?: boolean;
  initialEquity?: string;
}

const SipFilings = ({ embedded = false, initialEquity }: SipFilingsProps = {}) => {
  const [query, setQuery] = useState("");
  const [submitted, setSubmitted] = useState("");
  const [form, setForm] = useState<string>("all");
  const [year, setYear] = useState<string>("all");
  const [equity, setEquity] = useState<string>(initialEquity ?? "all");
  const [view, setView] = useState<"cards" | "list">("cards");
  const [filings, setFilings] = useState<Filing[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    const params = new URLSearchParams({ mode: "stack" });
    if (submitted) params.set("q", submitted);
    if (form && form !== "all") params.set("forms", form);
    if (year && year !== "all") params.set("year", year);
    if (equity && equity !== "all") params.set("equity", equity);

    supabase.functions
      .invoke<ApiResponse>(`sec-filings?${params.toString()}`, { method: "GET" })
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) { setError(error.message); setFilings([]); }
        else if (data?.error) { setError(data.error); setFilings([]); }
        else { setFilings(data?.filings ?? []); }
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [submitted, form, year, equity]);

  // Client-side guard for EDGAR ignoring form/year when q is present.
  const visibleFilings = useMemo(() => {
    return filings.filter((f) => {
      if (form !== "all" && (f.form ?? "").toUpperCase() !== form.toUpperCase()) return false;
      if (year !== "all" && !(f.filedAt ?? "").startsWith(year)) return false;
      return true;
    });
  }, [filings, form, year]);

  const equityCounts = useMemo(() => {
    const out: Record<string, number> = { all: visibleFilings.length };
    for (const f of visibleFilings) {
      const raw = f.description;
      const tag = (typeof raw === "string" ? raw : Array.isArray(raw) ? (raw as unknown[]).join(" ") : "").toUpperCase();
      for (const t of ["MSTR", "STRC", "STRD", "STRK", "STRF"]) {
        if (tag.includes(t)) out[t] = (out[t] ?? 0) + 1;
      }
    }
    return out;
  }, [visibleFilings]);

  const hasActiveFilters = equity !== "all" || form !== "all" || year !== "all" || Boolean(submitted);

  function clearAllFilters() {
    setEquity(initialEquity ?? "all"); setForm("all"); setYear("all"); setSubmitted(""); setQuery("");
  }

  return (
    <div className={embedded ? "" : "min-h-[calc(100vh-4rem)] bg-background"}>
      {!embedded && <Navbar />}
      <div className={embedded ? "" : "mx-auto max-w-7xl px-4 py-8 sm:px-6"}>
        {!embedded && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mb-6">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-primary">
            <Sparkles className="h-3.5 w-3.5" /> CIP Web Agents · Filings
          </div>
          <h1 className="mt-2 flex items-center gap-3 text-3xl font-bold text-foreground sm:text-4xl">
            <span aria-hidden className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-primary/40 bg-primary/10 text-primary text-xl font-extrabold sm:h-10 sm:w-10 sm:text-2xl">
              S
            </span>
            CIP Filings
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            SEC EDGAR filings for the entire Strategy Inc. equity stack (MSTR, STRC, STRD, STRK, STRF).
            Pinpoint a security, then send any question into the CIP Analyst workspace.
          </p>
        </motion.div>
        )}

        {/* Row 1 — CIP Analyst (left) + Pinpoint Equity Cards (right) */}
        {!embedded && (
        <div className="grid gap-5 lg:grid-cols-[1fr_360px] mb-6">
          <SipAnalystLauncher filings={visibleFilings} equity={equity} form={form} />
          <EquityPinpointCards equity={equity} onChange={setEquity} counts={equityCounts} />
        </div>
        )}


        {/* Row 2 — Filters bar */}
        <Card className="p-4 bg-card/60 border-border/60 mb-4">
          <div className="flex flex-wrap items-center gap-4">
            {/* Form chips */}
            <div className="flex items-center gap-2 min-w-0">
              <Filter className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
              <div className="flex flex-wrap gap-1.5">
                {QUICK_FORMS.map((opt) => {
                  const active = form === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setForm(opt)}
                      className={
                        "text-[11px] px-2.5 py-1 rounded-full border transition-colors font-medium " +
                        (active
                          ? "bg-primary text-primary-foreground border-primary"
                          : "bg-card/60 text-muted-foreground border-border/60 hover:bg-accent/60 hover:text-foreground")
                      }
                    >
                      {opt === "all" ? "All forms" : opt}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Year selector */}
            <div className="flex items-center gap-2">
              <Calendar className="w-3.5 h-3.5 text-muted-foreground" />
              <Select value={year} onValueChange={setYear}>
                <SelectTrigger className="h-8 w-[120px] text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {YEAR_OPTIONS.map((y) => (
                    <SelectItem key={y} value={y}>{y === "all" ? "Any year" : y}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Keyword search */}
            <form
              onSubmit={(e) => { e.preventDefault(); setSubmitted(query.trim()); }}
              className="flex gap-2 flex-1 min-w-[240px]"
            >
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Filter results by keyword (optional)"
                  className="pl-9 h-8 text-xs"
                />
              </div>
              <Button type="submit" size="sm" className="h-8">Search</Button>
            </form>

            {/* View toggle */}
            <div className="flex items-center gap-1 rounded-md border border-border/60 p-0.5 bg-card/60">
              <button
                type="button"
                onClick={() => setView("cards")}
                aria-label="Card view"
                className={
                  "inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium transition-colors " +
                  (view === "cards" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")
                }
              >
                <LayoutGrid className="w-3.5 h-3.5" /> Cards
              </button>
              <button
                type="button"
                onClick={() => setView("list")}
                aria-label="List view"
                className={
                  "inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium transition-colors " +
                  (view === "list" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")
                }
              >
                <List className="w-3.5 h-3.5" /> List
              </button>
            </div>
          </div>
        </Card>

        {/* Active filter chips + count */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 mb-3">
          <h2 className="text-sm font-semibold tracking-tight text-muted-foreground uppercase inline-flex items-center gap-2">
            <Briefcase className="w-3.5 h-3.5" />
            Filings <span className="text-foreground">({visibleFilings.length})</span>
          </h2>
          <div className="flex flex-wrap items-center gap-1.5">
            {equity !== "all" && (
              <Badge variant="outline" className="text-[10px] gap-1 pr-1">
                Equity: {equity}
                <button onClick={() => setEquity("all")} className="hover:bg-accent rounded p-0.5"><X className="w-3 h-3" /></button>
              </Badge>
            )}
            {form !== "all" && (
              <Badge variant="outline" className="text-[10px] gap-1 pr-1">
                Form: {form}
                <button onClick={() => setForm("all")} className="hover:bg-accent rounded p-0.5"><X className="w-3 h-3" /></button>
              </Badge>
            )}
            {year !== "all" && (
              <Badge variant="outline" className="text-[10px] gap-1 pr-1">
                Year: {year}
                <button onClick={() => setYear("all")} className="hover:bg-accent rounded p-0.5"><X className="w-3 h-3" /></button>
              </Badge>
            )}
            {submitted && (
              <Badge variant="outline" className="text-[10px] gap-1 pr-1">
                “{submitted}”
                <button onClick={() => { setSubmitted(""); setQuery(""); }} className="hover:bg-accent rounded p-0.5"><X className="w-3 h-3" /></button>
              </Badge>
            )}
            {hasActiveFilters && (
              <button
                onClick={clearAllFilters}
                className="text-[10px] font-medium px-2 py-0.5 rounded-full border border-border/60 text-muted-foreground hover:text-foreground hover:bg-accent/60 transition-colors"
              >
                Clear all
              </button>
            )}
          </div>
        </div>

        {/* Filings results */}
        <ResultsView loading={loading} error={error} filings={visibleFilings} view={view} />

        <p className="text-xs text-muted-foreground text-center pt-4 mt-6 border-t border-border/40">
          Source: SEC EDGAR full-text search. Filings are public records; CIP Research does not host or modify them.
        </p>
      </div>
    </div>
  );
};

export default SipFilings;
