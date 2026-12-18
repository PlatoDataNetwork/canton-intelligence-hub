import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Download, X as Close } from "lucide-react";
import { Input } from "@/components/ui/input";
import { KitSelect } from "@/components/ui/kit-select";
import { supabase } from "@/integrations/supabase/client";
import {
  addTags,
  addToCampaign,
  allContacts,
  countContacts,
  listContacts,
  loadFacets,
  removeTag,
  setStage,
  sortAscending,
  SCOPES,
  SORTS,
  STAGES,
  STAGE_LABEL,
  teamLabel,
  updateContacts,
  type Contact,
  type Filters,
  type ListContact,
  type SortKey,
  type Stage,
} from "@/crm/api";
import { exportContacts } from "@/crm/export";
import { Avatar, Empty, fmtDate, fmtNum, ReachButtons, StageBadge, useTeam } from "@/crm/ui";

const PAGE = 50;
type Search = Filters & { page?: number | undefined };

export const Route = createFileRoute("/_dashboard/crm/")({
  validateSearch: (s: Record<string, unknown>): Search => {
    const str = (k: string) => (typeof s[k] === "string" && s[k] ? (s[k] as string) : undefined);
    const sort = str("sort");
    const reach = str("reach");
    return {
      q: str("q"),
      org: str("org"),
      repo: str("repo"),
      location: str("location"),
      company: str("company"),
      tag: str("tag"),
      stage: str("stage"),
      owner: str("owner"),
      core: s["core"] === true || s["core"] === "true" ? true : undefined,
      scope: str("scope") && str("scope")! in SCOPES ? str("scope") : undefined,
      reach: reach === "email" || reach === "x" || reach === "any" ? reach : undefined,
      due: s["due"] === true || s["due"] === "true" ? true : undefined,
      sort: sort && sort in SORTS ? (sort as SortKey) : undefined,
      dir: s["dir"] === "asc" || s["dir"] === "desc" ? s["dir"] : undefined,
      page: typeof s["page"] === "number" && s["page"] > 0 ? s["page"] : undefined,
    };
  },
  component: ContactsPage,
});

