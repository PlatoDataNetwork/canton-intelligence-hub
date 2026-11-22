import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { SiteLayout, meta } from "@/components/site/SiteLayout";
import { PROGRAMS } from "@/rewards/programs";
import { useSaved } from "@/rewards/useSaved";
import "@/rewards/rewards.css";

export const Route = createFileRoute("/rewards/$programId")({
  loader: ({ params }) => { const p = PROGRAMS.find((x) => x.id === params.programId); if (!p) throw notFound(); return p; },
  head: ({ loaderData }) => meta(loaderData ? `${loaderData.title} — ${loaderData.project} | Infiniti Rewards` : "Program | Infiniti Rewards", loaderData?.summary ?? "Canton ecosystem reward program."),
  notFoundComponent: () => <SiteLayout><div className="rw"><p>Program not found. <Link to="/rewards">Back to Rewards</Link></p></div></SiteLayout>,
  component: Detail,
});

function Detail() {
  const p = Route.useLoaderData(); const [saved, setSaved] = useSaved(); const st = saved[p.id];
  return (
    <SiteLayout>
      <div className="rw" style={{ maxWidth: 860 }}>
        <Link to="/rewards" style={{ fontSize: 14, opacity: .7 }}>← All programs</Link>
        <div className="site-eyebrow" style={{ marginTop: 16 }}>{p.category} · {p.project}</div>
        <h1 className="site-h1" style={{ textAlign: "left" }}>{p.title}</h1>
        <p className="site-p">{p.summary}</p>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", margin: "20px 0" }}>
          <a href={p.url} target="_blank" rel="noopener noreferrer" className="rw-btn primary">Participate in Program</a>
          {(["saved", "interested", "participated"] as const).map((v) => (
            <button key={v} className={`rw-pill${st === v ? " on" : ""}`} onClick={() => setSaved(p.id, st === v ? null : v)}>{v[0]!.toUpperCase() + v.slice(1)}</button>))}
        </div>
        <section className="rw-panel"><h2>Program overview</h2>
          <p><b>Reward:</b> {p.reward}</p><p><b>Eligibility:</b> {p.eligibility}</p>
          <p><b>Status:</b> {p.status}{p.deadline ? ` — ends ${p.deadline}` : ""}</p>
          <p style={{ fontSize: 13, opacity: .7 }}>Third-party program operated by {p.operator}. Participation status is self-reported.</p></section>
        <section className="rw-panel"><h2>How to participate</h2><ol>{p.steps.map((s) => <li key={s}>{s}</li>)}</ol></section>
        <section className="rw-panel"><h2>About {p.project}</h2><p>{p.about}</p>
          <a href={p.website} target="_blank" rel="noopener noreferrer">Official website ↗</a></section>
      </div>
    </SiteLayout>
  );
}
