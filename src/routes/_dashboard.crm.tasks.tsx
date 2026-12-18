import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { KitSelect } from "@/components/ui/kit-select";
import { supabase } from "@/integrations/supabase/client";
import { teamLabel } from "@/crm/api";
import { TaskItem, todayISO, type TaskRow } from "@/crm/tasks";
import { Empty, ErrLine, useAct, useSession, useTeam } from "@/crm/ui";

export const Route = createFileRoute("/_dashboard/crm/tasks")({ component: TasksPage });

type Row = TaskRow;

function TasksPage() {
  const team = useTeam();
  const { act, err } = useAct();
  const session = useSession();
  const [who, setWho] = useState("all");
  const [show, setShow] = useState<"open" | "done">("open");
  const tasks = useQuery({
    queryKey: ["crm", "tasklist", who, show, session?.user.id],
    enabled: session !== undefined,
    queryFn: async () => {
      let q = supabase
        .from("crm_tasks")
        .select(
          "id,title,due_date,done,assignee_id,contact:crm_contacts(github_login,name,avatar_url)",
        )
        .eq("done", show === "done");
      if (who === "me" && session) q = q.eq("assignee_id", session.user.id);
      else if (who === "none") q = q.is("assignee_id", null);
      else if (who !== "all") q = q.eq("assignee_id", who);
      const { data, error } = await q
        .order(show === "done" ? "done_at" : "due_date", {
          ascending: show === "open",
          nullsFirst: false,
        })
        .limit(500);
      if (error) throw error;
      return data as unknown as Row[];
    },
  });
  const today = todayISO();
  const in7 = new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10);
  const groups: [string, Row[]][] =
    show === "done"
      ? [["Done", tasks.data ?? []]]
      : [
          ["Overdue", (tasks.data ?? []).filter((t) => t.due_date && t.due_date < today)],
          ["Today", (tasks.data ?? []).filter((t) => t.due_date === today)],
          [
            "Next 7 days",
            (tasks.data ?? []).filter((t) => t.due_date && t.due_date > today && t.due_date <= in7),
          ],
          ["Later", (tasks.data ?? []).filter((t) => t.due_date && t.due_date > in7)],
          ["No due date", (tasks.data ?? []).filter((t) => !t.due_date)],
        ];
  return (
    <div className="crm-page">
      <div className="crm-head">
        <div>
          <h1>Tasks</h1>
          <p className="crm-muted">
            Follow-ups across every contact. Add new ones from a contact's page; contacts with a
            follow-up date due are in the{" "}
            <Link to="/crm" search={{ due: true }} className="crm-inline-link">
              Developer Directory
            </Link>
            .
          </p>
        </div>
        <div className="crm-head-actions">
          <KitSelect aria-label="Assignee" value={who} onChange={(e) => setWho(e.target.value)}>
            {session && <option value="me">Assigned to me</option>}
            <option value="all">Everyone</option>
            <option value="none">Unassigned</option>
            {(team.data ?? [])
              .filter((m) => m.user_id !== session?.user.id)
              .map((m) => (
                <option key={m.user_id} value={m.user_id}>
                  {teamLabel(team.data, m.user_id)}
                </option>
              ))}
          </KitSelect>
          <KitSelect
            aria-label="Status"
            value={show}
            onChange={(e) => setShow(e.target.value as "open" | "done")}
          >
            <option value="open">Open</option>
            <option value="done">Done</option>
          </KitSelect>
        </div>
      </div>
      {tasks.isPending && (
        <p className="crm-muted" role="status">
          Loading tasks…
        </p>
      )}
      <ErrLine err={err} />
      {tasks.isError && <Empty title="Tasks didn't load">{(tasks.error as Error).message}</Empty>}
      {tasks.data?.length === 0 && (
        <Empty title={show === "open" ? "Nothing to follow up" : "No finished tasks"}>
          {show === "open"
            ? "Open a contact and add a follow-up task with a due date; it lands here."
            : "Tasks you tick off show up here."}
        </Empty>
      )}
      {groups
        .filter(([, rows]) => rows.length)
        .map(([label, rows]) => (
          <section key={label} className="crm-panel" aria-labelledby={`t-${label}`}>
            <h2 id={`t-${label}`} className={label === "Overdue" ? "crm-late" : undefined}>
              {label} <span className="crm-muted">{rows.length}</span>
            </h2>
            <ul className="crm-tasklist is-wide">
              {rows.map((t) => (
                <TaskItem key={t.id} t={t} team={team.data} act={act} showContact />
              ))}
            </ul>
          </section>
        ))}
    </div>
  );
}
