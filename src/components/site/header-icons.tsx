import { MENU_LINKS } from "@/components/site/menu-navigation";

const menuIcon = (to: string) => MENU_LINKS.find((l) => l.to === to)?.icon ?? "";
// Shared header icon artwork, used by both the public site header and the dashboard header
// so the two never drift apart. Sizes come from CSS (.site-icon-btn / .pb-btn), never here.
const svg = (children: React.ReactNode) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
    {children}
  </svg>
);

/** Signals: broadcast waves, the same artwork the phone tray uses for Signals. */
export const SignalsIcon = svg(
  <>
    <path d="M4.9 19.1C1 15.2 1 8.8 4.9 4.9" />
    <path d="M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5" />
    <circle cx="12" cy="12" r="2" />
    <path d="M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5" />
    <path d="M19.1 4.9C23 8.8 23 15.2 19.1 19.1" />
  </>,
);

/** CIPX Index: L-shaped axis with an upward trend line. */
export const IndexIcon = svg(
  <>
    <path d="M3 3v18h18" />
    <path d="M7 14l4-4 3 3 5-6" />
  </>,
);

/** Company Showcase: the same star the sidebar uses for the Showcase entry. */
export const ShowcaseIcon = svg(
  <path d="m12 2 3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />,
);

/** Project Registry: stacked layers, matching the sidebar Registry entry. */
export const RegistryIcon = svg(
  <>
    <path d="M12 2 2 7l10 5 10-5-10-5z" />
    <path d="m2 17 10 5 10-5" />
    <path d="m2 12 10 5 10-5" />
  </>,
);

/** Media: clapperboard, opens the Canton Signals intro video. */
export const MediaIcon = svg(
  <>
    <path d="M20.2 6 3 11l-.9-2.4c-.3-1.1.3-2.2 1.3-2.5l13.5-4c1.1-.3 2.2.3 2.5 1.3Z" />
    <path d="m6.2 5.3 3.1 3.9M12.4 3.4l3.1 4M3 11h18v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />
  </>,
);

/**
 * Extra header links shown only on tablets, in width tiers so they never crowd the logo:
 * tier 2 from 768px, tier 3 from 920px, tier 4 from 1040px (see mobile.css). Hidden on phones and desktop.
 */
const navSvg = (body: string) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: body }} />
);
const RSS_ICON = '<path d="M4 11a9 9 0 0 1 9 9"/><path d="M4 4a16 16 0 0 1 16 16"/><circle cx="5" cy="19" r="1"/>';

export function TabletExtraLinks({ className }: { className: string }) {
  const links: Array<[string, string, string, number]> = [
    ["/research", "Research", menuIcon("/research"), 2],
    ["/calendar", "Calendar", menuIcon("/calendar"), 2],
    ["/developers", "Developers", menuIcon("/developers"), 3],
    ["/api", "API", menuIcon("/api"), 3],
    ["/rss", "RSS feed", RSS_ICON, 3],
    ["/blog", "Blog", menuIcon("/blog"), 4],
    ["/community", "Community", menuIcon("/community"), 4],
  ];
  return (
    <>
      {links.map(([to, label, icon, tier]) => (
        <a key={to} href={to} className={`${className} tablet-extra`} data-tablet-action="" data-tier={tier} aria-label={label} title={label}>{navSvg(icon)}</a>
      ))}
    </>
  );
}
