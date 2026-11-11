/* Release desk (from the old SNES design): for a campaign built around one press release, the release
   itself (dateline, headline, subhead, facts, quotes, full text), the embargo countdown, the review notes
   and the release-day run sheet (tasks). Data-gated: it shows for the selected campaign when that campaign
   carries release fields or tasks; otherwise it keeps its place and says why. Run-sheet ticks are data
   (tasks[].done), changed through Cloud SQL, never from the browser. */
import { useEffect, useState } from "react";

import { useDash } from "./context";
import { safeUrl, short } from "./lib";
import { Empty, ExtLink, Status } from "./ui";

const C = (c: string) => ({ "--c": c }) as React.CSSProperties;
const TONE: Record<string, string> = {
  good: "var(--good)",
  warn: "var(--warn)",
  bad: "var(--bad)",
};

/** Re-renders every `ms` so a countdown stays current. */
function useNow(ms: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

const clock = (ms: number) => {
  const m = Math.max(0, Math.floor(ms / 6e4)),
    d = Math.floor(m / 1440),
    h = Math.floor((m % 1440) / 60);
  return d ? `${d}d ${h}h` : `${h}h ${String(m % 60).padStart(2, "0")}m`;
};

const at = (s: string) =>
  new Date(s).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

export function ReleaseDesk() {
  const { data, campaign, mine } = useDash();
  const now = useNow(30_000);
  const c = data.campaigns.find((x) => x.id === campaign);
  const tasks = mine(data.tasks)
    .filter((t) => t.campaign === campaign || !t.campaign)
    .sort((a, b) => a.at.localeCompare(b.at) || (a.order ?? 0) - (b.order ?? 0));
  const has =
    !!c &&
    (c.type === "release" ||
      !!c.releaseHeadline ||
      !!c.facts?.length ||
      !!c.quotes?.length ||
      !!c.body?.length ||
      tasks.length > 0);

  const head = (
    <div className="sec-head">
      <div>
        <span className="eyebrow">This release</span>
        <h2 id="rel-h">Release desk</h2>
        <p>
          The release this campaign is built on: its text and figures, the embargo, the checks made
          before it goes out, and the release-day run sheet.
        </p>
      </div>
    </div>
  );
  if (!c || !has)
    return (
      <section id="release" data-module="release" aria-labelledby="rel-h">
        {head}
        <Empty className="panel" title="No release in this campaign">
          A campaign built on one press release carries its headline, facts, quotes, embargo and run
          sheet (campaigns release fields and tasks).
        </Empty>
      </section>
    );

  const emb = c.embargo ? Date.parse(c.embargo) : NaN;
  const lifted = !isNaN(emb) && now >= emb;
  const done = tasks.filter((t) => t.done).length;
  const next = tasks.find((t) => !t.done);
  const u = safeUrl(c.url);
  return (
    <section id="release" data-module="release" aria-labelledby="rel-h">
      {head}
      <div className="grid2 fill">
        <div className="panel">
          <span className="eyebrow">
            {[c.dateline, c.wire, c.version].filter(Boolean).join(" · ") || "Release"}
          </span>
          <h3 className="mt" style={{ fontSize: 22, lineHeight: 1.25 }}>
            {c.releaseHeadline || c.headline || c.name}
          </h3>
          {c.subhead ? <p className="note mt">{c.subhead}</p> : null}
          <div className="filters mt">
            {c.wire ? <span className="plat">{c.wire}</span> : null}
            {!isNaN(emb) ? <span className="plat">{`Embargo ${at(c.embargo!)}`}</span> : null}
            {c.next ? <span className="plat">{`Next: ${c.next}`}</span> : null}
            {u ? <ExtLink href={u}>{c.urlLabel || "Open the release"} ↗</ExtLink> : null}
          </div>
          {c.facts?.length ? (
            <div
              className="tiles mt"
              style={{
                gridTemplateColumns: `repeat(${Math.min(3, c.facts.length)},minmax(0,1fr))`,
              }}
            >
              {c.facts.map((f) => (
                <div className="tile" key={f.v + f.d}>
                  <span className="v">{f.v}</span>
                  <span className="d">{f.d}</span>
                </div>
              ))}
            </div>
          ) : null}
          {c.quotes?.length ? (
            <div className="agenda mt">
              {c.quotes.map((q) => (
                <div className="ev" key={q.text} style={C("var(--sky)")}>
                  <div className="t">{`“${q.text}”`}</div>
                  <div className="m">{q.by}</div>
                </div>
              ))}
            </div>
          ) : null}
          {c.body?.length ? (
            <div className="faq mt">
              <details>
                <summary>Full release text</summary>
                {c.body.map((p) => (
                  <p key={p}>{p}</p>
                ))}
              </details>
            </div>
          ) : null}
        </div>
        <div className="rail">
          <div className="kpi">
            <span className="eyebrow">{lifted ? "Embargo lifted" : "Embargo"}</span>
            <span className="v">{isNaN(emb) ? "—" : lifted ? "Public" : clock(emb - now)}</span>
            <span className="s">
              {isNaN(emb)
                ? "No embargo time set"
                : lifted
                  ? c.liveLabel || `Public since ${at(c.embargo!)}`
                  : `Until ${at(c.embargo!)} · nothing posts before then`}
            </span>
          </div>
          <div className="panel">
            <h3>Run sheet</h3>
            <div className="kpi mt" style={{ background: "transparent" }}>
              <span className="v">
                {done}
                <small> / {tasks.length}</small>
              </span>
              <div className="prog">
                <b style={{ width: tasks.length ? `${(100 * done) / tasks.length}%` : 0 }} />
              </div>
              <span className="s">
                {next
                  ? `Next: ${next.title} · ${at(next.at)}`
                  : tasks.length
                    ? "All steps done"
                    : "No steps yet"}
              </span>
            </div>
            {tasks.length ? (
              <div className="tablebox mt">
                <table aria-label="Run sheet">
                  <thead>
                    <tr>
                      <th>When</th>
                      <th>Step</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tasks.map((t) => (
                      <tr key={t.id} className={t === next ? "hl" : ""}>
                        <td className="tnum note" style={{ whiteSpace: "nowrap" }}>
                          {at(t.at)}
                        </td>
                        <td>
                          <div className="acct">{t.title}</div>
                          {t.detail ? <div className="note">{t.detail}</div> : null}
                        </td>
                        <td>
                          <Status
                            s={t.done ? "approved" : "planned"}
                            label={t.done ? "Done" : "To do"}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <Empty>No run-sheet steps for this release yet.</Empty>
            )}
          </div>
          {c.review?.length ? (
            <div className="panel">
              <h3>Review notes</h3>
              <div className="agenda mt">
                {c.review.map((r) => (
                  <div
                    className="ev"
                    key={r.tag + r.text}
                    style={C(TONE[r.tone] || "var(--muted)")}
                  >
                    <div className="m">{r.tag}</div>
                    <div className="d">{r.text}</div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </div>
      {c.date ? (
        <p className="note mt">{`Release date ${short(c.date)} ${c.date.slice(0, 4)}.`}</p>
      ) : null}
    </section>
  );
}
