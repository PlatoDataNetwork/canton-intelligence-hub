import { Download, ExternalLink, FileText } from "lucide-react";
import { Footer } from "./Campaign";
import { useDash } from "./context";
import { publicHref } from "./lib";

/** Shared review view. All company wording and links are supplied through Content. */
export function RebrandingView() {
  const { txt } = useDash();
  const brief = txt.rebranding;
  if (!brief) return null;
  const preview = publicHref(brief.preview.url);
  const document = publicHref(brief.briefUrl);
  return (
    <div className="wrap" id="rebranding">
      <section aria-labelledby="rb-title" data-module="rebranding">
        <div className="sec-head">
          <div>
            <span className="eyebrow">Rebranding · {brief.status}</span>
            <h1 id="rb-title">{brief.title}</h1>
            <p>{brief.summary}</p>
            <small>{brief.source}</small>
          </div>
          {document ? <a className="btn" href={document} target="_blank" rel="noopener noreferrer"><FileText size={15} aria-hidden="true" /> Original brief</a> : null}
        </div>
      </section>
      {brief.sections.map((section) => (
        <section key={section.id} id={`b-${section.id}`} aria-labelledby={`rb-${section.id}`}>
          <div className="sec-head"><div><span className="eyebrow">Draft brief</span><h2 id={`rb-${section.id}`}>{section.title}</h2>{section.intro ? <p>{section.intro}</p> : null}</div></div>
          <div className="tablebox"><table aria-label={section.title}>
            <thead><tr>{(section.headers ?? ["Item", "Direction / deliverable", "Review / source"]).map((h) => <th scope="col" key={h}>{h}</th>)}</tr></thead>
            <tbody>{section.rows.map(([item, detail, review]) => <tr key={item}><td className="acct">{item}</td><td>{detail}</td><td>{review}</td></tr>)}</tbody>
          </table></div>
        </section>
      ))}
      {brief.kit ? <KitSections kit={brief.kit} /> : null}
      <section id="b-preview" aria-labelledby="rb-preview">
        <div className="sec-head"><div><span className="eyebrow">Sample for review</span><h2 id="rb-preview">{brief.preview.name}</h2><p>{brief.preview.note}</p></div>
          {preview ? <a className="btn" href={preview} target="_blank" rel="noopener noreferrer"><ExternalLink size={15} aria-hidden="true" /> Open preview</a> : null}
        </div>
        {preview ? <iframe src={preview} title={brief.preview.name} className="siteframe" loading="lazy" referrerPolicy="no-referrer" /> : null}
      </section>
      <Footer />
    </div>
  );
}

type Kit = NonNullable<NonNullable<ReturnType<typeof useDash>["txt"]["rebranding"]>["kit"]>;

/**
 * The delivered kit: colours, logo files, rendered cards and the files themselves. A table can carry
 * the rules; it cannot show a colour or a card, so these four get their own blocks. Each is gated on
 * its own array, so a kit that has only some of them renders only those.
 */
function KitSections({ kit }: { kit: Kit }) {
  const palette = kit.palette || [];
  const logos = kit.logos || [];
  const cards = kit.cards || [];
  const files = kit.files || [];
  return (
    <>
      <section id="b-kit" aria-labelledby="rb-kit">
        <div className="sec-head">
          <div>
            <span className="eyebrow">Delivered kit · {kit.status}</span>
            <h2 id="rb-kit">{kit.title}</h2>
            <p>{kit.intro}</p>
          </div>
        </div>
        {kit.note ? <p className="note boxed">{kit.note}</p> : null}
        {palette.length ? (
          <>
            <h3 className="mt">Colours</h3>
            <div className="swatches">
              {palette.map((p) => (
                <div className="swatch" key={p.hex + p.name}>
                  <span className="chip" style={{ background: p.hex }} aria-hidden="true" />
                  <div className="swbody">
                    <b>{p.name}</b>
                    <code>{p.hex}</code>
                    <span>{p.use}</span>
                  </div>
                </div>
              ))}
            </div>
          </>
        ) : null}
        {logos.length ? (
          <>
            <h3 className="mt">Logo files</h3>
            <div className="logotiles">
              {logos.map((l) => {
                const src = publicHref(l.file);
                return (
                  <div className="logotile" key={l.name}>
                    <span className="shelf" style={{ background: l.bg }}>
                      {src ? <img src={src} alt={l.alt} loading="lazy" /> : null}
                    </span>
                    <div className="swbody">
                      <b>{l.name}</b>
                      <span>{l.note}</span>
                      {src ? (
                        <a className="btn-sm" href={src} download>
                          <Download /> Download
                        </a>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        ) : null}
        {files.length ? (
          <>
            <h3 className="mt">The kit as supplied</h3>
            <div className="tablebox">
              <table aria-label="Kit files">
                <thead>
                  <tr>
                    <th scope="col">File</th>
                    <th scope="col">What it is</th>
                    <th scope="col">Open</th>
                  </tr>
                </thead>
                <tbody>
                  {files.map((f) => {
                    const href = publicHref(f.url);
                    return (
                      <tr key={f.name}>
                        <td className="acct">{f.name}</td>
                        <td>{f.note}</td>
                        <td>
                          {href ? (
                            <a className="btn-sm" href={href} target="_blank" rel="noopener noreferrer">
                              <ExternalLink /> Open
                            </a>
                          ) : (
                            "—"
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        ) : null}
      </section>
      {cards.length ? (
        <section id="b-cards" aria-labelledby="rb-cards">
          <div className="sec-head">
            <div>
              <span className="eyebrow">Rendered from the templates</span>
              <h2 id="rb-cards">Sample cards</h2>
              <p>
                Each is a template filled with an approved fact and rendered at its platform size.
                They are samples for review, not posts: none has been published.
              </p>
            </div>
          </div>
          <div className="packgrid">
            {cards.map((c) => {
              const img = publicHref(c.image);
              return (
                <article className="packcard" key={c.id}>
                  {img ? <img className="packshot" src={img} alt={c.alt} loading="lazy" /> : null}
                  <div className="packbody">
                    <span className="eyebrow">
                      {c.channel} · {c.size}
                    </span>
                    <p>{c.note}</p>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ) : null}
    </>
  );
}