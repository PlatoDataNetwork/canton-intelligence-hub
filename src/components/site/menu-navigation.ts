import { NAV_ICONS } from "@/components/dashboard/nav";

/** Website-only pages; drawn in the same 24px stroke style as the dashboard sidebar icons. */
const SITE_ICONS: Record<string, string> = {
  blog: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  about: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
  disclaimer: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M12 8v4"/><path d="M12 16h.01"/>',
};

export type MenuLink = { readonly to: string; readonly label: string; readonly icon: string };
export type MenuSection = { readonly label: string; readonly links: readonly MenuLink[] };

/** The website menu, grouped so each destination appears exactly once. Icons match the dashboard sidebar. */
export const MENU_SECTIONS: readonly MenuSection[] = [
  { label: "Explore", links: [
    { to: "/signals", label: "Signals", icon: NAV_ICONS["signals"]! },
    { to: "/projects", label: "Projects", icon: NAV_ICONS["registry"]! },
    { to: "/index", label: "CIPX Index", icon: NAV_ICONS["cipx-index"]! },
    { to: "/calendar", label: "Calendar", icon: NAV_ICONS["calendar"]! },
  ] },
  { label: "Read & watch", links: [
    { to: "/research", label: "Research", icon: NAV_ICONS["research"]! },
    { to: "/blog", label: "Blog", icon: SITE_ICONS["blog"]! },
    { to: "/videos", label: "Media", icon: NAV_ICONS["videos"]! },
  ] },
  { label: "Build", links: [
    { to: "/developers", label: "Developers", icon: NAV_ICONS["developers"]! },
    { to: "/api", label: "API", icon: NAV_ICONS["api"]! },
  ] },
  { label: "Canton Signals", links: [
    { to: "/about", label: "About", icon: SITE_ICONS["about"]! },
    { to: "/community", label: "Community", icon: NAV_ICONS["social"]! },
    { to: "/disclaimer", label: "Disclaimer", icon: SITE_ICONS["disclaimer"]! },
  ] },
];

export const MENU_LINKS: readonly MenuLink[] = MENU_SECTIONS.flatMap((section) => section.links);
