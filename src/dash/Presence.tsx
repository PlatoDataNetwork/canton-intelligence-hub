/* Channel presence (1.5.0): which accounts the company runs, how large each audience is, and how it is
   moving. Built on `channels` and `metrics` as they stand — no new collection.

   The rule behind that, which is more general than "no second collection": the attribution bug 1.4.0
   closed was not caused by two collections, it was caused by ONE NUMBER REACHABLE BY TWO ROUTES. A second
   home for an account's follower count is only the most obvious way to arrange that. Anything that lets
   the same figure be found two ways will drift, and the drift will be a plausible number under the wrong
   label, which nothing in the suite can see.

   Three rules this module exists to keep:

   1. A handle is not an identity. Readings are grouped by account AND platform, through the engine's own
      `accountLabel` and `metricFitsChannel`. Martı runs @martiturkiye on both Instagram and TikTok;
      grouping by handle alone turns two platforms' counts into one fake 242,300 -> 256,000 trend. That is
      the bug this module is meant to display properly, so it must not reintroduce it.
   2. A figure a reader cannot check must say so where it is shown. `metrics[].basis: "restricted"` marks
      a reading that needed an account — Martı's LinkedIn count is read signed-in and a logged-out visitor
      hits an authwall. The marker sits beside the number, not in a footnote.
   3. Growth is computed from dated readings, never stored and never implied. One reading is not a trend:
      with a single date the block says so and names it, rather than drawing a flat line from one point.
      "No readings yet" and "one reading, no trend yet" are kept as two distinct states on purpose: they
      are different facts about a dashboard, and collapsing them would tell COPR's reader that a trend is
      coming when nothing has ever been measured there.

   The shared-handle data rule — a followers reading on a handle two channels use must name its platform —
   is the engine's, tested per dataset in channel-metrics.test.tsx since 1.4.1. It is not restated here;
   this module's tests cover what is specific to it, which is what gets rendered.

   Presence only: accounts, audience size, growth. Campaign performance — per-post reach and engagement —
   is a separate block and belongs in the right rail beside this one. */
import { useDash } from "./context";
import { Mark } from "./Dashboard";
import { accountLabel, fmt, metricFitsChannel, num, publicHref, short, sp } from "./lib";
import { Bars, Empty, ExtLink } from "./ui";

/** Two or three letters for a platform, for the letter mark when a channel has no `shot`. */
const CODE: Record<string, string> = {
  Instagram: "IG",
  Facebook: "FB",
  LinkedIn: "LI",
  TikTok: "TT",
  YouTube: "YT",
  X: "X",
  Twitter: "X",
  Threads: "TH",
  Reddit: "RD",
  StockTwits: "ST",
  Telegram: "TG",
  Discord: "DC",
};
const code = (p?: string) => CODE[p || ""] || (p || "?").slice(0, 2).toUpperCase();

type Reading = { date: string; value: number; basis?: string | undefined };

