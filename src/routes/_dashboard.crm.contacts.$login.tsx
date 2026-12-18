import { useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Pencil, Trash2, X as Close } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { KitSelect } from "@/components/ui/kit-select";
import { supabase } from "@/integrations/supabase/client";
import {
  ACTIVITY_KINDS,
  ACTIVITY_LABEL,
  getContact,
  logActivity,
  setStage,
  STAGES,
  STAGE_LABEL,
  teamLabel,
  updateContacts,
  type ActivityKind,
  type Contact,
  type Stage,
} from "@/crm/api";
import { TaskItem, type TaskRow } from "@/crm/tasks";
import {
  Avatar,
  Empty,
  ErrLine,
  fmtDate,
  fmtNum,
  ReachButtons,
  StageBadge,
  useAct,
  useSession,
  useTeam,
} from "@/crm/ui";

export const Route = createFileRoute("/_dashboard/crm/contacts/$login")({ component: ContactPage });

type Detail = {
  repo: string;
  org: string;
  contributions: number;
  canton_core: boolean;
  last_activity: string | null;
};

function ContactPage() {
  const { login } = Route.useParams();
  const contact = useQuery({
    queryKey: ["crm", "contact", login],
    queryFn: () => getContact(login),
  });
  if (contact.isPending)
    return (
      <div className="crm-page">
        <p className="crm-muted" role="status">
          Loading @{login}…
        </p>
      </div>
    );
  if (contact.isError)
    return (
      <div className="crm-page">
        <Empty title="This contact didn't load">{(contact.error as Error).message}</Empty>
      </div>
    );
  if (!contact.data)
    return (
      <div className="crm-page">
        <Empty title={`@${login} isn't in the CRM`}>
          <Link to="/crm">Back to the Developer Directory</Link>
        </Empty>
      </div>
    );
  return <ContactView c={contact.data} />;
}

