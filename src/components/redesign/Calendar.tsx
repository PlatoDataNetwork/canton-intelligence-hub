import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MobileFilterSheet } from "@/components/foundation/MobileFilterSheet";
import { Chip, Kpi, Seg } from "./kit";
import "./redesign.css";

/* Official Canton schedules; never extrapolate dates or invent listings. Logic mirrors public/canton/calendar.js. */
export type CalEvent = { id: string; aliases?: string[]; title: string; description: string; start: string; end: string; status: "Confirmed" | "Tentative" | "Cancelled" | string; network: string; type: string; source: string; url: string; minimumVersion?: string; sources?: { name: string; url: string }[]; previousStart?: string };
export type CalSource = { name: string; url: string; ok: boolean; count?: number; checkedAt?: string; lastSuccessAt?: string | undefined };
export type CalData = { events: CalEvent[]; sources: CalSource[]; checkedAt: string };

const REFRESH_MS = 300000;
const dayKey = (d: Date) => d.toISOString().slice(0, 10);
const dateLabel = (d: string, opts: Intl.DateTimeFormatOptions = {}) => new Date(d.length === 10 ? d + "T00:00:00Z" : d).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric", ...opts });
const timeLabel = (e: CalEvent) => e.start.length === 10 ? "Time not announced" : new Date(e.start).toLocaleTimeString("en-US", { timeZone: "UTC", hour: "numeric", minute: "2-digit" }) + " UTC";
const netCls = (n: string) => n.toLowerCase().replace(/\s+/g, "-");

export function exportEvents(events: CalEvent[]) {
  const escapeIcs = (s: string) => String(s || "").replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
  const stamp = (s: string | Date) => new Date(s).toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Canton Open Intelligence//Official Calendar//EN", "CALSCALE:GREGORIAN"];
  events.forEach((e) => {
    const allDay = e.start.length === 10;
    const end = allDay ? dayKey(new Date(Date.parse(e.end) + 86400000)).replace(/-/g, "") : stamp(e.end);
    lines.push("BEGIN:VEVENT", "UID:" + e.id + "@canton.w3ai.io", "DTSTAMP:" + stamp(new Date()), "DTSTART" + (allDay ? ";VALUE=DATE:" : ":") + (allDay ? e.start.replace(/-/g, "") : stamp(e.start)), "DTEND" + (allDay ? ";VALUE=DATE:" : ":") + end, "SUMMARY:" + escapeIcs(e.title), "DESCRIPTION:" + escapeIcs(e.description + "\nStatus: " + e.status + "\nSource: " + e.url), "URL:" + e.url, "STATUS:" + (e.status === "Cancelled" ? "CANCELLED" : e.status === "Tentative" ? "TENTATIVE" : "CONFIRMED"), "END:VEVENT");
  });
  lines.push("END:VCALENDAR");
  const u = URL.createObjectURL(new Blob([lines.join("\r\n") + "\r\n"], { type: "text/calendar" }));
  const a = document.createElement("a"); a.href = u; a.download = "canton-events.ics"; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1000);
}

/** Same reconciliation as before: keep last good listings for failed sources and remember earlier dates by stable id. */
export function reconcile(prev: CalData | null, next: CalData, observations: Map<string, CalEvent>): CalData {
  const checked = next.checkedAt;
  for (const source of next.sources) {
    const old = prev?.sources.find((s) => s.name === source.name);
    source.lastSuccessAt = source.lastSuccessAt || (source.ok ? (source.checkedAt || checked) : old?.lastSuccessAt);
    if (!source.ok && !next.events.some((e) => e.source === source.name)) next.events.push(...(prev?.events || []).filter((e) => e.source === source.name));
  }
  next.events = next.events.map((e) => {
    const ids = e.aliases || [e.id]; const old = ids.map((id) => observations.get(id)).find(Boolean);
    const updated = { ...e, previousStart: e.previousStart || (old && old.start !== e.start ? old.start : old?.previousStart) } as CalEvent;
    ids.forEach((id) => observations.set(id, updated)); return updated;
  });
  return next;
}

