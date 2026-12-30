const BARE_PAGES = new Set(["/genesis", "/signal-wave", "/research-deck-preview", "/research-deck", "/auth", "/reset-password"]);

/** Pages shown without the site header, menus or account controls. */
export const isBarePage = (pathname: string) => BARE_PAGES.has(pathname.replace(/\/$/, "") || "/");
