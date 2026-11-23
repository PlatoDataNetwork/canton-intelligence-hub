// Shared header icon artwork, used by both the public site header and the dashboard header
// so the two never drift apart. Sizes come from CSS (.site-icon-btn / .pb-btn), never here.
const svg = (children: React.ReactNode) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
    {children}
  </svg>
);

/** Home: house, returns to the Canton Signals home page. */
export const HomeIcon = svg(
  <>
    <path d="M3 9.5 12 3l9 6.5V20a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 20Z" />
    <path d="M9.5 21.5V13h5v8.5" />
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