export function CalendarPage() {
  const now = useMemo(() => new Date(), []), today = dayKey(now);
  const [month, setMonth] = useState(() => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)));
  const [mode, setMode] = useState<"month" | "agenda">(() => (typeof window !== "undefined" && innerWidth < 600 ? "agenda" : "month"));
  const [data, setData] = useState<CalData | null>(null), [failed, setFailed] = useState(false), [loading, setLoading] = useState(false);
  const [sel, setSel] = useState<CalEvent | null>(null);
  const [query, setQuery] = useState(""), [network, setNetwork] = useState(""), [type, setType] = useState(""), [status, setStatus] = useState("");
  const [sheet, setSheet] = useState(false), [copied, setCopied] = useState(false);
  const obs = useRef(new Map<string, CalEvent>()), dataRef = useRef<CalData | null>(null), selRef = useRef<CalEvent | null>(null), busy = useRef(false), detailRef = useRef<HTMLElement>(null);
  selRef.current = sel;

  const load = useCallback(async (signal?: AbortSignal) => {
    if (busy.current && !signal) return; busy.current = true; setLoading(true);
    try {
      const r = await fetch("/api/public/calendar-events", { cache: "no-store", signal: signal ?? null });
      const next = (await r.json()) as CalData;
      if (!Array.isArray(next.events) || !Array.isArray(next.sources)) throw new Error();
      const d = reconcile(dataRef.current, next, obs.current); dataRef.current = d; setData(d); setFailed(false);
      const s = selRef.current;
      setSel((s ? d.events.find((e) => e.id === s.id || (e.aliases || []).includes(s.id)) : null) || d.events.filter((e) => e.start.slice(0, 10) >= today && e.status !== "Cancelled").sort((a, b) => a.start.localeCompare(b.start))[0] || null);
    } catch (err) {
      if ((err as Error)?.name === "AbortError") return;
      if (dataRef.current) { const d = { ...dataRef.current, sources: dataRef.current.sources.map((s) => ({ ...s, ok: false, checkedAt: new Date().toISOString() })) }; dataRef.current = d; setData(d); } else setFailed(true);
    } finally { busy.current = false; setLoading(false); }
  }, [today]);

  useEffect(() => {
    const ctrl = new AbortController(); void load(ctrl.signal);
    const t = setInterval(() => { if (!document.hidden) void load(); }, REFRESH_MS);
    return () => { ctrl.abort(); clearInterval(t); };
  }, [load]);

  const events = useMemo(() => (data?.events ?? []).filter((e) => (!query || (e.title + " " + e.description + " " + e.source).toLowerCase().includes(query.toLowerCase())) && (!network || e.network === network) && (!type || e.type === type) && (status ? e.status === status : e.status !== "Cancelled")).sort((a, b) => a.start.localeCompare(b.start)), [data, query, network, type, status]);
  const start = dayKey(month), end = dayKey(new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 1)));
  const visible = events.filter((e) => e.start.slice(0, 10) >= start && e.start.slice(0, 10) < end);
  const upcoming = (data?.events ?? []).filter((e) => e.start.slice(0, 10) >= today && e.status !== "Cancelled").sort((a, b) => a.start.localeCompare(b.start));
  const next = upcoming[0];
  const byDay = (k: string) => events.filter((e) => e.start.slice(0, 10) === k);
  const networks = [...new Set((data?.events ?? []).map((e) => e.network))].sort(), types = [...new Set((data?.events ?? []).map((e) => e.type))].sort();
  const active = [network, type, status].filter(Boolean).length;
  const pick = (e: CalEvent) => { setSel(e); if (innerWidth < 1200) requestAnimationFrame(() => detailRef.current?.scrollIntoView({ block: "start" })); };
  const shift = (n: number) => setMonth((m) => new Date(Date.UTC(m.getUTCFullYear(), m.getUTCMonth() + n, 1)));
  const feedUrl = typeof location !== "undefined" ? location.origin + "/api/public/calendar.ics" : "/api/public/calendar.ics";
  const webcal = feedUrl.replace(/^https?:/, "webcal:");

  if (failed && !data) return <main className="rd rd-cal"><header className="rd-pagehead"><div><div className="rd-eyebrow">Signals · Official schedules</div><h1>Canton Calendar</h1></div></header><div className="rd-empty rd-cal-state" role="alert"><b>Official schedules could not be loaded.</b><p>No dates are shown rather than guessing. Saved events are unchanged.</p><Button variant="outline" onClick={() => void load()}>Retry</Button></div></main>;
  if (!data) return <main className="rd rd-cal"><header className="rd-pagehead"><div><div className="rd-eyebrow">Signals · Official schedules</div><h1>Canton Calendar</h1><p>Loading official schedules…</p></div></header><div className="rd-skel" role="status" aria-label="Loading calendar"><i /><i /><i /></div></main>;

  const evBtn = (e: CalEvent, agenda = false) => (
    <button key={e.id} type="button" className={`rd-cal-ev n-${netCls(e.network)} s-${e.status.toLowerCase()}${sel?.id === e.id ? " on" : ""}`} aria-pressed={sel?.id === e.id} title={e.title} onClick={() => pick(e)}>
      <span>{e.title}{e.previousStart ? " · Rescheduled" : ""}</span>
      {agenda && <small>{e.network} · {e.status} · {timeLabel(e)}</small>}
    </button>
  );
  const filters = <>
    <label>Network<select value={network} onChange={(e) => { setNetwork(e.target.value); setSel(null); }}><option value="">All networks</option>{networks.map((v) => <option key={v}>{v}</option>)}</select></label>
    <label>Type<select value={type} onChange={(e) => { setType(e.target.value); setSel(null); }}><option value="">All event types</option>{types.map((v) => <option key={v}>{v}</option>)}</select></label>
    <label>Status<select value={status} onChange={(e) => { setStatus(e.target.value); setSel(null); }}><option value="">Planned · not cancelled</option>{["Confirmed", "Tentative", "Cancelled"].map((v) => <option key={v}>{v}</option>)}</select></label>
  </>;
  let grid: ReactNode;
  if (mode === "month") {
    const first = new Date(month); first.setUTCDate(1 - ((first.getUTCDay() + 6) % 7));
    grid = <div className="rd-cal-month" role="grid" aria-label={month.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" })}>
      {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <div key={d} className="rd-cal-wd" role="columnheader">{d}</div>)}
      {Array.from({ length: 42 }, (_, i) => { const d = new Date(first); d.setUTCDate(first.getUTCDate() + i); const k = dayKey(d), rows = byDay(k);
        return <div key={k} role="gridcell" className={`rd-cal-day${k === today ? " today" : ""}${d.getUTCMonth() !== month.getUTCMonth() ? " out" : ""}`}><span className="rd-cal-dn">{d.getUTCDate()}</span>{rows.slice(0, 3).map((e) => evBtn(e))}{rows.length > 3 && <button type="button" className="rd-cal-more" onClick={() => { setMonth(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1))); setMode("agenda"); }}>+{rows.length - 3} more</button>}</div>; })}
    </div>;
  } else {
    const days = [...new Set(visible.map((e) => e.start.slice(0, 10)))];
    grid = days.length ? <ol className="rd-cal-agenda">{days.map((k) => <li key={k}><time dateTime={k}><b>{new Date(k + "T00:00:00Z").getUTCDate()}</b><span>{dateLabel(k, { weekday: "short" }).split(",")[0]}</span></time><div>{byDay(k).map((e) => evBtn(e, true))}</div></li>)}</ol> : <p className="rd-empty">No matching official events this month.</p>;
  }
  const e = sel;
  return (
    <main className="rd rd-cal">
      <header className="rd-pagehead">
        <div><div className="rd-eyebrow">Signals · Official schedules</div><h1>Canton Calendar</h1><p>Network operations, conferences and community events.</p></div>
        <div className="rd-cal-actions">
          <Button variant="outline" onClick={() => void load()} disabled={loading} aria-label="Refresh official schedules">{loading ? "Checking…" : "↻ Refresh"}</Button>
          <details className="rd-cal-sub"><summary className="rd-doc-act">＋ Subscribe</summary><div className="rd-cal-submenu">
            <a className="rd-doc-act" href={`https://calendar.google.com/calendar/u/0/r?cid=${encodeURIComponent(webcal)}`} target="_blank" rel="noopener noreferrer">Google Calendar ↗</a>
            <a className="rd-doc-act" href={webcal}>Apple Calendar ↗</a>
            <a className="rd-doc-act" href={`https://outlook.live.com/calendar/0/addfromweb?url=${encodeURIComponent(feedUrl)}&name=Canton%20Official%20Events`} target="_blank" rel="noopener noreferrer">Outlook ↗</a>
            <label>Calendar subscription URL<input aria-label="Calendar subscription URL" type="url" readOnly value={feedUrl} onFocus={(ev) => ev.currentTarget.select()} /></label>
            <button type="button" className="rd-doc-act" onClick={async () => { try { await navigator.clipboard.writeText(feedUrl); setCopied(true); } catch { /* select fallback */ } }}>{copied ? "Copied" : "Copy subscription URL"}</button>
            <p>All official events, including schedule changes and cancellations. Your calendar service controls refresh timing; updates may take several hours.</p>
          </div></details>
        </div>
      </header>
      <section className="rd-cal-top">
        <div className="rd-kpis rd-cal-kpis">
          <Kpi label="Upcoming plans" value={upcoming.length} accent />
          <Kpi label="Confirmed" value={upcoming.filter((x) => x.status === "Confirmed").length} />
          <Kpi label="Next scheduled · UTC" value={next ? dateLabel(next.start) : "—"} note={next?.title} />
        </div>
        <section className="rd-panel rd-cal-next" aria-labelledby="cal-next-h"><header className="rd-panel-h"><div><h2 id="cal-next-h">Next up</h2><p>Soonest official plans</p></div></header>
          {upcoming.length ? <ol>{upcoming.slice(0, 4).map((x) => <li key={x.id}><button type="button" onClick={() => { setMonth(new Date(Date.UTC(+x.start.slice(0, 4), +x.start.slice(5, 7) - 1, 1))); pick(x); }}><time>{dateLabel(x.start)}</time><span><b>{x.title}</b><small>{x.network} · {x.status}</small></span></button></li>)}</ol> : <p className="rd-empty">No upcoming official plans.</p>}
        </section>
      </section>
      <div className="rd-toolbar" role="search">
        <input className="rd-search" type="search" value={query} onChange={(ev) => setQuery(ev.target.value)} placeholder="Search events…" aria-label="Search events" />
        <div className="rd-toolbar-filters">{filters}</div>
        <Button variant="outline" className="rd-filterbtn cal-mobile-filter" onClick={() => setSheet(true)} aria-label={`Filters${active ? `, ${active} active` : ""}`}><SlidersHorizontal className="size-4" />Filters{active ? <span className="rd-count">{active}</span> : null}</Button>
      </div>
      <MobileFilterSheet open={sheet} onOpenChange={setSheet} title="Event filters" description="Filter the official schedules." trigger=".cal-mobile-filter"><div className="rd-sheet-fields">{filters}</div><Button onClick={() => setSheet(false)}>Show events</Button></MobileFilterSheet>
      <div className="rd-cal-nav">
        <div className="rd-cal-month-h">
          <button type="button" className="rd-doc-act" onClick={() => shift(-1)} aria-label="Previous month">←</button>
          <h2 aria-live="polite">{month.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" })}</h2>
          <button type="button" className="rd-doc-act" onClick={() => shift(1)} aria-label="Next month">→</button>
          <button type="button" className="rd-doc-act" onClick={() => setMonth(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)))}>Today</button>
        </div>
        <div className="rd-cal-month-h">
          <Seg label="Calendar view" value={mode} onChange={setMode} options={[["month", "Month"], ["agenda", "Agenda"]]} />
          <button type="button" className="rd-doc-act" onClick={() => exportEvents(visible)} disabled={!visible.length} aria-label="Export filtered month">↓ Export</button>
        </div>
      </div>
      <div className="rd-cal-legend"><span><i className="n-mainnet" />MainNet</span><span><i className="n-testnet" />TestNet</span><span><i className="n-devnet" />DevNet</span><span><i className="n-community" />Community</span><span>{visible.length} events · UTC · Dashed = tentative</span></div>
      <div className="rd-cal-layout">
        <div className="rd-cal-main">{grid}</div>
        <aside className="rd-panel rd-cal-detail" ref={detailRef} aria-live="polite" aria-label="Event details">
          {e ? <>
            {e.previousStart && <p className="rd-cal-resched">Rescheduled · Previously {dateLabel(e.previousStart, { year: "numeric" })}</p>}
            <div className="rd-cal-dtags"><Chip tone={e.status === "Confirmed" ? "good" : e.status === "Cancelled" ? "warn" : "quiet"}>{e.status}</Chip><Chip>{e.network}</Chip></div>
            <h2>{e.title}</h2>
            <p>{e.description || "Scheduled network operation published by the Canton Foundation."}</p>
            <dl className="rd-doc-dl">
              <div><dt>Date</dt><dd>{dateLabel(e.start, { year: "numeric", weekday: "long" })}{e.end.slice(0, 10) !== e.start.slice(0, 10) ? " – " + dateLabel(e.end, { year: "numeric" }) : ""}</dd></div>
              <div><dt>Time</dt><dd>{timeLabel(e)}</dd></div>
              <div><dt>Network · Activity</dt><dd>{e.network} · {e.type}</dd></div>
              {e.minimumVersion && <div><dt>Minimum validator version</dt><dd>Splice {e.minimumVersion}</dd></div>}
              <div><dt>Official organizer</dt><dd>{e.source}</dd></div>
            </dl>
            <div className="rd-doc-acts"><a className="rd-doc-act is-primary" href={e.url} target="_blank" rel="noopener noreferrer">Official details ↗</a><button type="button" className="rd-doc-act" onClick={() => exportEvents([e])}>↓ Add to calendar</button></div>
            {(e.sources?.length ?? 0) > 1 && <p className="rd-cal-srcs">{e.sources!.map((s) => <a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer">{s.name} ↗</a>)}</p>}
          </> : <><div className="rd-eyebrow">Event details</div><h2>On the Canton horizon</h2><p>No event selected.</p></>}
        </aside>
      </div>
      <footer className="rd-panel rd-cal-sources"><h2>Official sources</h2>
        <ul>{data.sources.map((s) => <li key={s.name}><a href={s.url} target="_blank" rel="noopener noreferrer">{s.name} ↗</a><Chip tone={s.ok ? "good" : "warn"}>{s.ok ? `${s.count} listings` : "Unavailable — previous listings may be stale"}</Chip><small>Last checked: {new Date(s.checkedAt || data.checkedAt).toLocaleString("en-US", { timeZone: "UTC" })} UTC{s.lastSuccessAt ? ` · Last successful check: ${new Date(s.lastSuccessAt).toLocaleString("en-US", { timeZone: "UTC" })} UTC` : ""}</small></li>)}</ul>
        <p>Updates every five minutes while open. Dates and statuses come from the organizers; coverage is limited to these official calendars.</p>
      </footer>
    </main>
  );
}
