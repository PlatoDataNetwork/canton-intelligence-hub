/**
 * Communities Holding: the agency's social launch pack, reported as the draft it is.
 *
 * The deck is marked CONFIDENTIAL · DRAFT FOR REVIEW and says nothing has been posted, so the page
 * says so at the top and on every drafted post. Its figures are the deck's, not the dashboard's:
 * where one differs from a filed figure, the difference is set out rather than reconciled away.
 *
 * All wording and asset paths come from `content.communities`; the view holds no company text.
 */
import { Footer } from "./Campaign";
import { useDash } from "./context";
import { publicHref } from "./lib";
import { Empty } from "./ui";

export function CommunitiesView() {
  const { txt } = useDash();
  const pack = txt.communities;
  if (!pack) {
    return (
      <div className="wrap" id="communities">
        <Empty title="No launch pack yet">
          A drafted social launch pack appears here once one is supplied.
        </Empty>
        <Footer />
      </div>
    );
  }
  const pdf = publicHref(pack.pdf);
  const posts = pack.posts || [];
  const setups = pack.setups || [];

  return (
    <div className="wrap" id="communities">
      <section aria-labelledby="co-title" data-module="communities">
        <div className="sec-head">
          <div>
            <span className="eyebrow">Communities holding · {pack.status}</span>
            <h1 id="co-title">{pack.title}</h1>
            <p>{pack.summary}</p>
            <small>{pack.source}</small>
          </div>
          {pdf ? (
            <a className="btn" href={pdf} download>
              {pack.pdfLabel || "Download the PDF"}
            </a>
          ) : null}
        </div>
        <p className="note boxed">
          <b>This is a draft, and nothing in it has been posted.</b> It was prepared by an agency
          for review by the company and its counsel. Treat every line as proposed wording, not as a
          company statement.
        </p>
      </section>

      {pack.framing?.length ? (
        <section id="c-framing" aria-labelledby="co-fr">
          <div className="sec-head">
            <div>
              <span className="eyebrow">Read this first</span>
              <h2 id="co-fr">How the copy describes the two companies</h2>
            </div>
          </div>
          <ul className="bullets">
            {pack.framing.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
          <div className="grid2 fill mt">
            {pack.asks?.length ? (
              <div>
                <h3>What the pack asks the company to confirm</h3>
                <ul className="bullets">
                  {pack.asks.map((a) => (
                    <li key={a}>{a}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            {pack.excluded?.length ? (
              <div>
                <h3>Deliberately not included</h3>
                <p className="note">
                  The pack states it carries none of these, which is the right call for a listed
                  issuer.
                </p>
                <p>
                  {pack.excluded.map((x) => (
                    <span className="tag" key={x} style={{ marginRight: 6 }}>
                      {x}
                    </span>
                  ))}
                </p>
              </div>
            ) : null}
          </div>
        </section>
      ) : null}

      {setups.length ? (
        <section id="c-channels" aria-labelledby="co-ch">
          <div className="sec-head">
            <div>
              <span className="eyebrow">Channels</span>
              <h2 id="co-ch">Profiles and pages as drafted</h2>
              <p>Four channels: X, LinkedIn, Telegram and Reddit. None of them exists yet.</p>
            </div>
          </div>
          <div className="grid2 fill">
            {setups.map((su) => {
              const img = publicHref(su.image);
              return (
                <div key={su.id} id={`c-${su.id}`}>
                  <h3>
                    {su.channel} · {su.title}
                  </h3>
                  {img ? (
                    <img
                      className="packshot"
                      src={img}
                      alt={su.alt || `${su.channel} draft`}
                      loading="lazy"
                    />
                  ) : null}
                  <div className="tablebox">
                    <table aria-label={`${su.channel} ${su.title}`}>
                      <tbody>
                        {su.rows.map(([k, v]) => (
                          <tr key={k}>
                            <td className="acct" style={{ width: "26%" }}>
                              {k}
                            </td>
                            <td>{v}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {su.note ? <p className="note">{su.note}</p> : null}
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {posts.length ? (
        <section id="c-posts" aria-labelledby="co-posts">
          <div className="sec-head">
            <div>
              <span className="eyebrow">Drafted posts</span>
              <h2 id="co-posts">The twelve launch posts</h2>
              <p>
                Each with the card as designed. The LinkedIn cards reuse the matching post text, so
                they are not repeated here.
              </p>
            </div>
          </div>
          <div className="packgrid">
            {posts.map((po) => {
              const img = publicHref(po.image);
              return (
                <article key={po.id} className="packcard">
                  {img ? (
                    <img className="packshot" src={img} alt={po.alt || po.n} loading="lazy" />
                  ) : null}
                  <div className="packbody">
                    <span className="eyebrow">
                      {po.channel} · {po.n}
                    </span>
                    {po.text.map((t) => (
                      <p key={t}>{t}</p>
                    ))}
                    {po.cite ? <small className="note">{po.cite}</small> : null}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ) : null}

      {pack.checks?.length ? (
        <section id="c-checks" aria-labelledby="co-checks">
          <div className="sec-head">
            <div>
              <span className="eyebrow">Before anything posts</span>
              <h2 id="co-checks">Where the deck and the filings differ</h2>
              <p>
                Not errors on either side. Each is a figure the deck states that the filings either
                state differently or do not state at all, and each needs a decision before it is
                published.
              </p>
            </div>
          </div>
          <div className="tablebox">
            <table aria-label="Deck against the filings">
              <thead>
                <tr>
                  <th scope="col">Figure</th>
                  <th scope="col">What the deck says</th>
                  <th scope="col">What the filings say</th>
                </tr>
              </thead>
              <tbody>
                {pack.checks.map((c) => (
                  <tr key={c.what}>
                    <td className="acct">{c.what}</td>
                    <td>{c.deck}</td>
                    <td className="note">{c.filings}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {pdf ? (
            <p className="mt">
              <a className="btn" href={pdf} download>
                {pack.pdfLabel || "Download the PDF"}
              </a>
            </p>
          ) : null}
        </section>
      ) : null}

      <Footer />
    </div>
  );
}