export function ChannelPresence() {
  const { data, txt } = useDash();
  const channels = [...data.channels].sort((a, b) => (a.order || 0) - (b.order || 0));

  // One series per channel, matched the way the engine matches everywhere else: platform and account,
  // never account alone. `metricFitsChannel` also refuses to attribute a platform-less reading to a
  // handle that more than one channel uses, which is what keeps shared handles apart.
  const readings = data.metrics.filter((m) => m.metric === "followers" && num(m.value) != null);
  const series = new Map<string, Reading[]>();
  for (const c of channels) {
    const mine = readings
      .filter((m) => metricFitsChannel(m, c, data.channels))
      .map((m) => ({ date: m.date, value: num(m.value)!, basis: m.basis }))
      .sort((a, b) => a.date.localeCompare(b.date));
    series.set(c.id, mine);
  }

  const latest = (id: string) => {
    const s = series.get(id) || [];
    return s.length ? s[s.length - 1] : null;
  };
  /** The channel's own `followers` is the documented fallback when it has no reading. */
  const size = (c: (typeof channels)[number]) => latest(c.id)?.value ?? num(c.followers);

  const sized = channels
    .map((c) => ({ c, v: size(c), r: latest(c.id) }))
    .filter((x): x is { c: (typeof channels)[number]; v: number; r: Reading | null } => x.v != null)
    .sort((a, b) => b.v - a.v);

  const total = sized.reduce((a, x) => a + x.v, 0);
  const big = sized[0] ?? null;
  const small = sized.length ? (sized[sized.length - 1] ?? null) : null;
  const dates = [...new Set(readings.map((m) => m.date))].sort();
  const lastDate = dates.length ? (dates[dates.length - 1] ?? null) : null;
  const firstDate = dates[0] ?? null;
  const withTrend = channels.filter((c) => (series.get(c.id) || []).length > 1);
  const restricted = sized.filter((x) => x.r?.basis === "restricted");

  const kpis: [string, string, string][] = [
    ["Total audience", sized.length ? fmt(total) : "—", `across ${sized.length || "no"} accounts`],
    [
      "Accounts",
      String(channels.length),
      `${new Set(channels.map((c) => c.platform)).size} platforms`,
    ],
    [
      "Largest",
      big ? fmt(big.v) : "—",
      big
        ? `${big.c.platform} · ${Math.round((100 * big.v) / total)}% of the total`
        : "No readings yet",
    ],
    ["Smallest", small ? fmt(small.v) : "—", small ? `${small.c.platform}` : "No readings yet"],
    [
      "Last read",
      lastDate ? short(lastDate) : "—",
      dates.length === 1 ? "one reading so far" : `${dates.length} dates`,
    ],
    [
      "Publicly checkable",
      sized.length ? `${sized.length - restricted.length} of ${sized.length}` : "—",
      restricted.length
        ? `${restricted.map((x) => x.c.platform).join(", ")} needs an account`
        : "every count",
    ],
  ];

  return (
    <section id="r-presence" data-module="presence" aria-labelledby="pres-h">
      <div className="sec-head">
        <div>
          <span className="eyebrow">Audience</span>
          <h2 id="pres-h">Channel presence</h2>
          <p>
            {txt.intros.presence ??
              "The official accounts, how large each audience is, and how it moves."}
          </p>
        </div>
      </div>

      <div className="tiles kpi mt" data-presence-kpis>
        {kpis.map(([l, v, s]) => (
          <div className="tile" key={l}>
            <span className="k">{l}</span>
            <span className="v">{v}</span>
            <span className="d">{s}</span>
          </div>
        ))}
      </div>

      <div className="grid2 fill mt">
        <div className="panel">
          <h3>Accounts</h3>
          <p className="note">
            Follower counts shown on each profile, with the date each was read. These are profile
            counts, not platform analytics: they say nothing about reach, impressions or engagement.
          </p>
          {channels.length ? (
            <div
              className="tiles mt"
              style={{ gridTemplateColumns: "repeat(auto-fill,minmax(150px,1fr))" }}
              data-presence-accounts
            >
              {channels.map((c) => {
                const shot = publicHref(c.shot);
                const r = latest(c.id);
                const v = size(c);
                const when = r?.date ?? c.followersDate;
                return (
                  <div className="tile" key={c.id}>
                    {shot ? (
                      <img
                        src={shot}
                        alt={`${c.platform} account ${c.account}`}
                        loading="lazy"
                        decoding="async"
                        style={{
                          width: "100%",
                          aspectRatio: "4 / 3",
                          objectFit: "cover",
                          borderRadius: 8,
                          border: "1px solid var(--line)",
                          display: "block",
                        }}
                      />
                    ) : (
                      <Mark tiles={[code(c.platform)]} />
                    )}
                    <span className="v">{v == null ? "—" : fmt(v)}</span>
                    <span className="d">{c.platform}</span>
                    <span className="c">{c.account}</span>
                    {r?.basis === "restricted" ? (
                      <span
                        className="tag warn"
                        title="Read from an account; a logged-out visitor cannot see it"
                      >
                        Not publicly checkable
                      </span>
                    ) : null}
                    {when ? <span className="c">Read {short(when)}</span> : null}
                  </div>
                );
              })}
            </div>
          ) : (
            <Empty title="No channels listed">
              The official accounts come from the links in the company's own site footer.
            </Empty>
          )}
        </div>

        <div className="rail">
          <div className="panel">
            <h3>Audience by account</h3>
            <Bars
              rows={sized.map((x) => ({
                k: accountLabel({ account: x.c.account, platform: x.c.platform }),
                v: x.v,
              }))}
              emptyMsg="Follower readings fill this, one row per account."
              color="var(--solid)"
            />
          </div>
          <div className="panel">
            <h3>Growth</h3>
            <Growth
              channels={channels}
              series={series}
              dates={dates}
              withTrend={withTrend.length}
            />
          </div>
        </div>
      </div>
    </section>
  );
}

/** Growth needs two readings of the same account on different dates. Until then it says so and names what
    it has, rather than drawing a flat line from a single point or hiding and leaving a hole. */
function Growth({
  channels,
  series,
  dates,
  withTrend,
}: {
  channels: { id: string; platform?: string | undefined; account: string }[];
  series: Map<string, Reading[]>;
  dates: string[];
  withTrend: number;
}) {
  if (!dates.length)
    return (
      <Empty title="No follower readings yet">
        The first reading of each account sets the baseline. Growth appears once any account has a
        second.
      </Empty>
    );

  if (!withTrend)
    return (
      <Empty title="One reading, no trend yet">
        {`Every account was read once, on ${dates[0] ?? "an unrecorded date"}. Growth needs a second reading of the same account on a
        later date; one point is a position, not a direction.`}
      </Empty>
    );

  const rows = channels
    .map((c) => {
      const s = series.get(c.id) || [];
      const first = s[0];
      const last = s[s.length - 1];
      if (s.length < 2 || !first || !last) return null;
      return {
        k: accountLabel({ account: c.account, platform: c.platform }),
        v: last.value - first.value,
        pct: first.value ? (last.value - first.value) / first.value : null,
        from: first.date,
        to: last.date,
      };
    })
    .filter((x): x is NonNullable<typeof x> => !!x)
    .sort((a, b) => b.v - a.v);

  return (
    <>
      <p className="note">
        {`Change between each account's first and latest reading. ${channels.length - withTrend} account(s)
        have one reading and are not shown.`}
      </p>
      <div className="tablebox mt">
        <table aria-label="Follower growth by account">
          <thead>
            <tr>
              <th>Account</th>
              <th className="num">Change</th>
              <th className="num">%</th>
              <th>Between</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.k}>
                <td className="acct">{r.k}</td>
                <td className="num">{(r.v > 0 ? "+" : "") + fmt(r.v)}</td>
                <td className="num">{r.pct == null ? "—" : sp(r.pct, 1)}</td>
                <td className="note">{`${r.from} to ${r.to}`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

/** The accounts as plain links, for the footer of the section. */
export function ChannelLinks() {
  const { data } = useDash();
  return (
    <p className="note mt">
      {data.channels.map((c, i) => (
        <span key={c.id}>
          {i ? " · " : ""}
          {c.url ? <ExtLink href={c.url}>{c.platform || c.account}</ExtLink> : c.platform}
        </span>
      ))}
    </p>
  );
}
