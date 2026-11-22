import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { meta } from "@/components/site/SiteLayout";
import { PROGRAMS, officialUrl } from "@/rewards/programs";
import { RewardsShell } from "@/rewards/RewardsShell";
import { useSaved } from "@/rewards/useSaved";

export const Route = createFileRoute("/rewards/$programId")({
  loader: ({ params }) => { const p = PROGRAMS.find((x) => x.id === params.programId); if (!p) throw notFound(); return p; },
  head: ({ loaderData }) => meta(loaderData ? `${loaderData.title} | Infiniti Rewards` : "Program | Infiniti Rewards", loaderData?.about.slice(0, 155) ?? "Canton ecosystem reward program."),
  notFoundComponent: () => <RewardsShell><div className="rw"><p>Program not found. <Link to="/app/rewards">Back to Rewards</Link></p></div></RewardsShell>,
  component: Detail,
});

function Detail() {
  const p = Route.useLoaderData(); const [saved, setSaved] = useSaved(); const st = saved[p.id];
  return (
    <RewardsShell savedCount={Object.keys(saved).length}>
      <div className="rw" style={{ maxWidth: 900 }}>
        <Link to="/app/rewards" style={{ fontSize: 14, opacity: .7 }}>← All programs</Link>
        <section className="rw-hero" style={{ marginTop: 16 }}>
          <div className="rw-eyebrow">{p.category} · {p.company}</div>
          <h1 style={{ fontSize: 36 }}>{p.title}</h1>
          <p style={{ marginTop: 14 }}>{p.about}</p>
          <div className="rw-actions">
            <a href={officialUrl(p)} target="_blank" rel="noopener noreferrer" className="rw-btn primary">Go to Official Program <ArrowUpRight size={17} /></a>
            {(["saved", "interested", "participated"] as const).map((v) => (
              <button key={v} className={`rw-btn${st === v ? " primary" : ""}`} onClick={() => setSaved(p.id, st === v ? null : v)}>{v[0]!.toUpperCase() + v.slice(1)}</button>))}
          </div>
        </section>
        <section className="rw-panel" style={{ marginTop: 18 }}><h2>Reward summary</h2>
          <p><b style={{ color: "#e6ff6a" }}>{p.reward}</b>{p.rewardUsd ? ` (≈ ${p.rewardUsd})` : ""}</p>
          <p>{p.howTo || "Complete the campaign tasks on the company's official page to qualify."}</p>
          <p>Status: {p.status} · {p.dates ?? "Ongoing"} · Difficulty: {p.difficulty} · {p.participants.toLocaleString()} participants</p>
          <p style={{ fontSize: 13 }}>Third-party program operated by {p.company}. Check the official page for current terms.</p></section>
      </div>
    </RewardsShell>
  );
}
