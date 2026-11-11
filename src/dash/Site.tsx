/* The Website view (1.8.0, rebuilt 1.9.0): the site itself, loaded in full.

   Sections here own the `#w-` hash prefix, the way Intelligence owns `#i-` and Reporting owns `#r-`.

   This view carries no commentary. An earlier version described the site — what each section did, what
   it could not do — and that was the wrong build: asked to show the website, it showed a page about
   the website. What belongs on a dashboard *about* a site (what was removed from the served copy and
   why) lives in `docs/build-report.md`, where it is a record rather than something between a viewer
   and the page they asked to see.

   The site has its own host and its own address: `embed` is that URL, so there is one copy at one
   origin rather than the same page served twice. Full screen covers the dashboard chrome with a fixed
   overlay rather than restyling the header, so nothing else has to know about it, and the way back is
   always on screen.

   Gated on `sites` having rows: a dashboard with no site to show has no fourth tab. */
import { useEffect, useState } from "react";

import { useDash } from "./context";
import { Tabs } from "./Campaign";
import { publicHref } from "./lib";
import { Empty } from "./ui";

export function SiteView() {
  const { data } = useDash();
  const sites = [...data.sites].sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
  const [full, setFull] = useState<string | null>(null);

  // Escape is the way out people try first, so it has to work; without it a fixed overlay feels like
  // a trap.
  useEffect(() => {
    if (!full) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFull(null);
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [full]);

  const open = sites.find((s) => s.id === full);
  const openSrc = open ? publicHref(open.embed) : null;

  return (
    <div className="wrap" id="website">
      <Tabs />
      <section id="w-site" data-module="site" aria-labelledby="ws-h">
        <h2 id="ws-h" className="vh">
          The site
        </h2>
        {!sites.length ? (
          <Empty className="panel mt" title="No site to show yet">
            A site served from this dashboard appears here in full.
          </Empty>
        ) : (
          sites.map((s) => {
            const src = publicHref(s.embed);
            // The address to open in a new tab: its own, where it has one.
            const out = publicHref(s.url) ?? src;
            return (
              <div key={s.id} data-site={s.id}>
                <div className="sitebar">
                  <b>{s.name}</b>
                  <span className="grow" />
                  {src ? (
                    <button type="button" className="btn-sm" onClick={() => setFull(s.id)}>
                      Full screen
                    </button>
                  ) : null}
                  {out ? (
                    <a className="btn-sm" href={out} target="_blank" rel="noreferrer noopener">
                      Open in a new tab
                    </a>
                  ) : null}
                </div>
                {src ? (
                  <iframe
                    src={src}
                    title={s.name}
                    className="siteframe"
                    style={s.embedHeight ? { height: s.embedHeight } : undefined}
                  />
                ) : (
                  <Empty className="panel mt" title="This site is not served here">
                    {s.summary}
                  </Empty>
                )}
              </div>
            );
          })
        )}
      </section>

      {open && openSrc ? (
        <div
          className="sitefull"
          role="dialog"
          aria-modal="true"
          aria-label={`${open.name}, full screen`}
        >
          <iframe src={openSrc} title={`${open.name}, full screen`} />
          <button type="button" className="siteexit" onClick={() => setFull(null)}>
            Exit full screen <span aria-hidden="true">·</span> Esc
          </button>
        </div>
      ) : null}
    </div>
  );
}