function ContactsPage() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/crm/" });
  const qc = useQueryClient();
  const { page = 1, ...filters } = search;
  const set = (patch: Partial<Search>) =>
    navigate({
      search: (prev: Search) => ({ ...prev, ...patch, page: patch.page }) as Search,
      replace: true,
    });
  const team = useTeam();
  const facets = useQuery({
    queryKey: ["crm", "facets"],
    queryFn: loadFacets,
    staleTime: 10 * 60_000,
  });
  const everyone = useQuery({
    queryKey: ["crm", "count"],
    queryFn: () => countContacts(),
    staleTime: 60_000,
  });
  const list = useQuery({
    queryKey: ["crm", "contacts", filters, page],
    queryFn: () => listContacts(filters, (page - 1) * PAGE, page * PAGE - 1),
    placeholderData: keepPreviousData,
  });
  const [selected, setSelected] = useState<Set<string>>(new Set());
  /** Every contact matching the filters is selected, not only this page. */
  const [allMatching, setAllMatching] = useState(false);
  const searchKey = JSON.stringify(search);
  useEffect(() => {
    setSelected(new Set());
    setAllMatching(false);
  }, [searchKey]);
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const rows = list.data?.rows ?? [];
  const total = list.data?.count ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const active = Object.entries(filters).filter(
    ([k, v]) => v !== undefined && k !== "sort" && k !== "dir",
  );
  const picked = rows.filter((r) => selected.has(r.id));
  const pageAll = rows.length > 0 && rows.every((r) => selected.has(r.id));
  const nPicked = allMatching ? total : picked.length;
  const resolvePicked = async (): Promise<Pick<Contact, "id" | "stage" | "tags">[]> =>
    allMatching
      ? ((await allContacts(filters, "id,stage,tags")) as Pick<Contact, "id" | "stage" | "tags">[])
      : picked;
  const clearPicked = () => {
    setSelected(new Set());
    setAllMatching(false);
  };

  const run = async (label: string, fn: () => Promise<unknown>, done: string) => {
    setBusy(label);
    setToast(null);
    try {
      await fn();
      if (done) {
        setToast(done);
        clearPicked();
      }
      await qc.invalidateQueries({ queryKey: ["crm"] });
    } catch (e) {
      setToast(
        e instanceof Error ? `Couldn't finish: ${e.message}` : "Couldn't finish that action.",
      );
    } finally {
      setBusy(null);
    }
  };
  const doExport = (format: "csv" | "json", all = false) =>
    run(
      `export-${format}`,
      async () => {
        const n = await exportContacts(
          all ? {} : filters,
          format,
          team.data,
          all ? "developers" : "contacts",
        );
        setToast(`Downloaded ${fmtNum(n)} contacts as ${format.toUpperCase()}.`);
      },
      "",
    );

  return (
    <div className="crm-page">
      <div className="crm-head">
        <div>
          <h1>Developer Directory</h1>
          <p className="crm-muted">
            {everyone.data !== undefined
              ? `${fmtNum(everyone.data)} developers from the Canton Signals directory.`
              : "Developers from the Canton Signals directory."}{" "}
            Public GitHub profiles only.
          </p>
        </div>
        <div className="crm-head-actions">
          <button className="crm-btn" onClick={() => void doExport("csv")} disabled={!!busy}>
            <Download size={15} />
            Export CSV
          </button>
          <button className="crm-btn" onClick={() => void doExport("json")} disabled={!!busy}>
            <Download size={15} />
            Export JSON
          </button>
          <details className="crm-more">
            <summary className="crm-btn crm-btn-quiet">Full export</summary>
            <div className="crm-pop">
              <p>Every developer, ignoring filters.</p>
              <button
                className="crm-btn"
                onClick={() => void doExport("csv", true)}
                disabled={!!busy}
              >
                developers.csv
              </button>
              <button
                className="crm-btn"
                onClick={() => void doExport("json", true)}
                disabled={!!busy}
              >
                developers.json
              </button>
            </div>
          </details>
        </div>
      </div>

      <div className="crm-filters" role="search">
        <Input
          type="search"
          placeholder="Search login, name, company or bio…"
          defaultValue={filters.q}
          key={`q${filters.q ?? ""}`}
          aria-label="Search contacts"
          onKeyDown={(e) => {
            if (e.key === "Enter") set({ q: (e.target as HTMLInputElement).value || undefined });
          }}
          onBlur={(e) => {
            if ((e.target.value || undefined) !== filters.q)
              set({ q: e.target.value || undefined });
          }}
        />
        <Combo
          label="Organisation"
          value={filters.org}
          options={facets.data?.orgs}
          onChange={(org) => set({ org })}
        />
        <Combo
          label="Repository"
          value={filters.repo}
          options={facets.data?.repos}
          onChange={(repo) => set({ repo })}
        />
        <TextFilter
          label="Location"
          value={filters.location}
          onChange={(location) => set({ location })}
        />
        <TextFilter
          label="Company"
          value={filters.company}
          onChange={(company) => set({ company })}
        />
        <KitSelect
          aria-label="Tag"
          value={filters.tag ?? ""}
          onChange={(e) => set({ tag: e.target.value || undefined })}
        >
          <option value="">Any tag</option>
          {(facets.data?.tags ?? []).map(([t, n]) => (
            <option key={t} value={t}>
              {t} ({n})
            </option>
          ))}
        </KitSelect>
        <KitSelect
          aria-label="Stage"
          value={filters.stage ?? ""}
          onChange={(e) => set({ stage: e.target.value || undefined })}
        >
          <option value="">Any stage</option>
          {STAGES.map((s) => (
            <option key={s} value={s}>
              {STAGE_LABEL[s]}
            </option>
          ))}
        </KitSelect>
        <KitSelect
          aria-label="Owner"
          value={filters.owner ?? ""}
          onChange={(e) => set({ owner: e.target.value || undefined })}
        >
          <option value="">Any owner</option>
          <option value="none">Unassigned</option>
          {(team.data ?? []).map((m) => (
            <option key={m.user_id} value={m.user_id}>
              {teamLabel(team.data, m.user_id)}
            </option>
          ))}
        </KitSelect>
        <KitSelect
          aria-label="Reachable by"
          value={filters.reach ?? ""}
          onChange={(e) => set({ reach: (e.target.value || undefined) as Search["reach"] })}
        >
          <option value="">Any channel</option>
          <option value="email">Has public email</option>
          <option value="x">Has X account</option>
          <option value="any">Email, X or website</option>
        </KitSelect>
        <KitSelect
          aria-label="Scope"
          value={filters.scope ?? ""}
          onChange={(e) => set({ scope: e.target.value || undefined })}
        >
          <option value="">Any scope</option>
          {Object.entries(SCOPES).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </KitSelect>
        <KitSelect
          aria-label="Follow-up"
          value={filters.due ? "due" : ""}
          onChange={(e) => set({ due: e.target.value === "due" ? true : undefined })}
        >
          <option value="">Any follow-up</option>
          <option value="due">Follow-up due</option>
        </KitSelect>
        <div className="crm-sort">
          <KitSelect
            aria-label="Sort"
            value={filters.sort ?? "contributions"}
            onChange={(e) => set({ sort: e.target.value as SortKey, dir: undefined })}
          >
            {Object.entries(SORTS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </KitSelect>
          <button
            type="button"
            className="crm-btn crm-icon-btn"
            onClick={() => set({ dir: sortAscending(filters) ? "desc" : "asc" })}
            aria-label={
              sortAscending(filters)
                ? "Sorted ascending; switch to descending"
                : "Sorted descending; switch to ascending"
            }
            title={sortAscending(filters) ? "Ascending" : "Descending"}
          >
            {sortAscending(filters) ? <ArrowUp size={15} /> : <ArrowDown size={15} />}
          </button>
        </div>
      </div>
      {active.length > 0 && (
        <div className="crm-chips">
          {active.map(([k, v]) => (
            <button
              key={k}
              className="crm-chip"
              onClick={() => set({ [k]: undefined })}
              aria-label={`Remove filter ${k}`}
            >
              {k === "owner"
                ? `owner: ${v === "none" ? "unassigned" : teamLabel(team.data, String(v))}`
                : k === "core"
                  ? "Canton core"
                  : k === "due"
                    ? "Follow-up due"
                    : k === "scope"
                      ? (SCOPES[v as keyof typeof SCOPES] ?? String(v))
                      : `${k}: ${String(v)}`}
              <Close size={13} />
            </button>
          ))}
          <button className="crm-link" onClick={() => navigate({ search: {}, replace: true })}>
            Clear all
          </button>
        </div>
      )}

      {nPicked > 0 && (
        <BulkBar
          n={nPicked}
          resolve={resolvePicked}
          busy={busy}
          run={run}
          onClear={clearPicked}
          tags={facets.data?.tags}
        />
      )}
      {pageAll && total > rows.length && (
        <p className="crm-selectall" role="status">
          {allMatching ? (
            <>
              All {fmtNum(total)} matching developers are selected.{" "}
              <button className="crm-link" onClick={clearPicked}>
                Clear selection
              </button>
            </>
          ) : (
            <>
              All {rows.length} on this page are selected.{" "}
              <button className="crm-link" onClick={() => setAllMatching(true)}>
                Select all {fmtNum(total)} matching
              </button>
            </>
          )}
        </p>
      )}
      {toast && (
        <p className="crm-toast" role="status">
          {toast}
        </p>
      )}

      <div className="crm-table-wrap" aria-busy={list.isFetching}>
        <table className="crm-table">
          <thead>
            <tr>
              <th className="crm-col-check">
                <input
                  type="checkbox"
                  aria-label="Select all on this page"
                  checked={pageAll}
                  onChange={(e) => {
                    setAllMatching(false);
                    setSelected(e.target.checked ? new Set(rows.map((r) => r.id)) : new Set());
                  }}
                />
              </th>
              <th>Developer</th>
              <th className="crm-hide-md">Company · location</th>
              <th className="crm-num">Contrib.</th>
              <th className="crm-hide-md">Canton repos</th>
              <th className="crm-hide-sm">Last active</th>
              <th>Stage</th>
              <th className="crm-hide-md">Owner</th>
              <th className="crm-hide-sm">
                <span className="crm-sr">Reach</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {list.isPending &&
              Array.from({ length: 8 }, (_, i) => (
                <tr key={i} className="crm-skel">
                  <td colSpan={9}>
                    <span />
                  </td>
                </tr>
              ))}
            {rows.map((c) => (
              <Row
                key={c.id}
                c={c}
                checked={allMatching || selected.has(c.id)}
                onCheck={(v) => {
                  setAllMatching(false);
                  setSelected((s) => {
                    const n = new Set(s);
                    if (v) n.add(c.id);
                    else n.delete(c.id);
                    return n;
                  });
                }}
                owner={teamLabel(team.data, c.owner_id)}
              />
            ))}
          </tbody>
        </table>
        {list.isError && (
          <Empty title="The developer directory didn't load">
            {(list.error as Error).message}. Try again in a moment.
          </Empty>
        )}
        {!list.isPending && !list.isError && rows.length === 0 && (
          <Empty title={facets.data?.total === 0 ? "No contacts yet" : "No contacts match"}>
            {facets.data?.total === 0
              ? "The developer export hasn't been imported into this database."
              : "Loosen a filter or clear them all."}
          </Empty>
        )}
      </div>
      <div className="crm-pager">
        <span className="crm-muted">
          {total
            ? `${fmtNum((page - 1) * PAGE + 1)}–${fmtNum(Math.min(page * PAGE, total))} of ${fmtNum(total)} · page ${fmtNum(page)} of ${fmtNum(pages)}`
            : ""}
        </span>
        <div>
          <button
            className="crm-btn"
            disabled={page <= 1}
            onClick={() => set({ page: page - 1 > 1 ? page - 1 : undefined })}
          >
            Previous
          </button>
          <button
            className="crm-btn"
            disabled={page >= pages}
            onClick={() => set({ page: page + 1 })}
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}

function Row({
  c,
  checked,
  onCheck,
  owner,
}: {
  c: ListContact;
  checked: boolean;
  onCheck: (v: boolean) => void;
  owner: string;
}) {
  const core = c.repos.slice(0, 2);
  return (
    <tr className={checked ? "is-picked" : undefined}>
      <td className="crm-col-check">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onCheck(e.target.checked)}
          aria-label={`Select ${c.github_login}`}
        />
      </td>
      <td>
        <Link to="/crm/contacts/$login" params={{ login: c.github_login }} className="crm-who">
          <Avatar src={c.avatar_url} name={c.github_login} />
          <span>
            <b>{c.name || c.github_login}</b>
            <small translate="no">
              @{c.github_login}
              {c.canton_core ? <em className="crm-core">core</em> : null}
            </small>
          </span>
        </Link>
        {c.tags.length > 0 && (
          <div className="crm-tags">
            {c.tags.slice(0, 3).map((t) => (
              <span key={t}>{t}</span>
            ))}
          </div>
        )}
      </td>
      <td className="crm-hide-md">
        <span className="crm-clip">{c.company || "—"}</span>
        <small className="crm-muted crm-clip">{c.location || ""}</small>
      </td>
      <td className="crm-num">{fmtNum(c.contributions)}</td>
      <td className="crm-hide-md">
        <span className="crm-clip">{core.join(", ") || "—"}</span>
        {c.repo_count > 2 && <small className="crm-muted">+{c.repo_count - 2} more</small>}
      </td>
      <td className="crm-hide-sm crm-nowrap">{fmtDate(c.last_activity)}</td>
      <td>
        <StageBadge stage={c.stage} />
      </td>
      <td className="crm-hide-md crm-nowrap">{owner}</td>
      <td className="crm-hide-sm">
        <ReachButtons contact={c} compact />
      </td>
    </tr>
  );
}

function BulkBar({
  n,
  resolve,
  busy,
  run,
  onClear,
  tags,
}: {
  n: number;
  resolve: () => Promise<Pick<Contact, "id" | "stage" | "tags">[]>;
  busy: string | null;
  run: (label: string, fn: () => Promise<unknown>, done: string) => Promise<void>;
  onClear: () => void;
  tags: [string, number][] | undefined;
}) {
  const team = useTeam();
  const campaigns = useQuery({
    queryKey: ["crm", "campaigns"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("crm_campaigns")
        .select("id,name,status")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  const [tag, setTag] = useState("");
  const who = n === 1 ? "1 developer" : `${fmtNum(n)} developers`;
  const t = tag.trim().toLowerCase();
  return (
    <div className="crm-bulk" role="region" aria-label="Bulk actions">
      <b>{fmtNum(n)} selected</b>
      <KitSelect
        aria-label="Move selected to stage"
        value=""
        onChange={(e) => {
          const to = e.target.value as Stage;
          if (to)
            void run(
              "stage",
              async () => setStage(await resolve(), to),
              `Moved ${who} to ${STAGE_LABEL[to]}.`,
            );
        }}
        disabled={!!busy}
      >
        <option value="">Move to stage…</option>
        {STAGES.map((s) => (
          <option key={s} value={s}>
            {STAGE_LABEL[s]}
          </option>
        ))}
      </KitSelect>
      {(team.data?.length ?? 0) > 0 && (
        <KitSelect
          aria-label="Assign selected to owner"
          value=""
          onChange={(e) => {
            const v = e.target.value;
            if (v)
              void run(
                "owner",
                async () =>
                  updateContacts(
                    (await resolve()).map((c) => c.id),
                    { owner_id: v === "none" ? null : v },
                  ),
                `Updated the owner of ${who}.`,
              );
          }}
          disabled={!!busy}
        >
          <option value="">Assign owner…</option>
          <option value="none">Unassigned</option>
          {(team.data ?? []).map((m) => (
            <option key={m.user_id} value={m.user_id}>
              {teamLabel(team.data, m.user_id)}
            </option>
          ))}
        </KitSelect>
      )}
      <KitSelect
        aria-label="Add selected to campaign"
        value=""
        onChange={(e) => {
          const id = e.target.value;
          const name = campaigns.data?.find((c) => c.id === id)?.name ?? "the campaign";
          if (id)
            void run(
              "campaign",
              async () =>
                addToCampaign(
                  id,
                  (await resolve()).map((c) => c.id),
                ),
              `Added ${who} to “${name}”.`,
            );
        }}
        disabled={!!busy || !campaigns.data?.length}
      >
        <option value="">{campaigns.data?.length ? "Add to campaign…" : "No campaigns yet"}</option>
        {(campaigns.data ?? []).map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </KitSelect>
      <form
        className="crm-inline"
        onSubmit={(e) => {
          e.preventDefault();
          if (t)
            void run("tag", async () => addTags(await resolve(), t), `Tagged ${who} “${t}”.`).then(
              () => setTag(""),
            );
        }}
      >
        <Input
          value={tag}
          onChange={(e) => setTag(e.target.value)}
          placeholder="Tag…"
          aria-label="Tag to add to or remove from selected"
          list="crm-bulk-tags"
        />
        <datalist id="crm-bulk-tags">
          {(tags ?? []).slice(0, 200).map(([x]) => (
            <option key={x} value={x} />
          ))}
        </datalist>
        <button className="crm-btn" type="submit" disabled={!!busy || !t}>
          Add tag
        </button>
        <button
          className="crm-btn crm-btn-quiet"
          type="button"
          disabled={!!busy || !t}
          onClick={() =>
            void run(
              "untag",
              async () => removeTag(await resolve(), t),
              `Removed “${t}” from ${who}.`,
            ).then(() => setTag(""))
          }
        >
          Remove tag
        </button>
      </form>
      {busy ? (
        <span className="crm-muted crm-small" role="status">
          Working…
        </span>
      ) : (
        <button className="crm-link" onClick={onClear}>
          Clear
        </button>
      )}
    </div>
  );
}

function Combo({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value?: string | undefined;
  options?: [string, number][] | undefined;
  onChange: (v: string | undefined) => void;
}) {
  const id = `crm-dl-${label.toLowerCase()}`;
  return (
    <>
      <Input
        list={id}
        placeholder={label}
        aria-label={label}
        defaultValue={value}
        key={`${label}${value ?? ""}`}
        onKeyDown={(e) => {
          if (e.key === "Enter") onChange((e.target as HTMLInputElement).value.trim() || undefined);
        }}
        onChange={(e) => {
          const v = e.target.value.trim();
          if (options?.some(([o]) => o === v)) onChange(v);
        }}
        onBlur={(e) => {
          const v = e.target.value.trim() || undefined;
          if (v !== value) onChange(v);
        }}
      />
      <datalist id={id}>
        {(options ?? []).slice(0, 400).map(([o, n]) => (
          <option key={o} value={o}>{`${n} contacts`}</option>
        ))}
      </datalist>
    </>
  );
}

function TextFilter({
  label,
  value,
  onChange,
}: {
  label: string;
  value?: string | undefined;
  onChange: (v: string | undefined) => void;
}) {
  return (
    <Input
      placeholder={label}
      aria-label={label}
      defaultValue={value}
      key={`${label}${value ?? ""}`}
      onKeyDown={(e) => {
        if (e.key === "Enter") onChange((e.target as HTMLInputElement).value.trim() || undefined);
      }}
      onBlur={(e) => {
        const v = e.target.value.trim() || undefined;
        if (v !== value) onChange(v);
      }}
    />
  );
}
