import { useState, type ReactNode } from "react";
import "./site-kit.css";

/** Split editorial page header: copy on the left, a related-links / facts panel on the right. */
export function PageHead({ eyebrow, title, children, aside }: { eyebrow: string; title: ReactNode; children?: ReactNode; aside?: ReactNode }) {
  return (
    <section className="sk-head">
      <div className="sk-head-copy">
        <div className="site-eyebrow">{eyebrow}</div>
        <h1 className="sk-h1">{title}</h1>
        {children}
      </div>
      {aside && <aside className="sk-head-aside">{aside}</aside>}
    </section>
  );
}

/** Small labelled panel with links (used in page header asides). */
export function LinkPanel({ label, links }: { label: string; links: [string, string][] }) {
  return (
    <nav className="sk-panel" aria-label={label}>
      <div className="sk-panel-label">{label}</div>
      {links.map(([t, href]) => (
        <a key={href + t} href={href} className="sk-panel-link"><span>{t}</span><span aria-hidden="true">→</span></a>
      ))}
    </nav>
  );
}

/** Documentation layout: sticky section navigation beside readable content. */
export function DocLayout({ sections, children }: { sections: [string, string][]; children: ReactNode }) {
  return (
    <div className="sk-doc">
      <nav className="sk-doc-nav" aria-label="On this page">
        <div className="sk-panel-label">On this page</div>
        {sections.map(([id, label]) => <a key={id} href={`#${id}`}>{label}</a>)}
      </nav>
      <div className="sk-doc-body">{children}</div>
    </div>
  );
}

export function CopyCode({ code, label = "Example" }: { code: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <figure className="sk-code">
      <figcaption>
        <span>{label}</span>
        <button type="button" onClick={() => navigator.clipboard?.writeText(code).then(() => { setDone(true); setTimeout(() => setDone(false), 1600); })}>
          {done ? "Copied" : "Copy"}
        </button>
      </figcaption>
      <pre><code>{code}</code></pre>
    </figure>
  );
}
