/* The Calendar view (1.9.0): the programme by date, as its own top-level view.

   The month grid already existed inside Campaign's Schedule section, where it is one block among the
   week buttons and the channel mix. That is the right place for it while you are reading the schedule,
   and the wrong place when the calendar *is* what you came for: a 12-week programme with something on
   most days does not fit a block two columns wide.

   So this view reuses the very same `Calendar` component — not a copy of it, not a second styling of
   it — and gives it the width of a page, then adds the two things a dedicated calendar owes you that a
   block cannot afford: what is coming in the next fortnight, and what the programme is made of.

   Sections here own the `#c-` hash prefix, the way Intelligence owns `#i-` and Reporting owns `#r-`.

   Campaign keeps its calendar. Removing it would change COPR's section order, and COPR is the design
   authority — CLAUDE.md “COPR look, one pattern” — so this view is additive, the way Reporting and
   Website were.

   Gated on `events` having rows, so a dashboard with nothing dated has no tab rather than an empty one.
   Every dashboard already carries events, so they all get this on their next sync with no data to
   migrate. */
import { Calendar, EvCard, Footer, Tabs } from "./Campaign";
import { useDash } from "./context";
import { KINDS } from "./kinds";
import { iso, parse } from "./lib";
import { Bars, Empty } from "./ui";

/** The next 14 days, so "what is happening soon" does not mean reading the grid. */
function Upcoming() {
  const { data, mine, today, txt } = useDash();
  const t = parse(today);
  const end = new Date(t);
  end.setDate(t.getDate() + 14);
  const k0 = iso(t),
    k1 = iso(end);
  const evs = mine(data.events)
    .filter((e) => e.date && (e.end || e.date) >= k0 && e.date <= k1)
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));
  return (
    <section id="c-next" aria-labelledby="cnext-h">
      <div className="sec-head">
        <div>
          <span className="eyebrow">Next two weeks</span>
          <h2 id="cnext-h">What is coming</h2>
          <p>
            {"Everything dated in the next fortnight, in order. The same entries the grid shows, read as a list."}
          </p>
        </div>
      </div>
      <div className="cards">
        {evs.length ? (
          evs.map((e) => <EvCard key={e.id} e={e} />)
        ) : (
          <Empty>Nothing dated in the next two weeks.</Empty>
        )}
      </div>
    </section>
  );
}

/** What the programme is made of, by kind. Counts, not estimates: one row per event in the data. */
function Mix() {
  const { data, mine } = useDash();
  const evs = mine(data.events);
  const by: Record<string, number> = {};
  for (const e of evs) by[e.kind] = (by[e.kind] || 0) + 1;
  const rows = Object.entries(by)
    .map(([k, v]) => ({ k: KINDS[k]?.label || k, v }))
    .sort((a, b) => b.v - a.v);
  const dated = evs.filter((e) => e.date).map((e) => e.date!);
  const span = dated.length
    ? `${dated.reduce((a, b) => (a < b ? a : b))} to ${dated.reduce((a, b) => (a > b ? a : b))}`
    : "";
  return (
    <section id="c-mix" aria-labelledby="cmix-h">
      <div className="sec-head">
        <div>
          <span className="eyebrow">What is scheduled</span>
          <h2 id="cmix-h">The programme by kind</h2>
          <p>
            {evs.length
              ? `${evs.length} dated entries${span ? `, ${span}` : ""}. Counted from the calendar, one row per entry.`
              : "Nothing is dated yet."}
          </p>
        </div>
      </div>
      <div className="panel">
        <Bars rows={rows} emptyMsg="Nothing is dated yet." color="var(--sky)" />
      </div>
    </section>
  );
}

export function CalendarView() {
  const { txt } = useDash();
  return (
    <div className="wrap" id="calendar">
      <Tabs />
      <section id="c-month" aria-labelledby="cmonth-h">
        <div className="sec-head">
          <div>
            <span className="eyebrow">Calendar</span>
            <h2 id="cmonth-h">Every dated day</h2>
            <p>
              {txt.intros.calendar ??
                "Every release, filing, post and milestone the programme has a date for. Click a day for what falls on it."}
            </p>
          </div>
        </div>
        <Calendar />
      </section>
      <Upcoming />
      <Mix />
      <Footer />
    </div>
  );
}
