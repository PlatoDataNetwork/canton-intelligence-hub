import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { SiteLayout, meta } from "@/components/site/SiteLayout";
import "@/site/oi.css";
import { KitSelect } from "@/components/ui/kit-select";

// Signals: the chronological intelligence feed with type and date filters; a card expands into the detail view.

type Signal = {
  signal_id: string;
  title: string;
  body: string;
  signal_type: string;
  heat_score: number;
  published_at: string | null;
  url: string;
  sources: { name: string; base_url: string } | null;
  projects: { slug: string; name: string } | null;
};

const TYPES = ["web", "github", "muse"];

const fmt = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }) : "Undated";

export const Route = createFileRoute("/signals")({
  head: () =>
    meta(
      "Signals — Canton Signals",
      "The Canton Network intelligence feed: every tracked signal, repository update and briefing, filterable by type and date.",
    ),
  component: SignalsPage,
});

function SignalsPage() {
  const [type, setType] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<string | null>(null);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["oi-signals", type, from, to, page],
    queryFn: async () => {
      const p = new URLSearchParams({ page: String(page), limit: "25" });
      if (type) p.set("signal_type", type);
      if (from) p.set("from", new Date(`${from}T00:00:00`).toISOString());
      if (to) p.set("to", new Date(`${to}T23:59:59`).toISOString());
      const r = await fetch(`/api/public/signals?${p}`);
      if (!r.ok) throw new Error("Signals unavailable");
      return (await r.json()) as { signals: Signal[]; total: number };
    },
  });

  const total = data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / 25));

  return (
    <SiteLayout>
      <div className="oi">
        <header className="site-page-head" style={{ padding: "56px 0 20px" }}>
          <div className="site-eyebrow">Signals</div>
          <h1 className="site-h1">Signals</h1>
          <p className="site-p">Every tracked signal, repository update and briefing across the Canton Network, newest first.</p>
        </header>
        <div className="oi-filters">
          <KitSelect value={type} onChange={(e) => { setType(e.target.value); setPage(1); }} aria-label="Signal type">
            <option value="">All types</option>
            {TYPES.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </KitSelect>
          <input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} aria-label="From date" />
          <input type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} aria-label="To date" />
        </div>
        {isLoading && <p className="oi-empty">Loading signals…</p>}
        {isError && <p className="oi-empty">Signals are unavailable right now.</p>}
        {data && !data.signals.length && <p className="oi-empty">No signals match these filters.</p>}
        <div className="oi-list">
          {(data?.signals ?? []).map((s) => (
            <button
              key={s.signal_id}
              type="button"
              className="oi-sig"
              onClick={() => setOpen(open === s.signal_id ? null : s.signal_id)}
              aria-expanded={open === s.signal_id}
            >
              <div className="oi-sig-top">
                <span>{s.sources?.name ?? "Unknown source"}</span>
                <span>{s.signal_type} · {fmt(s.published_at)}</span>
              </div>
              <h3>{s.title}</h3>
              {open === s.signal_id ? (
                <>
                  <div className="oi-sig-body">
                    <p>{s.body || "No summary stored for this signal."}</p>
                  </div>
                  <div className="oi-sig-links">
                    <a href={s.url} target="_blank" rel="nofollow noopener noreferrer" onClick={(e) => e.stopPropagation()}>
                      Read at source ↗
                    </a>
                    {s.projects && (
                      <a href={`/projects/${s.projects.slug}`} onClick={(e) => e.stopPropagation()}>
                        {s.projects.name} →
                      </a>
                    )}
                  </div>
                </>
              ) : (
                <p>{s.body ? (s.body.length > 180 ? `${s.body.slice(0, 180)}…` : s.body) : ""}</p>
              )}
            </button>
          ))}
        </div>
        {pages > 1 && (
          <div className="oi-pager">
            <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>← Newer</button>
            <span>Page {page} of {pages}</span>
            <button type="button" disabled={page >= pages} onClick={() => setPage(page + 1)}>Older →</button>
          </div>
        )}
      </div>
    </SiteLayout>
  );
}
