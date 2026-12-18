import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueries, useQueryClient } from "@tanstack/react-query";
import { KitSelect } from "@/components/ui/kit-select";
import {
  listContacts,
  setStage,
  STAGES,
  STAGE_LABEL,
  teamLabel,
  type Filters,
  type ListContact,
  type Stage,
} from "@/crm/api";
import { Avatar, fmtDate, fmtNum, useSession, useTeam } from "@/crm/ui";

export const Route = createFileRoute("/_dashboard/crm/pipeline")({ component: PipelinePage });

const PER = 40;

function PipelinePage() {
  const qc = useQueryClient();
  const team = useTeam();
  const session = useSession();
  const [owner, setOwner] = useState("");
  const [core, setCore] = useState(false);
  const [limits, setLimits] = useState<Record<Stage, number>>(
    () => Object.fromEntries(STAGES.map((s) => [s, PER])) as Record<Stage, number>,
  );
  const [drag, setDrag] = useState<ListContact | null>(null);
  const [over, setOver] = useState<Stage | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const base: Filters = {
    owner: owner === "me" ? session?.user.id : owner || undefined,
    core: core || undefined,
    sort: "last_touched_at",
  };
  const cols = useQueries({
    queries: STAGES.map((s) => ({
      queryKey: ["crm", "pipeline", s, base, limits[s]],
      queryFn: () =>
        listContacts(
          { ...base, stage: s, sort: s === "new" ? "contributions" : "last_touched_at" },
          0,
          limits[s] - 1,
        ),
    })),
  });

  const move = async (c: ListContact, to: Stage) => {
    setErr(null);
    try {
      await setStage([c], to);
      await qc.invalidateQueries({ queryKey: ["crm"] });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't move that contact.");
    }
  };

  return (
    <div className="crm-page">
      <div className="crm-head">
        <div>
          <h1>Pipeline</h1>
          <p className="crm-muted">
            Drag a card to another stage, or use its stage menu. Every move is logged on the
            contact.
          </p>
        </div>
        <div className="crm-head-actions">
          <KitSelect aria-label="Owner" value={owner} onChange={(e) => setOwner(e.target.value)}>
            <option value="">Everyone's contacts</option>
            {session && <option value="me">My contacts</option>}
            <option value="none">Unassigned</option>
            {(team.data ?? [])
              .filter((m) => m.user_id !== session?.user.id)
              .map((m) => (
                <option key={m.user_id} value={m.user_id}>
                  {teamLabel(team.data, m.user_id)}
                </option>
              ))}
          </KitSelect>
          <label className="crm-check">
            <input type="checkbox" checked={core} onChange={(e) => setCore(e.target.checked)} />
            Canton core only
          </label>
        </div>
      </div>
      {err && (
        <p className="crm-err" role="alert">
          {err}
        </p>
      )}
      <div className="crm-board">
        {STAGES.map((s, i) => {
          const q = cols[i]!;
          const rows = q.data?.rows ?? [];
          const count = q.data?.count ?? 0;
          return (
            <section
              key={s}
              className={`crm-lane${over === s ? " is-over" : ""}`}
              aria-labelledby={`lane-${s}`}
              onDragOver={(e) => {
                if (drag) {
                  e.preventDefault();
                  setOver(s);
                }
              }}
              onDragLeave={() => setOver((o) => (o === s ? null : o))}
              onDrop={(e) => {
                e.preventDefault();
                setOver(null);
                if (drag && drag.stage !== s) void move(drag, s);
                setDrag(null);
              }}
            >
              <h2 id={`lane-${s}`}>
                <span className={`crm-stage crm-stage-${s}`}>
                  <i aria-hidden="true" />
                  {STAGE_LABEL[s]}
                </span>
                <span className="crm-muted">{q.isPending ? "…" : fmtNum(count)}</span>
              </h2>
              <ul>
                {rows.map((c) => (
                  <li
                    key={c.id}
                    className="crm-card"
                    draggable
                    onDragStart={(e) => {
                      setDrag(c);
                      e.dataTransfer.effectAllowed = "move";
                      e.dataTransfer.setData("text/plain", c.github_login);
                    }}
                    onDragEnd={() => setDrag(null)}
                  >
                    <Link
                      to="/crm/contacts/$login"
                      params={{ login: c.github_login }}
                      className="crm-who"
                    >
                      <Avatar src={c.avatar_url} name={c.github_login} size={28} />
                      <span>
                        <b>{c.name || c.github_login}</b>
                        <small translate="no">@{c.github_login}</small>
                      </span>
                    </Link>
                    <p className="crm-muted crm-small">
                      {fmtNum(c.contributions)} contrib. · {c.company || c.orgs[0] || "—"}
                    </p>
                    <div className="crm-card-foot">
                      <small className="crm-muted">
                        {c.next_follow_up
                          ? `Follow up ${fmtDate(c.next_follow_up)}`
                          : teamLabel(team.data, c.owner_id)}
                      </small>
                      <KitSelect
                        aria-label={`Move ${c.github_login} to stage`}
                        value={c.stage}
                        onChange={(e) => void move(c, e.target.value as Stage)}
                      >
                        {STAGES.map((x) => (
                          <option key={x} value={x}>
                            {STAGE_LABEL[x]}
                          </option>
                        ))}
                      </KitSelect>
                    </div>
                  </li>
                ))}
              </ul>
              {!q.isPending && count === 0 && (
                <p className="crm-muted crm-small crm-lane-empty">
                  {s === "new" ? "Everyone has been contacted." : "Drop a contact here."}
                </p>
              )}
              {count > rows.length && (
                <button
                  className="crm-btn crm-btn-quiet"
                  onClick={() => setLimits((l) => ({ ...l, [s]: l[s] + PER }))}
                >
                  Show {Math.min(PER, count - rows.length)} more
                </button>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
