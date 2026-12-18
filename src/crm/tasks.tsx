import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Check, Pencil, Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { teamLabel, type TeamMember } from "./api";
import { Avatar, fmtDate } from "./ui";

export type TaskRow = {
  id: string;
  title: string;
  due_date: string | null;
  done: boolean;
  assignee_id: string | null;
  contact?: { github_login: string; name: string | null; avatar_url: string | null } | null;
};

type Act = (fn: () => PromiseLike<unknown>) => Promise<boolean>;

export const todayISO = () => new Date().toISOString().slice(0, 10);

/** One follow-up task: tick it off, edit its title and due date, or delete it. */
export function TaskItem({
  t,
  team,
  act,
  showContact = false,
}: {
  t: TaskRow;
  team: TeamMember[] | undefined;
  act: Act;
  showContact?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(t.title);
  const [due, setDue] = useState(t.due_date ?? "");
  const late = !t.done && !!t.due_date && t.due_date < todayISO();

  if (editing)
    return (
      <li className="is-editing">
        <form
          className="crm-form is-tight"
          onSubmit={(e) => {
            e.preventDefault();
            if (!title.trim()) return;
            void act(() =>
              supabase
                .from("crm_tasks")
                .update({ title: title.trim(), due_date: due || null })
                .eq("id", t.id),
            ).then((ok) => ok && setEditing(false));
          }}
        >
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            aria-label="Task"
            required
            autoFocus
          />
          <div className="crm-row">
            <Input
              type="date"
              value={due}
              onChange={(e) => setDue(e.target.value)}
              aria-label="Due date"
            />
            <button className="crm-btn crm-btn-primary" type="submit" disabled={!title.trim()}>
              Save
            </button>
            <button
              className="crm-btn crm-btn-quiet"
              type="button"
              onClick={() => {
                setTitle(t.title);
                setDue(t.due_date ?? "");
                setEditing(false);
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      </li>
    );

  return (
    <li className={t.done ? "is-done" : undefined}>
      <button
        className="crm-tick"
        aria-pressed={t.done}
        aria-label={t.done ? `Reopen “${t.title}”` : `Mark “${t.title}” done`}
        onClick={() =>
          void act(() =>
            supabase
              .from("crm_tasks")
              .update({ done: !t.done, done_at: t.done ? null : new Date().toISOString() })
              .eq("id", t.id),
          )
        }
      >
        {t.done && <Check size={13} />}
      </button>
      <span>
        <b>{t.title}</b>
        <small className={late ? "crm-late" : "crm-muted"}>
          {t.due_date ? `${late ? "Overdue · due" : "Due"} ${fmtDate(t.due_date)}` : "No due date"}{" "}
          · {teamLabel(team, t.assignee_id)}
        </small>
      </span>
      {showContact && t.contact && (
        <Link
          to="/crm/contacts/$login"
          params={{ login: t.contact.github_login }}
          className="crm-who is-small"
        >
          <Avatar src={t.contact.avatar_url} name={t.contact.github_login} size={24} />
          <span>{t.contact.name || t.contact.github_login}</span>
        </Link>
      )}
      <span className="crm-row-actions">
        <button
          className="crm-icon-btn"
          aria-label={`Edit “${t.title}”`}
          title="Edit"
          onClick={() => setEditing(true)}
        >
          <Pencil size={14} />
        </button>
        <button
          className="crm-icon-btn is-danger"
          aria-label={`Delete “${t.title}”`}
          title="Delete"
          onClick={() => {
            if (window.confirm(`Delete the task “${t.title}”?`))
              void act(() => supabase.from("crm_tasks").delete().eq("id", t.id));
          }}
        >
          <Trash2 size={14} />
        </button>
      </span>
    </li>
  );
}
