import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/site/PageHeader";
import { Input } from "@/components/ui/input";
import { Failed } from "../ui";
import { libraryQuery, signalsQuery } from "./data";
import { highlight, search } from "./search";
import { KINDS, KIND_LABEL, type Doc, type Kind } from "./types";
import "./oracle.css";

const EXAMPLES = ["tokenized treasuries", "digital asset", "super validator", "stablecoin settlement"];
const PAGE = 15;

export function OraclePage({ q, tab }: { q: string; tab: Kind | "all" }) {
  const navigate = useNavigate(), [draft, setDraft] = useState(q), [size, setSize] = useState(PAGE), asked = q.trim();
  const library = useQuery({ ...libraryQuery, enabled: !!asked }), signals = useQuery(signalsQuery(asked));
  useEffect(() => setDraft(q), [q]);
  useEffect(() => setSize(PAGE), [q, tab]);
  const local = useMemo(() => (library.data && asked ? search(library.data.index, asked) : []), [library.data, asked]);
  const groups = useMemo(() => Object.fromEntries(KINDS.map((k) => [k, k === "signal" ? signals.data ?? [] : local.filter((d) => d.kind === k)])) as Record<Kind, Doc[]>, [local, signals.data]);
  const go = (text: string, to: Kind | "all" = "all") => void navigate({ to: "/oracle", search: { ...(text.trim() ? { q: text.trim() } : {}), ...(to === "all" ? {} : { tab: to }) }, resetScroll: false });
  const submit = (e: FormEvent) => { e.preventDefault(); go(draft); };
  const total = KINDS.reduce((n, k) => n + groups[k].length, 0), busy = library.isLoading || signals.isLoading;
  const down = [...(library.isError ? KINDS.filter((k) => k !== "signal") : library.data?.missing ?? []), ...(signals.isError ? ["signal" as const] : [])];
  const shown = tab === "all" ? [] : groups[tab];
  return <main className="ap">
    <PageHeader as="header" className="page-head-inset" eyebrow="Assistant" primary="Oracle." secondary="One search, all of Canton." lede="Find a company, repository, developer, report or signal, and open its page here." />
    <div className="ap-stack">
      <form className="ap-search or-search" role="search" onSubmit={submit}><Input type="search" aria-label="Search Canton Signals" placeholder="Search companies, code, people, research and signals" value={draft} maxLength={120} onChange={(e) => setDraft(e.target.value)} /><button type="submit" className="ap-btn main">Search</button></form>
      {!asked ? <><div className="ap-row"><span className="ap-note">Try</span>{EXAMPLES.map((x) => <button key={x} type="button" className="ap-btn" onClick={() => go(x)}>{x}</button>)}</div>
        <p className="ap-note">Results come only from this site's own records. For a written answer with sources, <Link to="/analyst" className="ap-link">ask the Analyst</Link>.</p></> : <>
        <div className="ap-tabs" role="tablist" aria-label="Result type">{(["all", ...KINDS] as const).map((k) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => go(asked, k)}>{k === "all" ? "All" : KIND_LABEL[k]}<small>{(k === "all" ? total : groups[k].length).toLocaleString("en-US")}{k === "signal" && groups.signal.length === 100 ? "+" : ""}</small></button>)}</div>
        {down.length > 0 && <Failed retry={() => { if (library.isError || library.data?.missing.length) void library.refetch(); if (signals.isError) void signals.refetch(); }}>{down.map((k) => KIND_LABEL[k]).join(", ")} did not load, so results are missing from this list.</Failed>}
        <div role="status" className="sr-only">{busy ? "Searching" : `${total} results`}</div>
        {tab === "all" ? KINDS.filter((k) => groups[k].length).map((k) => <section key={k} className="or-group"><div className="ap-head"><h2>{KIND_LABEL[k]}</h2>{groups[k].length > 4 && <button type="button" className="ap-link or-more" onClick={() => go(asked, k)}>All {groups[k].length.toLocaleString("en-US")}{k === "signal" && groups[k].length === 100 ? "+" : ""}</button>}</div><List docs={groups[k].slice(0, 4)} q={asked} /></section>)
          : <><List docs={shown.slice(0, size)} q={asked} />{size < shown.length && <div><button type="button" className="ap-btn" onClick={() => setSize(size + 30)}>Show more ({(shown.length - size).toLocaleString("en-US")} left)</button></div>}</>}
        {busy && <div className="ap-skel" aria-hidden="true" style={{ height: 120 }} />}
        {!busy && !down.length && (tab === "all" ? !total : !shown.length) && <p className="ap-note">Nothing matches “{asked}”{tab === "all" ? "" : ` in ${KIND_LABEL[tab]}`}. Every word has to appear, so try fewer or shorter words.</p>}
      </>}
    </div>
  </main>;
}
const Marked = ({ text, q }: { text: string; q: string }) => <>{highlight(text, q).map((t, i) => (i % 2 ? <mark key={i}>{t}</mark> : t))}</>;
const List = ({ docs, q }: { docs: Doc[]; q: string }) => <ul className="ap-list">{docs.map((d) => <li key={d.id}><a href={d.href}><Marked text={d.title} q={q} /></a>{d.text && <p className="or-text"><Marked text={d.text} q={q} /></p>}<span className="ap-fine">{d.note}</span></li>)}</ul>;
