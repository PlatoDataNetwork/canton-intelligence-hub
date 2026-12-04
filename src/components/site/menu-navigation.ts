/** Ten primary destinations; developer resources stay in the separate lower tray. */
export const MAIN_MENU_LINKS = [
  { to: "/about", label: "About" },
  { to: "/index", label: "CIPX Index" },
  { to: "/research", label: "Research" },
  { to: "/videos", label: "Video Library" },
  { to: "/blog", label: "Blog" },
  { to: "/projects", label: "Projects" },
  { to: "/signals", label: "Signals" },
  { to: "/calendar", label: "Calendar" },
  { to: "/community", label: "Community" },
  { to: "/disclaimer", label: "Disclaimer" },
] as const;

export const MENU_TRAY_LINKS = [
  { to: "/developers", label: "Developers" },
  { to: "/api-docs", label: "API" },
] as const;