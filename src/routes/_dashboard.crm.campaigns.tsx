import { useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { KitSelect } from "@/components/ui/kit-select";
import { supabase } from "@/integrations/supabase/client";
import { teamLabel } from "@/crm/api";
import { Empty, fmtDate, useTeam } from "@/crm/ui";

export const Route = createFileRoute("/_dashboard/crm/campaigns")({ component: CampaignsPage });

const CHANNELS = ["Email", "X", "GitHub", "Mixed"] as const;

function CampaignsPage() {
  const qc = useQueryClient();
  const team = useTeam();
  const list = useQuery({
    queryKey: ["crm", "campaigns", "full"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("crm_campaigns")
        .select("*, crm_campaign_members(status)")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [channel, setChannel] = useState<string>("Email");
  const [err, setErr] = useState<string | null>(null);
  const create = async (e: FormEvent) => {
    e.preventDefault();
    setErr(null);
    const { error } = await supabase
      .from("crm_campaigns")
      .insert({ name: name.trim(), description: description.trim() || null, channel });
    if (error) return setErr(error.message);
    setName("");
    setDescription("");
    void qc.invalidateQueries({ queryKey: ["crm", "campaigns"] });
  };
  return (
    <div className="crm-page">
      <div className="crm-head">
        <div>
          <h1>Campaigns</h1>
          <p className="crm-muted">
            Lists of contacts for one outreach push. Add people from the Developer Directory: select
            rows, then “Add to campaign”.
          </p>
        </div>
      </div>
      <div className="crm-cols">
        <div className="crm-col-main">
          {list.isPending && (
            <p className="crm-muted" role="status">
              Loading campaigns…
            </p>
          )}
          {list.isError && (
            <Empty title="Campaigns didn't load">{(list.error as Error).message}</Empty>
          )}
          {list.data?.length === 0 && (
            <Empty title="No campaigns yet">
              Create one on the right, then fill it from the contact list.
            </Empty>
          )}
          {(list.data?.length ?? 0) > 0 && (
            <div className="crm-table-wrap">
              <table className="crm-table">
                <thead>
                  <tr>
                    <th>Campaign</th>
                    <th>Channel</th>
                    <th>Status</th>
                    <th className="crm-num">Developers</th>
                    <th className="crm-num crm-hide-sm">Sent</th>
                    <th className="crm-num crm-hide-sm">Replied</th>
                    <th className="crm-hide-md">Created</th>
                  </tr>
                </thead>
                <tbody>
                  {list.data!.map((c) => {
                    const m = c.crm_campaign_members ?? [];
                    return (
                      <tr key={c.id}>
                        <td>
                          <Link
                            to="/crm/campaigns/$id"
                            params={{ id: c.id }}
                            className="crm-strong"
                          >
                            {c.name}
                          </Link>
                          {c.description && (
                            <small className="crm-muted crm-clip">{c.description}</small>
                          )}
                        </td>
                        <td>{c.channel || "—"}</td>
                        <td>
                          <span className={`crm-pill is-${c.status}`}>{c.status}</span>
                        </td>
                        <td className="crm-num">{m.length}</td>
                        <td className="crm-num crm-hide-sm">
                          {m.filter((x) => x.status === "sent" || x.status === "replied").length}
                        </td>
                        <td className="crm-num crm-hide-sm">
                          {m.filter((x) => x.status === "replied").length}
                        </td>
                        <td className="crm-hide-md crm-nowrap">
                          {fmtDate(c.created_at)} · {teamLabel(team.data, c.created_by)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <aside className="crm-col-side">
          <section className="crm-panel" aria-labelledby="h-new">
            <h2 id="h-new">New campaign</h2>
            <form className="crm-form is-tight" onSubmit={create}>
              <label className="crm-field">
                Name
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  placeholder="Daml SDK maintainers, Q1"
                />
              </label>
              <label className="crm-field">
                Channel
                <KitSelect value={channel} onChange={(e) => setChannel(e.target.value)}>
                  {CHANNELS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </KitSelect>
              </label>
              <label className="crm-field">
                Goal
                <Textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                  placeholder="Who it's for and what we're asking"
                />
              </label>
              {err && (
                <p className="crm-err" role="alert">
                  {err}
                </p>
              )}
              <button className="crm-btn crm-btn-primary" type="submit" disabled={!name.trim()}>
                Create campaign
              </button>
            </form>
          </section>
        </aside>
      </div>
    </div>
  );
}
