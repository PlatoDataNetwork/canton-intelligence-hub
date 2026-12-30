import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { isSigningOut } from "@/auth/account";
import type { CrmAccess } from "@/crm/access";
import { leaveToSignIn } from "@/crm/leave";
import { PageHeader } from "@/components/site/PageHeader";
import { TELEMETRY_HOME } from "@/lib/safe-next";
import { Columns } from "@/network/charts";
import { ago, stampLabel } from "@/network/model";
import "@/network/network.css";
import { Failed, useNow } from "../ui";
import { fillBuckets, type Range, type Telemetry } from "./types";

const KEY = "api-telemetry", RANGE_LABEL: Record<Range, string> = { "24h": "24 hours", "7d": "7 days", "30d": "30 days" };
class SignedOut extends Error {}
async function read(range: Range): Promise<Telemetry> {
  const { data } = await supabase.auth.getSession(), token = data.session?.access_token;
  if (!token) throw new SignedOut();
  const r = await fetch(`/api/telemetry?range=${range}`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store", signal: AbortSignal.timeout(25_000) });
  if (r.status === 401) throw new SignedOut();
  const body = await r.json().catch(() => null);
  if (!r.ok) throw new Error(body?.error?.message ?? "API telemetry did not load.");
  return body as Telemetry;
}

/** Same gate as the CRM: nothing shows until the database has confirmed the session, and the server route checks it again. */
export function TelemetryPage({ access }: { access: CrmAccess }) {
  const qc = useQueryClient();
  useEffect(() => { if (access === "out") leaveToSignIn(TELEMETRY_HOME); }, [access]);
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event !== "SIGNED_OUT") return;
      qc.removeQueries({ queryKey: [KEY] });
      leaveToSignIn(isSigningOut() ? undefined : TELEMETRY_HOME);
    });
    return () => data.subscription.unsubscribe();
  }, [qc]);
  if (access === "out") return <main className="ap"><p role="status" className="ap-note">Loading…</p></main>;
  if (access === "unconfirmed") return <main className="ap"><h1>Confirm your email first</h1><p className="ap-note">Open the confirmation link we emailed you, then come back to this page.</p></main>;
  return <Figures />;
}

