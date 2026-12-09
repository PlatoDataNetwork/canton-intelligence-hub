import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { z } from "zod";
import { meta } from "@/components/site/SiteLayout";
import { RewardsShell } from "@/rewards/RewardsShell";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/site/PageHeader";

export const Route = createFileRoute("/rewards/submit")({
  head: () => meta("List Your Program | Infiniti Rewards", "Submit a Canton ecosystem reward program for review and listing on Infiniti Rewards."),
  component: Submit,
});

const url = z.string().trim().url().max(300);
const schema = z.object({
  project_name: z.string().trim().min(1).max(120), project_website: url,
  program_name: z.string().trim().min(1).max(160), description: z.string().trim().min(1).max(2000),
  reward_details: z.string().trim().max(500), start_date: z.string(), end_date: z.string(),
  participation_url: url, contact_email: z.string().trim().email().max(200),
});

function Submit() {
  const [state, setState] = useState<"idle" | "sending" | "done">("idle"); const [err, setErr] = useState("");
  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setErr("");
    const r = schema.safeParse(Object.fromEntries(new FormData(e.currentTarget)));
    if (!r.success) { setErr(`Please check: ${r.error.issues[0]?.path.join(" ")}`); return; }
    setState("sending");
    const d = r.data;
    const { error } = await supabase.from("reward_submissions").insert({ ...d, reward_details: d.reward_details || null, start_date: d.start_date || null, end_date: d.end_date || null });
    if (error) { setErr("Couldn't send — please try again."); setState("idle"); } else setState("done");
  }
  return (
    <RewardsShell>
      <div className="rw" style={{ maxWidth: 820 }}>
        <Link to="/rewards" style={{ fontSize: 14, opacity: .7 }}>← All programs</Link>
        <PageHeader as="header" className="page-head-inset" eyebrow="Infiniti Rewards" primary="List your program." secondary="We review every submission." lede="Tell us about your rewards program below. Every submission is reviewed before it's published." />
        {state === "done" ? <div className="rw-panel"><h2>Thanks — received.</h2><p>We'll review it and reach out by email.</p></div> : (
          <form className="rw-form rw-panel" onSubmit={onSubmit} noValidate>
            <label>Project name<input name="project_name" required /></label>
            <label>Project website<input name="project_website" type="url" placeholder="https://" required /></label>
            <label className="full">Program name<input name="program_name" required /></label>
            <label className="full">Description<textarea name="description" rows={4} required /></label>
            <label className="full">Reward details<input name="reward_details" /></label>
            <label>Start date<input name="start_date" type="date" /></label>
            <label>End date<input name="end_date" type="date" /></label>
            <label>Participation URL<input name="participation_url" type="url" placeholder="https://" required /></label>
            <label>Contact email<input name="contact_email" type="email" required /></label>
            {err && <p className="full" role="alert" style={{ color: "var(--destructive, #f66)", margin: 0 }}>{err}</p>}
            <div className="full"><button className="rw-btn primary" disabled={state === "sending"}>{state === "sending" ? "Sending…" : "Submit for review"}</button></div>
          </form>)}
      </div>
    </RewardsShell>
  );
}
