/** Phone navigation is deliberately limited; all other destinations stay in the menu. */
export const MOBILE_HEADER_ACTIONS = ["media", "index", "menu", "signals"] as const;
export const MOBILE_SHORTCUTS = ["home", "signals", "registry", "research", "agent"] as const;
export type MobileShortcut = (typeof MOBILE_SHORTCUTS)[number];

export function mobileDestination(key: MobileShortcut, dashboard: boolean): string | null {
  switch (key) {
    case "home": return dashboard ? "/app" : "/";
    case "signals": return dashboard ? "/app/signal" : "/feed";
    case "registry": return "/app/registry";
    case "research": return dashboard ? "/app/research" : "/research";
    case "agent": return null;
  }
}

export function mobileShortcutActive(key: MobileShortcut, pathname: string): boolean {
  if (key === "home") return pathname === "/" || pathname === "/app" || pathname === "/app/";
  if (key === "signals") return /^\/(?:app\/)?(?:feed|signal|intelligence)(?:\/|$)/.test(pathname);
  if (key === "registry") return /^\/app\/registry(?:\/|$)/.test(pathname) || /^\/projects(?:\/|$)/.test(pathname);
  if (key === "research") return /^\/(?:app\/)?research(?:\/|$)/.test(pathname);
  return /^\/(?:ask|app\/analyst)(?:\/|$)/.test(pathname);
}