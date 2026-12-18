import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Download, Pencil } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { KitSelect } from "@/components/ui/kit-select";
import { supabase } from "@/integrations/supabase/client";
import type { Contact } from "@/crm/api";
import { exportRows } from "@/crm/export";
import {
  Avatar,
  Empty,
  ErrLine,
  fmtNum,
  ReachButtons,
  StageBadge,
  useAct,
  useTeam,
} from "@/crm/ui";

export const Route = createFileRoute("/_dashboard/crm/campaigns_/$id")({ component: CampaignPage });

const MEMBER_STATUS = ["queued", "sent", "replied", "skipped"] as const;
const CHANNELS = ["Email", "X", "GitHub", "Mixed"] as const;

function CampaignPage() {
  const { id } = Route.useParams();
  const team = useTeam();
  const navigate = useNavigate();
  const camp = useQuery({
    queryKey: ["crm", "campaign", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("crm_campaigns")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const members = useQuery({
    queryKey: ["crm", "campaign-members", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("crm_campaign_members")
        .select("status,added_at,contact:crm_contacts(*)")
        .eq("campaign_id", id)
        .order("added_at")
        .limit(5000);
      if (error) throw error;
      return data as unknown as { status: string; added_at: string; contact: Contact }[];
    },
  });
  const [status, setStatus] = useState("");
  const [editing, setEditing] = useState(false);
  const { act: run, err } = useAct();
  const act = (p: PromiseLike<unknown>) => run(() => p);
  if (camp.isPending)
    return (
      <div className="crm-page">
        <p className="crm-muted" role="status">
          Loading campaign…
        </p>
      </div>
    );
  if (camp.isError)
    return (
      <div className="crm-page">
        <Empty title="This campaign didn't load">{(camp.error as Error).message}</Empty>
      </div>
    );
  if (!camp.data)
    return (
      <div className="crm-page">
        <Empty title="Campaign not found">
          <Link to="/crm/campaigns">Back to campaigns</Link>
        </Empty>
      </div>
    );
  const c = camp.data;
  const rows = (members.data ?? []).filter((m) => m.contact && (!status || m.status === status));
  const counts = Object.fromEntries(
    MEMBER_STATUS.map((s) => [s, (members.data ?? []).filter((m) => m.status === s).length]),
  );
  return (
    <div className="crm-page">
      <Link to="/crm/campaigns" className="crm-back">
        <ArrowLeft size={15} />
        Campaigns
      </Link>
      {editing ? (
        <CampaignForm
          c={c}
          onCancel={() => setEditing(false)}
          onSave={(patch) =>
            void act(supabase.from("crm_campaigns").update(patch).eq("id", id)).then(
              (ok) => ok && setEditing(false),
            )
          }
        />
      ) : null}
      <div className="crm-head" hidden={editing}>
        <div>
          <h1>{c.name}</h1>
          <p className="crm-muted">
            {[c.channel, c.description].filter(Boolean).join(" · ") || "No goal written yet."}
          </p>
        </div>
        <div className="crm-head-actions">
          <button className="crm-btn" onClick={() => setEditing(true)}>
            <Pencil size={15} />
            Edit
          </button>
          <KitSelect
            aria-label="Campaign status"
            value={c.status}
            onChange={(e) =>
              void act(
                supabase.from("crm_campaigns").update({ status: e.target.value }).eq("id", id),
              )
            }
          >
            <option value="draft">Draft</option>
            <option value="active">Active</option>
            <option value="done">Done</option>
          </KitSelect>
          <button
            className="crm-btn"
            disabled={!rows.length}
            onClick={() =>
              void exportRows(
                rows.map((r) => r.contact),
                "csv",
                team.data,
                `campaign-${c.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
              )
            }
          >
            <Download size={15} />
            CSV
          </button>
          <button
            className="crm-btn"
            disabled={!rows.length}
            onClick={() =>
              void exportRows(
                rows.map((r) => r.contact),
                "json",
                team.data,
                `campaign-${c.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
              )
            }
          >
            <Download size={15} />
            JSON
          </button>
          <button
            className="crm-btn crm-btn-danger"
            onClick={() => {
              if (window.confirm(`Delete “${c.name}”? Its contacts stay in the CRM.`))
                void act(supabase.from("crm_campaigns").delete().eq("id", id)).then(
                  (ok) => ok && void navigate({ to: "/crm/campaigns" }),
                );
            }}
          >
            Delete
          </button>
        </div>
      </div>
      <div className="crm-segs" role="group" aria-label="Filter by status">
        <button className={!status ? "is-on" : undefined} onClick={() => setStatus("")}>
          All <span>{fmtNum(members.data?.length ?? 0)}</span>
        </button>
        {MEMBER_STATUS.map((s) => (
          <button
            key={s}
            className={status === s ? "is-on" : undefined}
            onClick={() => setStatus(s)}
          >
            {s[0]!.toUpperCase() + s.slice(1)} <span>{counts[s]}</span>
          </button>
        ))}
      </div>
      <ErrLine err={err} />
      {members.isError && <ErrLine err={(members.error as Error).message} />}
      {members.data?.length === 0 ? (
        <Empty title="No one in this campaign yet">
          Go to <Link to="/crm">Developer Directory</Link>, filter, select rows and choose “Add to
          campaign”.
        </Empty>
      ) : (
        <div className="crm-table-wrap">
          <table className="crm-table">
            <thead>
              <tr>
                <th>Developer</th>
                <th className="crm-hide-sm">Stage</th>
                <th>Status</th>
                <th className="crm-hide-sm">
                  <span className="crm-sr">Reach</span>
                </th>
                <th>
                  <span className="crm-sr">Remove</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ contact: p, status: st }) => (
                <tr key={p.id}>
                  <td>
                    <Link
                      to="/crm/contacts/$login"
                      params={{ login: p.github_login }}
                      className="crm-who"
                    >
                      <Avatar src={p.avatar_url} name={p.github_login} />
                      <span>
                        <b>{p.name || p.github_login}</b>
                        <small translate="no">@{p.github_login}</small>
                      </span>
                    </Link>
                  </td>
                  <td className="crm-hide-sm">
                    <StageBadge stage={p.stage} />
                  </td>
                  <td>
                    <KitSelect
                      aria-label={`Status for ${p.github_login}`}
                      value={st}
                      onChange={(e) =>
                        void act(
                          supabase
                            .from("crm_campaign_members")
                            .update({ status: e.target.value })
                            .eq("campaign_id", id)
                            .eq("contact_id", p.id),
                        )
                      }
                    >
                      {MEMBER_STATUS.map((s) => (
                        <option key={s} value={s}>
                          {s[0]!.toUpperCase() + s.slice(1)}
                        </option>
                      ))}
                    </KitSelect>
                  </td>
                  <td className="crm-hide-sm">
                    <ReachButtons
                      contact={p}
                      compact
                      onLogged={() => {
                        if (st === "queued")
                          void act(
                            supabase
                              .from("crm_campaign_members")
                              .update({ status: "sent" })
                              .eq("campaign_id", id)
                              .eq("contact_id", p.id),
                          );
                      }}
                    />
                  </td>
                  <td>
                    <button
                      className="crm-link"
                      onClick={() =>
                        void act(
                          supabase
                            .from("crm_campaign_members")
                            .delete()
                            .eq("campaign_id", id)
                            .eq("contact_id", p.id),
                        )
                      }
                      aria-label={`Remove ${p.github_login} from campaign`}
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function CampaignForm({
  c,
  onSave,
  onCancel,
}: {
  c: { name: string; channel: string | null; description: string | null };
  onSave: (patch: { name: string; channel: string; description: string | null }) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(c.name);
  const [channel, setChannel] = useState(c.channel || "Email");
  const [description, setDescription] = useState(c.description ?? "");
  return (
    <form
      className="crm-panel crm-form crm-edit-camp"
      aria-label="Edit campaign"
      onSubmit={(e) => {
        e.preventDefault();
        if (name.trim())
          onSave({ name: name.trim(), channel, description: description.trim() || null });
      }}
    >
      <label className="crm-field">
        Name
        <Input value={name} onChange={(e) => setName(e.target.value)} required autoFocus />
      </label>
      <label className="crm-field">
        Channel
        <KitSelect value={channel} onChange={(e) => setChannel(e.target.value)}>
          {CHANNELS.map((x) => (
            <option key={x} value={x}>
              {x}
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
      <div className="crm-row">
        <button className="crm-btn crm-btn-primary" type="submit" disabled={!name.trim()}>
          Save campaign
        </button>
        <button className="crm-btn crm-btn-quiet" type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
