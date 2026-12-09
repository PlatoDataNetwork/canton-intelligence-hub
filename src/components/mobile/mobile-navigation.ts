/** Tablet and phone headers show only language, theme and the menu; every destination lives in the menu. */
export const MOBILE_HEADER_ACTIONS = ["lang", "theme", "menu"] as const;
export const MOBILE_SHORTCUTS = ["home", "signals", "registry", "research", "agent"] as const;
export type MobileShortcut = (typeof MOBILE_SHORTCUTS)[number];

export function mobileDestination(key: MobileShortcut, dashboard: boolean): string | null {
  switch (key) {
    case "home": return dashboard ? "/overview" : "/";
    case "signals": return "/signals";
    case "registry": return "/registry";
    case "research": return "/research";
    case "agent": return null;
  }
}

export function mobileShortcutActive(key: MobileShortcut, pathname: string): boolean {
  if (key === "home") return pathname === "/" || pathname === "/overview";
  if (key === "signals") return /^\/(?:feed|signals?|intelligence)(?:\/|$)/.test(pathname);
  if (key === "registry") return /^\/registry(?:\/|$)/.test(pathname) || /^\/projects(?:\/|$)/.test(pathname);
  if (key === "research") return /^\/research(?:\/|$)/.test(pathname);
  return /^\/(?:ask|analyst)(?:\/|$)/.test(pathname);
}