function ContactView({ c }: { c: Contact }) {
  const team = useTeam();
  const { act, err } = useAct();
  const [allRepos, setAllRepos] = useState(false);
  const detail = (Array.isArray(c.contributions_detail)
    ? c.contributions_detail
    : []) as unknown as Detail[];
  const facts: [string, React.ReactNode][] = [
    ["Company", c.company],
    ["Location", c.location],
    [
      "Website",
      c.blog ? (
        <a
          href={/^https?:/i.test(c.blog) ? c.blog : `https://${c.blog}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          {c.blog.replace(/^https?:\/\//, "")}
        </a>
      ) : null,
    ],
    [
      "Public email",
      c.public_email ? <a href={`mailto:${c.public_email}`}>{c.public_email}</a> : null,
    ],
    [
      "X",
      c.twitter_username ? (
        <a href={`https://x.com/${c.twitter_username}`} target="_blank" rel="noopener noreferrer">
          @{c.twitter_username}
        </a>
      ) : null,
    ],
    ["Followers", fmtNum(c.followers)],
    ["Public repos", fmtNum(c.public_repos)],
    ["On GitHub since", fmtDate(c.github_created_at)],
    ["Roles", c.roles.map((r) => r.replace("_", " ")).join(", ")],
  ];
  return (
    <div className="crm-page crm-detail">
      <Link to="/crm" className="crm-back">
        <ArrowLeft size={15} />
        Developer Directory
      </Link>
      <header className="crm-person">
        <Avatar src={c.avatar_url} name={c.github_login} size={72} />
        <div>
          <h1>{c.name || c.github_login}</h1>
          <p className="crm-muted">
            @{c.github_login} · {fmtNum(c.contributions)} contributions across {c.repo_count}{" "}
            tracked {c.repo_count === 1 ? "repository" : "repositories"}
            {c.last_activity ? ` · last active ${fmtDate(c.last_activity)}` : ""}
          </p>
          {c.bio && <p className="crm-bio">{c.bio}</p>}
        </div>
        <ReachButtons contact={c} />
      </header>

      <div className="crm-cols">
        <div className="crm-col-main">
          <section className="crm-panel" aria-labelledby="h-profile">
            <h2 id="h-profile">GitHub profile</h2>
            <dl className="crm-facts">
              {facts.map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v || <span className="crm-muted">—</span>}</dd>
                </div>
              ))}
            </dl>
          </section>
          <Activity c={c} />
          <section className="crm-panel" aria-labelledby="h-contrib">
            <h2 id="h-contrib">Canton contributions</h2>
            {detail.length === 0 ? (
              <p className="crm-muted">
                {c.roles.includes("contributor")
                  ? "No contribution detail recorded."
                  : `Listed as ${c.roles.map((r) => r.replace("_", " ")).join(" and ")} of ${c.orgs.join(", ")}; no commits in a tracked repository.`}
              </p>
            ) : (
              <div className="crm-table-wrap">
                <table className="crm-table">
                  <thead>
                    <tr>
                      <th>Repository</th>
                      <th className="crm-num">Contributions</th>
                      <th>Last commit</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(allRepos ? detail : detail.slice(0, 10)).map((d) => (
                      <tr key={d.repo}>
                        <td>
                          <a
                            href={`https://github.com/${d.repo}`}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {d.repo}
                          </a>
                          {d.canton_core && <em className="crm-core">core</em>}
                        </td>
                        <td className="crm-num">{fmtNum(d.contributions)}</td>
                        <td className="crm-nowrap">{fmtDate(d.last_activity)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {detail.length > 10 && (
                  <button className="crm-link crm-more-rows" onClick={() => setAllRepos((v) => !v)}>
                    {allRepos ? "Show the top 10 only" : `Show all ${detail.length} repositories`}
                  </button>
                )}
              </div>
            )}
            {c.orgs.length > 0 && (
              <p className="crm-muted crm-orgs">
                Organisations:{" "}
                {c.orgs.map((o, i) => (
                  <span key={o}>
                    {i ? ", " : ""}
                    <a href={`https://github.com/${o}`} target="_blank" rel="noopener noreferrer">
                      {o}
                    </a>
                  </span>
                ))}
              </p>
            )}
          </section>
        </div>
        <aside className="crm-col-side">
          <section className="crm-panel" aria-labelledby="h-deal">
            <h2 id="h-deal">Pipeline</h2>
            <label className="crm-field">
              Stage
              <KitSelect
                value={c.stage}
                onChange={(e) => void act(() => setStage([c], e.target.value as Stage))}
              >
                {STAGES.map((s) => (
                  <option key={s} value={s}>
                    {STAGE_LABEL[s]}
                  </option>
                ))}
              </KitSelect>
            </label>
            <label className="crm-field">
              Owner
              <KitSelect
                value={c.owner_id ?? ""}
                onChange={(e) =>
                  void act(() => updateContacts([c.id], { owner_id: e.target.value || null }))
                }
              >
                <option value="">Unassigned</option>
                {(team.data ?? []).map((m) => (
                  <option key={m.user_id} value={m.user_id}>
                    {teamLabel(team.data, m.user_id)}
                  </option>
                ))}
              </KitSelect>
            </label>
            <label className="crm-field">
              Next follow-up
              <Input
                type="date"
                value={c.next_follow_up ?? ""}
                onChange={(e) =>
                  void act(() => updateContacts([c.id], { next_follow_up: e.target.value || null }))
                }
              />
            </label>
            <Tags c={c} act={act} />
            <ErrLine err={err} />
            <p className="crm-muted crm-small">
              Now <StageBadge stage={c.stage} />
              {c.last_touched_at
                ? ` · last touched ${fmtDate(c.last_touched_at)}`
                : " · not contacted yet"}
            </p>
          </section>
          <Tasks c={c} />
          <Notes c={c} />
        </aside>
      </div>
    </div>
  );
}

type Act = (fn: () => PromiseLike<unknown>) => Promise<boolean>;

function Tags({ c, act }: { c: Contact; act: Act }) {
  const [v, setV] = useState("");
  const save = (tags: string[]) => act(() => updateContacts([c.id], { tags }));
  return (
    <div className="crm-field">
      <span>Tags</span>
      <div className="crm-tags is-edit">
        {c.tags.map((t) => (
          <button
            key={t}
            className="crm-chip"
            onClick={() => void save(c.tags.filter((x) => x !== t))}
            aria-label={`Remove tag ${t}`}
          >
            {t}
            <Close size={12} />
          </button>
        ))}
      </div>
      <form
        className="crm-inline"
        onSubmit={(e) => {
          e.preventDefault();
          const t = v.trim().toLowerCase();
          if (t && !c.tags.includes(t)) void save([...c.tags, t]);
          setV("");
        }}
      >
        <Input
          value={v}
          onChange={(e) => setV(e.target.value)}
          placeholder="Add a tag…"
          aria-label="New tag"
        />
        <button className="crm-btn" type="submit" disabled={!v.trim()}>
          Add
        </button>
      </form>
    </div>
  );
}

function Tasks({ c }: { c: Contact }) {
  const team = useTeam();
  const session = useSession();
  const { act, err } = useAct();
  const tasks = useQuery({
    queryKey: ["crm", "tasks", c.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("crm_tasks")
        .select("id,title,due_date,done,assignee_id")
        .eq("contact_id", c.id)
        .order("done")
        .order("due_date", { nullsFirst: false });
      if (error) throw error;
      return data as TaskRow[];
    },
  });
  const [title, setTitle] = useState("");
  const [due, setDue] = useState("");
  const [who, setWho] = useState<string>("");
  const add = async (e: FormEvent) => {
    e.preventDefault();
    const ok = await act(() =>
      supabase.from("crm_tasks").insert({
        contact_id: c.id,
        title: title.trim(),
        due_date: due || null,
        assignee_id: who || session?.user.id || null,
      }),
    );
    if (ok) {
      setTitle("");
      setDue("");
    }
  };
  const open = (tasks.data ?? []).filter((t) => !t.done).length;
  return (
    <section className="crm-panel" aria-labelledby="h-tasks">
      <h2 id="h-tasks">
        Follow-up tasks {open > 0 && <span className="crm-muted">{open} open</span>}
      </h2>
      {tasks.isError && <ErrLine err={(tasks.error as Error).message} />}
      <ul className="crm-tasklist">
        {(tasks.data ?? []).map((t) => (
          <TaskItem key={t.id} t={t} team={team.data} act={act} />
        ))}
      </ul>
      {tasks.data?.length === 0 && <p className="crm-muted crm-small">No tasks yet.</p>}
      <form className="crm-form is-tight" onSubmit={add}>
        <Input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Follow up about…"
          aria-label="Task"
          required
        />
        <div className="crm-row">
          <Input
            type="date"
            value={due}
            onChange={(e) => setDue(e.target.value)}
            aria-label="Due date"
          />
          <KitSelect value={who} onChange={(e) => setWho(e.target.value)} aria-label="Assignee">
            <option value="">{session ? "Me" : "Unassigned"}</option>
            {(team.data ?? [])
              .filter((m) => m.user_id !== session?.user.id)
              .map((m) => (
                <option key={m.user_id} value={m.user_id}>
                  {teamLabel(team.data, m.user_id)}
                </option>
              ))}
          </KitSelect>
        </div>
        <ErrLine err={err} />
        <button className="crm-btn" type="submit" disabled={!title.trim()}>
          Add task
        </button>
      </form>
    </section>
  );
}

type NoteRow = { id: string; body: string; author_id: string | null; created_at: string };

function NoteItem({ n, act, who }: { n: NoteRow; act: Act; who: string }) {
  const [editing, setEditing] = useState(false);
  const [body, setBody] = useState(n.body);
  if (editing)
    return (
      <li>
        <form
          className="crm-form is-tight"
          onSubmit={(e) => {
            e.preventDefault();
            if (!body.trim()) return;
            void act(() =>
              supabase.from("crm_notes").update({ body: body.trim() }).eq("id", n.id),
            ).then((ok) => ok && setEditing(false));
          }}
        >
          <Textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            aria-label="Edit note"
            rows={3}
            required
            autoFocus
          />
          <div className="crm-row">
            <button className="crm-btn crm-btn-primary" type="submit" disabled={!body.trim()}>
              Save
            </button>
            <button
              className="crm-btn crm-btn-quiet"
              type="button"
              onClick={() => {
                setBody(n.body);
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
    <li>
      <p>{n.body}</p>
      <div className="crm-note-foot">
        <small className="crm-muted">
          {who} · {fmtDate(n.created_at)}
        </small>
        <span className="crm-row-actions">
          <button
            className="crm-icon-btn"
            aria-label="Edit note"
            title="Edit"
            onClick={() => setEditing(true)}
          >
            <Pencil size={14} />
          </button>
          <button
            className="crm-icon-btn is-danger"
            aria-label="Delete note"
            title="Delete"
            onClick={() => {
              if (window.confirm("Delete this note?"))
                void act(() => supabase.from("crm_notes").delete().eq("id", n.id));
            }}
          >
            <Trash2 size={14} />
          </button>
        </span>
      </div>
    </li>
  );
}

function Notes({ c }: { c: Contact }) {
  const team = useTeam();
  const { act, err } = useAct();
  const notes = useQuery({
    queryKey: ["crm", "notes", c.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("crm_notes")
        .select("id,body,author_id,created_at")
        .eq("contact_id", c.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as NoteRow[];
    },
  });
  const [body, setBody] = useState("");
  const add = async (e: FormEvent) => {
    e.preventDefault();
    const ok = await act(() =>
      supabase.from("crm_notes").insert({ contact_id: c.id, body: body.trim() }),
    );
    if (ok) setBody("");
  };
  return (
    <section className="crm-panel" aria-labelledby="h-notes">
      <h2 id="h-notes">Notes</h2>
      <form className="crm-form is-tight" onSubmit={add}>
        <Textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="What should the team know?"
          aria-label="Note"
          rows={3}
          required
        />
        <ErrLine err={err} />
        <button className="crm-btn" type="submit" disabled={!body.trim()}>
          Save note
        </button>
      </form>
      {notes.isError && <ErrLine err={(notes.error as Error).message} />}
      <ul className="crm-notes">
        {(notes.data ?? []).map((n) => (
          <NoteItem key={n.id} n={n} act={act} who={teamLabel(team.data, n.author_id)} />
        ))}
      </ul>
    </section>
  );
}

function Activity({ c }: { c: Contact }) {
  const team = useTeam();
  const { act, err } = useAct();
  const log = useQuery({
    queryKey: ["crm", "activity", c.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("crm_activities")
        .select("*")
        .eq("contact_id", c.id)
        .order("occurred_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return data;
    },
  });
  const [kind, setKind] = useState<ActivityKind>("call");
  const [summary, setSummary] = useState("");
  const [when, setWhen] = useState("");
  const add = async (e: FormEvent) => {
    e.preventDefault();
    const ok = await act(async () => {
      await logActivity([
        {
          contact_id: c.id,
          kind,
          summary: summary.trim() || null,
          ...(when ? { occurred_at: new Date(when + "T12:00:00").toISOString() } : {}),
        },
      ]);
      await updateContacts([c.id], { last_touched_at: new Date().toISOString() });
      if (c.stage === "new" && kind !== "note") await setStage([c], "contacted");
    });
    if (ok) {
      setSummary("");
      setWhen("");
    }
  };
  return (
    <section className="crm-panel" aria-labelledby="h-activity">
      <h2 id="h-activity">Activity</h2>
      <form className="crm-form crm-logform" onSubmit={add}>
        <KitSelect
          value={kind}
          onChange={(e) => setKind(e.target.value as ActivityKind)}
          aria-label="Kind of touch"
        >
          {ACTIVITY_KINDS.filter((k) => k !== "stage_change").map((k) => (
            <option key={k} value={k}>
              {ACTIVITY_LABEL[k]}
            </option>
          ))}
        </KitSelect>
        <Input
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          placeholder="What happened…"
          aria-label="Summary"
        />
        <Input
          type="date"
          value={when}
          max={new Date().toISOString().slice(0, 10)}
          onChange={(e) => setWhen(e.target.value)}
          aria-label="When it happened (leave empty for now)"
          title="When it happened (leave empty for now)"
        />
        <button className="crm-btn" type="submit">
          Log it
        </button>
      </form>
      <ErrLine err={err} />
      {log.isError && <ErrLine err={(log.error as Error).message} />}
      {log.data?.length === 0 ? (
        <p className="crm-muted crm-small">
          Nothing logged yet. Opening GitHub, X or email from this page logs the touch for you.
        </p>
      ) : (
        <ol className="crm-timeline">
          {(log.data ?? []).map((a) => (
            <li key={a.id}>
              <span className={`crm-kind crm-kind-${a.kind}`}>
                {ACTIVITY_LABEL[a.kind as ActivityKind] ?? a.kind}
              </span>
              <span>{a.summary || <span className="crm-muted">No summary</span>}</span>
              <small className="crm-muted crm-nowrap">
                {teamLabel(team.data, a.actor_id)} ·{" "}
                {new Date(a.occurred_at).toLocaleString("en-GB", {
                  day: "numeric",
                  month: "short",
                  year:
                    new Date(a.occurred_at).getFullYear() === new Date().getFullYear()
                      ? undefined
                      : "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </small>
              {a.kind === "stage_change" ? (
                <span aria-hidden="true" />
              ) : (
                <button
                  className="crm-icon-btn is-danger"
                  aria-label={`Delete this ${ACTIVITY_LABEL[a.kind as ActivityKind] ?? a.kind} entry`}
                  title="Delete entry"
                  onClick={() => {
                    if (window.confirm("Delete this activity entry?"))
                      void act(() => supabase.from("crm_activities").delete().eq("id", a.id));
                  }}
                >
                  <Trash2 size={14} />
                </button>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