function Figures() {
  const [range, setRange] = useState<Range>("24h"), now = useNow(30_000);
  const q = useQuery({ queryKey: [KEY, range], queryFn: () => read(range), staleTime: 30_000, gcTime: 60_000, retry: (n, e) => !(e instanceof SignedOut) && n < 1, refetchOnWindowFocus: false });
  const gone = q.error instanceof SignedOut;
  useEffect(() => { if (gone) leaveToSignIn(TELEMETRY_HOME); }, [gone]);
  const d = q.data, u = d?.usage, since = u?.first_logged_at;
  return <main className="ap">
    <PageHeader as="header" className="page-head-inset" eyebrow="Data & API" primary="API Telemetry." secondary="V2 use and data freshness." lede="How the public V2 API is being used, and how current each dataset is." />
    <div className="ap-stack">
      <div className="ap-row"><div className="ap-row" role="group" aria-label="Period">{(Object.keys(RANGE_LABEL) as Range[]).map((r) => <button key={r} type="button" className={`ap-btn${r === range ? " main" : ""}`} aria-pressed={r === range} onClick={() => setRange(r)}>{RANGE_LABEL[r]}</button>)}</div><button type="button" className="ap-btn" disabled={q.isFetching} onClick={() => void q.refetch()}><RefreshCw aria-hidden="true" />{q.isFetching ? "Reading" : "Read again"}</button>{d && <span className="ap-fine">Read {stampLabel(d.generated_at)}</span>}</div>
      {q.isPending || gone ? <div className="ap-skel" aria-busy="true" /> : q.isError && !d ? <Failed retry={() => void q.refetch()}>{q.error.message}</Failed> : u && d && <>
        {q.isError && <div className="ap-banner warn"><span>The newest read failed. These figures are from {stampLabel(d.generated_at)}.</span></div>}
        <dl className="ap-facts">
          <div><dt>Requests</dt><dd>{u.total.toLocaleString("en-US")}<small>In the last {RANGE_LABEL[range]}</small></dd></div>
          <div><dt>Refused or failed</dt><dd>{u.errors.toLocaleString("en-US")}<small>{u.total ? `${((u.errors / u.total) * 100).toFixed(1)}% of requests` : "No requests yet"}</small></dd></div>
          <div><dt>Average time</dt><dd>{u.avg_ms == null ? "No data" : `${u.avg_ms} ms`}<small>Measured on the server</small></dd></div>
          <div><dt>95% finish within</dt><dd>{u.p95_ms == null ? "No data" : `${u.p95_ms} ms`}<small>Measured on the server</small></dd></div>
        </dl>
        <p className="ap-fine">{since ? `The log on record starts ${stampLabel(since)}. ` : "Nothing has been logged yet. "}Rows are deleted after 30 days. Keys, addresses, search text and user details are never logged.</p>
        <section className="ap-panel"><h2>Requests per {u.unit}</h2>{u.total ? <div className="nx"><Columns label={`Requests per ${u.unit}`} unit="requests" height={200} cols={fillBuckets(u, range, Date.parse(d.generated_at)).map((b, i, all) => ({ key: b.at, label: stampLabel(b.at), tick: u.unit === "hour" ? `${b.at.slice(11, 13)}:00` : stampLabel(b.at).replace(/,.*/, ""), value: b.requests, partial: i === all.length - 1, parts: [{ name: "Answered", value: b.requests - b.errors, tone: "var(--blue)" }, { name: "Refused or failed", value: b.errors, tone: "var(--bad)" }] }))} /></div> : <p className="ap-note">No V2 requests in this period.</p>}</section>
        <div className="ap-two">
          <section className="ap-panel"><h2>By endpoint</h2>{u.endpoints.length ? <div className="ap-scroll" tabIndex={0} role="region" aria-label="Requests by endpoint"><table className="ap-table"><thead><tr><th scope="col">Endpoint</th><th scope="col" className="r">Requests</th><th scope="col" className="r">Errors</th><th scope="col" className="r">Average</th></tr></thead><tbody>{u.endpoints.map((e) => <tr key={e.endpoint}><td><code>{e.endpoint}</code></td><td className="r">{e.requests.toLocaleString("en-US")}</td><td className="r">{e.errors.toLocaleString("en-US")}</td><td className="r" style={{ whiteSpace: "nowrap" }}>{e.avg_ms} ms</td></tr>)}</tbody></table></div> : <p className="ap-note">No requests in this period.</p>}</section>
          <section className="ap-panel"><h2>Errors</h2>{u.error_codes.length ? <div className="ap-scroll" tabIndex={0} role="region" aria-label="Errors by code"><table className="ap-table"><thead><tr><th scope="col">Status and code</th><th scope="col" className="r">Count</th><th scope="col" className="r">Latest</th></tr></thead><tbody>{u.error_codes.map((e) => <tr key={`${e.status}${e.code}`}><td>{e.status} <code>{e.code}</code></td><td className="r">{e.count.toLocaleString("en-US")}</td><td className="r" style={{ whiteSpace: "nowrap" }}>{ago(e.last_at, now)}</td></tr>)}</tbody></table></div> : <p className="ap-note">No errors in this period.</p>}</section>
        </div>
        <section className="ap-panel"><h2>Datasets</h2><div className="ap-scroll" tabIndex={0} role="region" aria-label="Datasets"><table className="ap-table"><thead><tr><th scope="col">Dataset</th><th scope="col" className="r">Records</th><th scope="col">Last updated</th></tr></thead><tbody>{d.datasets.map((x) => <tr key={x.name}><td>{x.name}<div className="ap-fine">{x.about}</div></td><td className="r">{x.records == null ? "Not readable" : x.records.toLocaleString("en-US")}</td><td>{x.updated ? <>{ago(x.updated, now)}<div className="ap-fine">{stampLabel(x.updated)}</div></> : x.records == null ? "Not readable" : "Never"}</td></tr>)}</tbody></table></div></section>
      </>}
    </div>
  </main>;
}
